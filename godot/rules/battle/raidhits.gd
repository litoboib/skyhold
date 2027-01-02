## Who is hurt in a battle and by how much (js/raidhits.js): a blow on a monster or on a champion, ailments, armour,
## buffs, whether a shot lands, a champion's own strike, and falling.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Combat := preload("res://rules/battle/combat.gd")
const SelfHeal := preload("res://rules/battle/selfheal.gd")
const ClassSkills := preload("res://rules/battle/classskills.gd")
const GoblinTricks := preload("res://rules/battle/goblintricks.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const Road := preload("res://rules/battle/road.gd")
const Troll := preload("res://rules/battle/troll.gd")
const FindLast := preload("res://rules/battle/findlast.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Mist := preload("res://rules/battle/mist.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Crumble := preload("res://rules/battle/crumble.gd")
const Buds := preload("res://rules/battle/buds.gd")
const RedDoctor := preload("res://rules/battle/reddoctor.gd")
const RCOL := {tank = "#5b7fb8", healer = "#3fa86a", damage = "#c4553c", enhancer = "#d9a43a", sabotager = "#8a5bb8"}


static func _fxcol(g: F.Body) -> String:
	return Tables.FXCOL.get(g.family if g.family else F.R.mon, "#d0453a")


## Monster g loses d of its health to u (null: nobody's). kind: "" a blow, crit, bleed, burst.
static func raid_hurt_gob(g: F.Body, d: float, u: F.Body, kind: String) -> void:
	if g.dead:
		return
	var R := F.R
	var RAID := Tables.RAID
	if u:
		u.calm = 0.0  # attacking puts a champion in combat
	if R.debuff.get("Wither", 0.0) > 0:
		d *= Tables.SUPPORT.Wither
	if u and u.rune and u.rune.els.has(Combat.fam_of(g.family if g.family else R.mon).get("weak")):
		d *= 1.0 + Tables.ENCHANT.weak
	if u and not u.clone and u.c.get("legend") == "emberlyn":
		d *= 2.0 - u.hp / u.max
	if u and u.ails:
		d *= raid_ail_mul(u, "weak")
	# Count landed hits, never missed shots or damage over time.
	if R.ex and u and u.c and not u.clone and (kind == "" or kind == "crit"):
		var last: Variant = g.lastHit
		if (
			last and last.u != u and not last.u.dead and R.t - last.at < RAID.combo.within and R.t >= g.comboAt
			and (Rel.rel_v(last.u.name, u.name) >= RAID.combo.friends or last.u.beh == "tank" or u.beh == "tank")
		):
			d *= RAID.combo.blow
			g.comboAt = R.t + RAID.combo.every
			R.txt.append({x = g.x, y = g.y - 34, s = Text.t("raid.linked"), col = "#ffde78", big = true, t = 1.0})
			if not R.auto:
				Hooks.emit("sound", "linked")
		g.lastHit = {u = u, at = R.t}
	if kind == "" or kind == "crit":
		d = GoblinTricks.past_shield(g, d, u) * Troll.open_to(g)
	SelfHeal.leech_hit(u, g, d, kind)
	if kind == "" or kind == "crit":
		RedDoctor.drew(u, minf(d, g.hp))
	g.hp -= d
	g.hitT = 0.15
	if kind != "bleed":
		Hooks.emit("fx", "hit", g, u, _fxcol(g), kind == "crit")
	if not g.aggro:
		RaidMove.raid_wake(g)
	if u:
		g.threat[u] = g.threat.get(u, 0.0) + d * (RAID.tankThreat * PathFight.threat_of(u) if u.beh == "tank" else 1.0)
	if d >= 1 and kind != "burst":
		R.txt.append({
			x = g.x, y = g.y - 14, s = str(int(Num.jsround(d))),
			col = "#ffd34d" if kind == "crit" else "#ff4d5e" if kind == "bleed" else "#fff",
			big = kind == "crit", t = 0.8,
		})
	if g.hp <= 0:
		_slain(g, u)
		Road.killed()


## Gear a fallen monster leaves. In the Mist it goes into the packs, if there is room; in a dungeon it is the party's once
## the battle is won (raidresults.gd). A town's defense and the street pay none.
static func _leave_gear(g: F.Body, gear: Array) -> void:
	var R := F.R
	for it: Dictionary in gear:
		var name := Inventory.grade_name(it)
		if not R.mist:
			R.gear.append(it)
		elif Pack.load_info(R).free < Pack.item_weight(it):
			RaidFight.raid_toast(Text.t("field.noGear", {name = name}))
			continue
		else:
			R.mist.gear.append(it)
			Pack.repack(R)
			Mist.note(R, Text.t("raid.mist.found", {item = name}))
		Hooks.emit("gear", g, it)
	if not R.mist and gear:
		RaidFight.raid_toast(Text.t("raid.foundGear", {item = Text.joined(gear.map(Inventory.grade_name))}))


## Its own loot table (`loot` in js/monsters.js), each line thrown for by itself; in the goblin town the troll and the
## warchief fill up to their `pieces` with ordinary gear or, now and then, a piece of a set (`hoard`). Goblins the
## warchief's horn called carry nothing: he may call for ever.
static func _own_loot(g: F.Body) -> void:
	var R := F.R
	if R.road:
		_leave_gear(g, Road.monster_loot(g))
		return
	if g.called or (not R.mist and R.mode != "raid" and R.mode != "dungeon"):
		return
	var kind := Combat.kind_of(g)
	var got: Array = kind.get("loot", []).filter(func(l: Dictionary) -> bool: return Dice.rand() < l.p).map(
		func(l: Dictionary) -> Dictionary: return Inventory.new_item(R.LS, _of_set(l.set) if l.get("set") else l.b)
	)
	while not R.mist and R.mode == "raid" and got.size() < kind.get("pieces", 0.0):
		var from_set: bool = kind.has("hoard") and Dice.rand() < kind.hoard.p
		got.append(Inventory.new_item(R.LS, _of_set(Dice.pick(kind.hoard.sets)) if from_set else ""))
	_leave_gear(g, got)


static func _of_set(id: String) -> String:
	return Dice.pick(Inventory.G.SETS[id].pieces)


static func _slain(g: F.Body, u: F.Body) -> void:
	var R := F.R
	g.dead = true
	R.killed += 1
	if R.mist:
		R.mist.crystals += g.crystals
		Hooks.emit("loot", g, g.crystals)
		if Dice.rand() < 0.08:
			_leave_gear(g, [Inventory.new_item(R.LS)])
		if g.boss:
			Mist.note(R, Text.t("trip.slew", {name = Combat.kind_of(g).n}))
	_own_loot(g)
	Troll.troll_fell(g)
	ClassSkills.raise_by_chance(u, g)
	R.fx.append({k = "puff", x = g.x, y = g.y, t = 0.5})
	Hooks.emit("fx", "burst", g.x, g.y, _fxcol(g), 26 if g.boss else 9, 120 if g.boss else 70)
	if g.boss:
		Hooks.emit("fx", "shake", 7)
	for x in R.gobs:
		if not x.dead and x.camp == g.camp:
			return
	var k: Dictionary = R.map.camps[g.camp]
	k.freed = true
	k.cheer = 4.0
	var key := "raid.campCleared"
	if R.mode == "raid":
		key = "raid.liberated"
	elif R.mode == "defense":
		var through := R.gobs.any(func(x: F.Body) -> bool: return x.breach and x.camp == g.camp)
		key = "raid.waveOver" if through else "raid.stopped"
	RaidFight.raid_toast(Text.t(key, {name = k.name}))
	# The last district already gets the battle victory fanfare.
	if R.mode != "raid":
		Hooks.emit("sound", "win")
	elif not R.auto and R.map.camps.any(func(c: Dictionary) -> bool: return not c.freed):
		Hooks.emit("sound", "liberate")


## Ailment id (AILMENTS) on champion u from monster g; the same one again starts it over.
static func raid_afflict(u: F.Body, g: F.Body, id: String) -> void:
	var A: Dictionary = Tables.AILMENTS[id]
	u.ails = u.ails.filter(func(a: Dictionary) -> bool: return a.id != id)
	u.ails.append({id = id, amt = g.atk * A["pow"] if A.eff == "dot" else 0.0, left = A.dur, next = 1.0, from = g})


## What champion u's ailments of one effect (slow, weak) leave of their speed or damage: 1 with none.
static func raid_ail_mul(u: F.Body, eff: String) -> float:
	var m := 1.0
	for a: Dictionary in u.ails:
		var A: Dictionary = Tables.AILMENTS[a.id]
		if A.eff == eff:
			m *= 1.0 - A["pow"]
	return m


## Champion (or shadow) u is struck for d by monster `from`. kind ail: health lost to an ailment, which armor, walls
## and wards do not lessen and no friend can step in front of; slam: a red circle, which alone reaches a dashing one.
static func raid_hurt_unit(u: F.Body, d: float, from: F.Body, kind := "") -> void:
	var R := F.R
	var RAID := Tables.RAID
	if u.dead or (u.dash and kind == ""):
		return
	u.calm = 0.0
	# (A part of an earlier blow that lands only now, a Revenant's: nothing lessens it a second time. pathfight.gd)
	var blow := kind != "ail" and kind != "debt"
	if kind == "ail":
		d = maxf(1, Num.jsround(d))
	elif blow:
		d *= (
			(RAID.wallTakes if u.wall > 0 else 1.0) * ClassSkills.gritted(u) * PathFight.path_takes(u, from)
			* (Tables.SUPPORT.Ward if R.buff.get("Ward", 0.0) > 0 else 1.0)
			* (0.75 if u.c.get("legend") == "emberlyn" and not u.clone else 1.0)
		)
		# (The opening street counts its blows by armor alone.)
		d = Num.jsround(Combat.past_armor(d, u.def, 0.0 if R.street else NAN))
	# A close friend may throw themselves in front of a killing blow, once per battle.
	# (Nobody needs to while the champion refuses to die: Refuse Death, pathfight.gd.)
	if blow and not u.clone and not u.refuse and u.hp + u.sh + u.bub + u.bar - d <= 0 and not u.saved:
		for o in RaidFight.raid_alive():
			if (
				o != u and Rel.rel_v(o.name, u.name) >= RAID.save.friends and o.hp > d
				and F.rdist(o, u) < RAID.save.r
			):
				if Dice.rand() < RAID.save.chance:
					u.saved = true
					Rel.remember(u.c, {kind = "rescue", who = o.name})
					o.hp -= Num.jsround(d * RAID.save.takes)
					R.saves.append(Text.t("raid.threw", {a = o.name, b = u.name}))
					RaidFight.raid_toast(Text.t("raid.shields", {a = o.name, b = u.name}))
					Rel.rel_add(o.name, u.name, 10)
					return
				break
	# A healer's Shield Bubble soaks damage first, then a Vigor shield. (Between the two a barrier, pathfight.gd.)
	if kind != "debt":
		var bb := minf(u.bub, d)
		u.bub -= bb
		d = PathFight.soaked(u, d - bb)
		var ab := minf(u.sh, d)
		u.sh -= ab
		d -= ab
	if blow:
		d = PathFight.lands_now(u, d, from)
	var had := u.hp
	u.hp -= d
	if d > 0 and u.bud:
		Buds.bud_opens(u)
	u.hitT = 0.15
	if blow:
		Hooks.emit("fx", "hit", u, from, "#e04a3a", d > u.max * 0.18 or (from != null and from.boss))
	u.hits += 1
	R.txt.append({
		x = u.x, y = u.y - 16, s = "-" + Num.shown(maxf(1, Num.jsround(d))) if d else Text.t("raid.blocked"),  # (all of it soaked by a bubble or a shield)
		col = "#b9d4ea" if not d else "#ff4d5e" if not blow else "#ff8a7a", t = 0.8,
	})
	if u.hp > 0 or PathFight.refuses(u, had):
		return
	u.foe = from.k if from else ""  # for the memorial
	raid_fall(u, Text.t("raid.crumbles" if u.minion else "raid.fell", {name = u.name}))


## Champion u falls. (Shadow clones and the risen go the same way, clones without a word.)
static func raid_fall(u: F.Body, say: String) -> void:
	var R := F.R
	u.hp = 0.0
	u.dead = true
	u.diedAt = R.map.camps.find_custom(func(k: Dictionary) -> bool: return not k.freed)
	if not u.clone or u.minion:
		RaidFight.raid_toast(say)
	Hooks.emit("fx", "burst", u.x, u.y, "#9a948c", 14, 60)
	Hooks.emit("fx", "shake", 5)
	if not R.auto and (not u.clone or u.minion):
		Hooks.emit("sound", "fallen")
	R.fx.append({k = "puff", x = u.x, y = u.y, t = 0.8})


## Damage bonus from the enhancers' active skills.
static func raid_buff_mul() -> float:
	var B := F.R.buff
	var S := Tables.SUPPORT
	return (
		(S.Fury if B.get("Fury", 0.0) > 0 else 1.0) * (S.Focus if B.get("Focus", 0.0) > 0 else 1.0)
		* (S.Pierce if B.get("Pierce", 0.0) > 0 else 1.0) * FindLast.gift_mul(F.R)
	)


## What monster g's armor takes off a blow now.
static func armor_of(g: F.Body) -> float:
	return 0.0 if F.R.buff.get("Pierce", 0.0) > 0 else g.def


## Whether champion u's ranged shot lands on monster g: accuracy against agility. A dodged shot still puts both in the
## fight and shows "Miss".
static func raid_shot_lands(u: F.Body, g: F.Body) -> bool:
	var R := F.R
	if R.buff.get("Focus", 0.0) > 0:
		return true
	if Dice.rand() < Combat.hit_chance(Combat.acc_of(u.c), g.agi) / 100.0:
		return true
	u.calm = 0.0
	if not g.aggro:
		RaidMove.raid_wake(g)
	if not g.threat.has(u):
		g.threat[u] = 1.0
	R.missed += 1
	R.txt.append({x = g.x, y = g.y - 14, s = Text.t("raid.miss"), col = "#b8c0cc", t = 0.8})
	return false


## One attack from champion u against monster g. swung: it is under way already (freeshot.gd).
static func raid_strike(u: F.Body, g: F.Body, swung := false) -> void:
	var R := F.R
	var landed := RedDoctor.drawing(u, {}, true)
	var RAID := Tables.RAID
	var B := R.buff
	var cls: Variant = u.c.get("cls")
	var edge: bool = B.get("Edge", 0.0) > 0
	var pierced: bool = B.get("Pierce", 0.0) > 0
	var crit: bool = ClassSkills.open_wound(u, g)
	if not crit:
		crit = Dice.rand() < (
			RAID.crit.chance + (RAID.crit.assassin if cls == "Assassin" else 0.0) + u.rw.get("crit", 0.0)
			+ u.rune.get("crit", 0.0) + (Tables.SUPPORT.Edge if edge else 0.0)
		)
	var cm := 1.0
	if crit:
		cm = (RAID.crit.deep if cls == "Assassin" else RAID.crit.blow) + (RAID.crit.edge if edge else 0.0)
	var el: Variant = u.c.get("el")
	var rm := (
		raid_buff_mul() * (Combat.el_mul(el, g.family if g.family else R.mon) if el else 1.0)
		* (u.ambush if u.ambush else 1.0)
	)
	var pierce: bool = pierced or cls == "Mage" or cls == "Necromancer" or u.rw.get("pierce", false)
	var hit := func(s: float) -> float:
		return maxf(1, u.atk * s * cm * rm * RAID.heroDmg - (0.0 if pierce else g.def))
	# (A swing at the air that met somebody is counted already.)
	var TankSwings: GDScript = load("res://rules/battle/tankswings.gd")
	var cut: String = TankSwings.swing_of(u) if swung else TankSwings.next_swing(u)
	u.ambush = 0.0
	if not swung:
		Hooks.emit("fx", "lunge", u, g, cut)
	if u.rw:
		for i in int(u.rw.shots):
			if raid_shot_lands(u, g):
				raid_hurt_gob(g, hit.call(u.rw.hit), u, "crit" if crit else "")
		R.fx.append({k = "arrow", x = u.x, y = u.y, x2 = g.x, y2 = g.y, t = 0.18, n = u.rw.shots})
	elif u.beh == "ranged" or u.beh == "healer":
		var lands := raid_shot_lands(u, g)
		var pow := PathFight.blow_pow(u)
		var others := PathFight.shot_takes(u, g)
		if lands:
			raid_hurt_gob(g, hit.call(pow), u, "crit" if crit else "")
			PathFight.blow_landed(u, g)
		for o: F.Body in others:
			if not o.dead and raid_shot_lands(u, o):
				raid_hurt_gob(o, hit.call(pow), u, "")
				Crumble.count_hit(u, o)
		# (On a path, its own shot takes the place of this splash.)
		if lands and cls == "Mage" and PathFight.walks(u) == null:
			for o in R.gobs:
				# (Not one of a wave that has not come yet.)
				if o != g and not o.dead and not (R.t < o.spawnAt) and F.rdist(o, g) < RAID.splash.r:
					raid_hurt_gob(o, hit.call(RAID.splash["pow"]), u, "")
		R.fx.append({k = "bolt", x = u.x, y = u.y, x2 = g.x, y2 = g.y, t = 0.22, col = RCOL[u.c.role]})
	else:
		raid_hurt_gob(g, hit.call(PathFight.blow_pow(u)), u, "crit" if crit else "")
		PathFight.blow_landed(u, g)
		var mark := {k = "slash", x = g.x, y = g.y, a = u.face, t = 0.2}
		if cut:
			mark.cut = cut
		R.fx.append(mark)
	landed.call()
