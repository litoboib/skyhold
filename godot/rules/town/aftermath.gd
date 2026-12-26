extends RefCounted
## What a battle means for the town (js/combat.js, js/raidresults.js, js/raiddefense.js): what a win
## pays, the loot, levels, grief, courage, who steps back from the party, and a broken dungeon's
## attack on the town. The battles themselves are the battle side's; it hands over the battle r:
##   { mode: "raid", "dungeon", "defense" or "street", LS: the level, units: [{ c, name, hp, max, dead,
##     foe }], haul: crystals from chests, used: { consumable: how many }, saves: [great moments],
##     killed, gobs: the monsters, mon: their name, breached: how many reached the gate }
## and gets back the text that tells how it went.

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Burial = preload("burial.gd")
const Clock = preload("clock.gd")
const Defenses = preload("defenses.gd")
const Hold = preload("hold.gd")
const Hooks = preload("res://rules/core/hooks.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Lodge = preload("lodge.gd")
const Money = preload("money.gd")
const Opening = preload("opening.gd")
const Posts = preload("posts.gd")
const Rel = preload("res://rules/core/relationships.gd")
const Units = preload("units.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")


## A battle's or trip's party as it ended: copies of the champions, with hp 0 for the dead.
static func team_of(r: Dictionary) -> Array:
	return r.units.map(func(u):
		var c: Dictionary = u.c.duplicate()
		c.hp = 0 if u.get("dead", false) else u.hp
		return c)


# A name for champion c's weapon that no other weapon in town has, while there are any left.
static func _saga_title(c: Dictionary) -> String:
	var taken := {}
	for o in St.all_c():
		for it in Burial.worn(o):
			taken[it.get("saga", {}).get("title", "")] = true
	for it in St.S.get("stash", []):
		taken[it.get("saga", {}).get("title", "")] = true
	var first := ""
	for i in 4:
		var n := Words.t("inv.saga." + J.num((J.length(c.name) + i) % 4))
		if not taken.has(n):
			return n
		if i == 0:
			first = n
	return first


static func _pct(v: float) -> Variant:
	return (clampf(v, 0, 100))


## What a battle leaves behind for those who went (team: team_of), wherever they are now. buried: the
## dead have already left the town's books (bury_fallen in trip.gd).
static func run_result(w: bool, team: Array, L: float, buried := false) -> String:
	var S := St.S
	var dead := team.filter(func(c): return c.hp <= 0)
	var k := dead.size()
	if team.size():
		var alive := team.size() - k
		Hold.report_town(Words.t(
			"raid.news.mist" if buried else "raid.news.won" if w else "raid.news.back",
			{
				"level": L,
				"left": Words.t("raid.news.leftOne" if alive == 1 else "raid.news.left", {"n": alive}),
			}))
	var fell := dead if buried else Burial.bury(dead, {"L": L, "by": "fight"})
	var names := team.map(func(c): return c.name)
	var went := St.all_c().filter(func(c): return names.has(c.name))
	var rec := []
	var had := false
	for d in fell:
		var it := Burial.worn(d)
		if it.is_empty():
			continue
		had = true
		var got := Burial.gear_found(d).size()
		if got == 0:
			continue
		rec.append(
			Words.t("raid.allGear", {"name": d.name})
			if got == it.size() and it.size() > 1
			else Words.t(
				"raid.someItems" if it.size() > 1 else "raid.someItem",
				{"got": got, "name": d.name, "n": it.size()}))
	# Only count available reserves. A job is already a posting.
	for c in Wild.free_reserve():
		if Units.fearful(c) or names.has(c.name):
			continue
		c.missedRuns = minf(3, c.get("missedRuns", 0.0) + 1)
		if c.missedRuns == 3:
			Rel.remember(c, {"kind": "wait"})
	for c in went:
		var weapon: Variant = c.get("eq", {}).get("main")
		if weapon != null and w:
			_victory(c, weapon)
		Hold.legend_after(c, w)
		c.erase("missedRuns")
		Rel.remember(c, {"kind": "win" if w else "loss", "floor": L})
	var grief := []
	if not buried:
		for c in fell:
			grief += Rel.grief_for(c.name, 1)
	Rel.bond_pairs(went, 6 if w else 3)
	for c in went:
		if w:
			c.wins = c.get("wins", 0.0) + 1
		c.hap = _pct(c.get("hap", 50.0) + (5 if w else -8) - 4 * k)
		c.rs = _pct(c.get("rs", 50.0) + ((2 if k else 6) if w else -4) - 5 * k)
	for c in St.all_c():
		if names.has(c.name):
			continue
		var f := k * 8 * maxf(0.4, 1 - 0.1 * (c.star - 1) - 0.01 * (c.get("lv", 1.0) - 1))
		c.rs = _pct(c.get("rs", 50.0) - f + (2 if w and not k else 0))
	for c in St.all_c():
		if c.get("legend", "") == "emberlyn":
			c.rs = maxf(40, c.get("rs", 50.0))
	# Those who will not go again, or not together, step back from the party.
	var together: Array = S.champs.filter(func(c): return names.has(c.name))
	var afraid := together.filter(Units.fearful)
	_step_back(afraid)
	var left := J.without(together, afraid)
	var leaving := []
	var said := []
	for a in left:
		for b in left:
			if a.name < b.name and Rel.rel_v(a.name, b.name) <= -30:
				var goes: Dictionary = a if a.get("wins", 0.0) <= b.get("wins", 0.0) else b
				if not J.has(leaving, goes):
					leaving.append(goes)
					said.append(Words.t(
						"raid.rival", {"a": goes.name, "b": b.name if is_same(goes, a) else a.name}))
	_step_back(leaving)
	var out := []
	if k:
		out.append(Words.t("raid.fallen", {
			"names": ", ".join(dead.map(func(c): return c.name)),
			"gear": (
				Words.t("raid.recovered", {"items": Words.t("raid.and").join(rec)}) if rec.size()
				else Words.t("raid.gearLost") if had
				else ""),
		}))
	if afraid.size():
		out.append(Words.t(
			"raid.afraidMany" if afraid.size() > 1 else "raid.afraidOne",
			{"names": ", ".join(afraid.map(func(c): return c.name))}))
	if grief.size():
		out.append(" ".join(grief.slice(0, 3)))
	out.append_array(said)
	return " ".join(out).strip_edges()


static func _step_back(who: Array) -> void:
	if who.size():
		St.S.champs = J.without(St.S.champs, who)
		St.S.bench = St.S.get("bench", []) + who


# A weapon carried to victory: after five it gets a name.
static func _victory(c: Dictionary, weapon: Dictionary) -> void:
	var saga: Dictionary = weapon.get_or_add("saga", {"victories": 0.0, "bearers": []})
	saga.victories += 1
	if not saga.bearers.has(c.name):
		saga.bearers = J.last(saga.bearers + [c.name], 8)
	if not saga.get("title", "") and (saga.victories >= 5 or weapon.get("g", "") == "legendary"):
		saga.title = _saga_title(c)
		weapon.n = saga.title + " · " + weapon.n


# ---------- what a win brings ----------

## The relic of level L's depth: [key, picture, name].
static func relic_of(L: float) -> Array:
	var relic: Array = D.DEPTHS[0].relic
	for d in D.DEPTHS:
		if L >= d.from:
			relic = d.relic
	return relic


## The first time level L is cleared it gives a relic. A line for the report, or "".
static func claim_relic(L: float) -> String:
	var relics: Dictionary = St.S.get_or_add("relics", {})
	var done: Array = St.S.get_or_add("firstDone", [])
	if done.has(L):
		return ""
	done.append(L)
	var r := relic_of(L)
	var n := 2.0 if int(L) % 10 == 0 else 1.0
	relics[r[0]] = relics.get(r[0], 0) + n
	return Words.t("raid.firstClear", {"relic": r[1] + " " + r[2], "n": n})


## The highest dungeon level the party can enter: one past what its least-climbed member has cleared.
static func party_cap() -> float:
	var most: float = St.S.get("unlocked", 1.0)
	for c in St.S.champs:
		most = minf(most, Units.floor_of(c) + 1)
	return most


## After a victory on level L, surviving members for whom L was their next level climb to it.
static func climb_floor(team: Array, L: float) -> String:
	var up := []
	for m in team:
		var c: Variant = St.champion(m.name) if m.hp > 0 else null
		if c != null and Units.floor_of(c) == L - 1 and c.get("lv", 1.0) < D.MAX_LV:
			Units.set_floor(c, L)
			up.append(Words.t("raid.reached", {"name": c.name, "lv": c.lv}))
	return "⬆️ " + ", ".join(up) + "." if up.size() else ""


static func _wins_today() -> float:
	var w: Dictionary = St.S.get("dayWins", {})
	return w.n if w.get("day") == Clock.day_id() else 0


## What winning dungeon level L pays now: half as much with each win of the day.
static func win_pays(L: float) -> float:
	var C: Dictionary = D.DUNGEON.crystals
	return J.down((C.first + C.deeper * (L - 1)) * pow(C.again, _wins_today()))


## Whether the party can go into dungeon level L now.
static func can_fight(L: float) -> bool:
	var S := St.S
	return not (
		St.busy
		or S.champs.is_empty()
		or S.champs.size() > D.PARTY_MAX
		or L > party_cap()
		or S.champs.any(func(c): return Wild.is_out(c.name)))


## The party is on its way into a battle or a trip: whatever work they had waits for them.
static func party_leaves() -> void:
	St.S.last = ""
	St.S.report = ""
	Posts.leave_jobs(St.S.champs.map(func(c): return c.name))


static func _used_line(r: Dictionary) -> String:
	var used: Dictionary = r.get("used", {})
	if used.is_empty():
		return ""
	return Words.t("raid.used", {"items": ", ".join(used.keys().map(func(i):
		return "%s %s ×%d" % [D.CONSUMABLE[i].e, D.CONSUMABLE[i].n, used[i]]))})


static func _join(lines: Array) -> String:
	return " ".join(lines.filter(func(l): return l != ""))


## A dungeon level is won or lost: rewards and consequences, saved. chests: the line about the chests
## they opened. Gives the report.
static func dungeon_finish(r: Dictionary, win: bool, chests := "") -> String:
	var S := St.S
	var L: float = r.LS
	var town: bool = r.mode == "raid"
	var f: float = (1.0 if win else 0.25) * (1.5 if int(L) % 5 == 0 else 1.0) * (D.RAID.lootWin if town else 1.0)
	var w: float = 1 + D.WORKS.workshop * S.b.workshop
	var wood := J.rounded((10 + 3 * L) * f * w)
	var stone := J.rounded((4 + 2 * L) * f * w)
	S.res.wood += wood
	S.res.stone += stone
	# Crystals are for a win only, those from chests too: a party that is beaten must not be paid.
	var crystals : float = win_pays(L) if win else 0
	Money.town_gain(crystals + (r.get("haul", 0.0) if win else 0))
	if win:
		S.dayWins = {"day": Clock.day_id(), "n": _wins_today() + 1}
	S.get_or_add("seen", {})[J.num(L)] = 1.0
	var team := team_of(r)
	var fc := ""
	var up := ""
	var loot := []
	if win:
		S.gear += 1
		S.pop += 2
		for i in D.RAID.drops if town else 1:
			loot += Inv.drop(L)
		if town:
			S.liberated = S.get("liberated", 0.0) + 1
		fc = claim_relic(L)
		up = climb_floor(team, L)
		if L == S.unlocked:
			S.clearedAt = Clock.world_now()
			if L < 100:
				S.unlocked += 1
	var hurt: Array = r.units.filter(func(u): return (
		not u.get("dead", false) and u.hp > 0 and u.hp / u.max < 0.2))
	for u in hurt:
		u.c.recoveringUntil = Clock.world_now() + Clock.play_ms(10 * 60000)
	var rm := run_result(win, team, L)
	if hurt.size():
		rm += " " + Words.t(
			"raid.recovering", {"names": ", ".join(hurt.map(func(u): return u.name))})
	St.busy = false
	# Back at work before the town lives the hours of the battle, so no pay is missed.
	Posts.back_to_work()
	S.last = "win" if win else "loss"
	Opening.opening_home(win and town)
	St.save()
	Hooks.emit("sound", "win" if win else "lose")
	var next := win_pays(L)
	var saves: Array = r.get("saves", [])
	return _join([
		Words.t("raid.freed" if win and town else "raid.cleared" if win else "raid.beaten", {
			"level": L,
			"n": r.gobs.size(),
			"killed": r.killed,
			"mon": r.mon.to_lower(),
			"drops": D.RAID.drops,
			"loot": "🪵%d 🪨%d%s" % [wood, stone, " ◆%d" % crystals if crystals else ""],
		}),
		(
			Words.t("raid.gear", {"items": ", ".join(loot.map(
				func(it): return Inv.item_icon(it) + " " + Inv.grade_name(it)))})
			if loot.size()
			else ""),
		up,
		fc,
		_used_line(r),
		chests,
		Words.t("raid.next" if next else "raid.nextNone", {"n": next}) if win else "",
		_raid_loot() if win and Dice.rand() < D.BAG.drop else "",
		Words.t("raid.heroic", {"moments": " ".join(saves.slice(0, 3))}) if saves.size() else "",
		rm,
	])


# A consumable found on the way, into the stash (potions: the town's store).
static func _raid_loot() -> String:
	var it := Inv.new_consumable()
	Inv.stash_add(it)
	return Words.t("raid.found", {"items": D.CONSUMABLE[it.k].e + " " + D.CONSUMABLE[it.k].n})


# ---------- the dungeon breaks open ----------

## How many monsters level L has, and whose they are (mon() in js/combat.js).
static func _monsters(L: float) -> Dictionary:
	var fam: String = D.DEPTHS[0].fam
	for d in D.DEPTHS:
		if L >= d.from:
			fam = d.fam
	return {"name": fam, "count": 30 + 2 * (L - 1) + (10 if int(L) % 5 == 0 else 0)}


## The next waiting break battle, if any (nothing else may be going on): { L, team }, for the battle side
## to start; {} when there is none, or when nobody was home to fight and it is over already.
static func defense_call() -> Dictionary:
	var S := St.S
	if St.busy or St.battle != null or S.get("breakQ", 0.0) <= 0 or not S.get("started", false):
		return {}
	var L: float = S.get("unlocked", 1.0)
	var team := Defenses.defenders()
	if team.size():
		return {"L": L, "team": team}
	# Nobody home: every invader gets through, as many as defenders would have met.
	var M := _monsters(L)
	var left := maxf(1, J.up(M.count * D.BREAK.share))
	var waves := maxf(1, J.up(left / D.BREAK.wave))
	var n := 0.0
	for i in waves:
		var k := J.rounded(left / float(waves - i))
		left -= k
		n += maxf(1, J.rounded(k * D.RAID.share))
	S.breakQ -= 1
	S.erase("brokeIn")
	S.report = Words.t(
		"raid.unguarded", {"n": n, "mon": M.name.to_lower(), "dmg": Defenses.break_damage(1)})
	St.save()
	Hooks.emit("redraw")
	return {}


## The defense has begun: guards keep their post, for this is their work; a cook's or worker's waits.
static func defense_begun(team: Array) -> void:
	St.S.report = ""
	Posts.leave_jobs(team.filter(func(c): return not Defenses.is_guard(c.name)).map(
		func(c): return c.name))


## Another monster reached the gate, n by now. It is written down at once, so that closing the game does
## not put it back outside; what they do to the town follows when the battle ends.
static func broke_in(n: float) -> void:
	St.S.brokeIn = n
	St.save()


## The defense is over. r.breached: how many of r.gobs got in, those still standing included. Gives the
## report.
static func defense_finish(r: Dictionary) -> String:
	var S := St.S
	var n: float = r.gobs.size()
	var b: float = r.breached
	var dmg := Defenses.break_damage(b / n)
	# Champions who fall defending the town are gone, but their gear is safe at home.
	var dead := Burial.bury(
		r.units.filter(func(u): return u.get("dead", false)).map(func(u): return u.c),
		Burial.fell_how(r))
	for c in dead:
		Burial.gear_home(c)
	var grief := []
	for c in dead:
		grief += Rel.grief_for(c.name, 1)
	# Guards who held their post gain courage.
	for u in r.units:
		if not u.get("dead", false) and Defenses.is_guard(u.name):
			u.c.rs = minf(100, u.c.get("rs", 50.0) + 5)
	Lodge.lodge_fix()
	Defenses.def_fix()
	S.breakQ = maxf(0, S.get("breakQ", 0.0) - 1)
	S.erase("brokeIn")
	var mon: String = r.mon.to_lower()
	var head := (
		Words.t("raid.brokeIn", {"b": b, "n": n, "mon": mon, "dmg": dmg})
		if b
		else Words.t("raid.held", {"n": n, "mon": mon}))
	S.report = Words.t("raid.brokeOpen", {"head": head})
	St.busy = false
	Posts.back_to_work()
	St.save()
	Hooks.emit("sound", "lose" if b else "win")
	return _join([
		head,
		_used_line(r),
		(
			Words.t("raid.fallenDefending", {"names": ", ".join(dead.map(func(c): return c.name))})
			if dead.size()
			else ""),
		" ".join(grief.slice(0, 3)),
		Words.t("raid.anotherWave") if S.breakQ else "",
	])


## The opening's fight in the street is over.
static func street_finish(r: Dictionary, win: bool) -> void:
	St.busy = false
	var dead := Burial.bury(
		r.units.filter(func(u): return u.get("dead", false)).map(func(u): return u.c),
		Burial.fell_how(r))
	for c in dead:
		Burial.gear_home(c)
	for c in dead:
		Rel.grief_for(c.name, 1)
	if win:
		Opening.opening_held()
	St.save()
	Hooks.emit("sound", "win" if win else "lose")
