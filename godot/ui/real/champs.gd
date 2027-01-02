# The champions' pages, told from the save (js/unitsview.js, unitspage.js, lobbymenu.js, store.js, synthview.js):
# each function gives a page of ui/pages/ what it is to show.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Packs := preload("res://ui/real/packs.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Units := preload("res://rules/town/units.gd")
const Tactics := preload("res://rules/battle/tactics.gd")
const CoreUnits := preload("res://rules/core/units.gd")
const Inv := preload("res://rules/core/inventory.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Tables := preload("res://rules/core/tables.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const PathView := preload("res://ui/real/pathview.gd")
const Clock := preload("res://rules/core/clock.gd")
const Town := preload("res://rules/town/town.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Wild := preload("res://rules/town/wildgate.gd")
const Trip := preload("res://rules/battle/trip.gd")
const Jail := preload("res://rules/town/jail.gd")
const Tax := preload("res://rules/town/tax.gd")
const Money := preload("res://rules/town/money.gd")

static var DESC: Dictionary = Tables.of("skills").DESC
static var SUPPORT_USE: Dictionary = Tables.of("skills").SUPPORT_USE
static var SKL: Dictionary = Tables.of("jobtables").SKL
static var FAMILY: Dictionary = Tables.of("monsters").FAMILY


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


## The picked champion: { c, loc, i }, or null when nobody is left.
static func picked() -> Variant:
	var all := Units.all_units()
	if all.is_empty():
		return null
	if Ui.usel >= all.size():
		Ui.usel = 0
	return all[Ui.usel]


# ---------- all of them ----------

static func units() -> Dictionary:
	var all := Units.all_units()
	var x: Variant = picked()
	var cards := []
	for i in all.size():
		var u: Dictionary = all[i]
		var more := {tag = t("units.partyTag")} if u.loc == "Party" else {}
		if Ui.usw:
			more.lit = "from" if i == Ui.usel else "to" if u.loc != x.loc else ""
		cards.append(C.champ(u.c, more))
	var out := {
		cards = cards,
		count = t("units.countOne" if all.size() == 1 else "units.count", {n = float(all.size()), party = float(St.S.champs.size()), max = D.PARTY_MAX}),
		fallen = fallen(),
		legends = D.LEG.keys().map(legend),
		open = Ui.legends,
	}
	if St.S.get("started") and not has_hero() and not St.S.get("heroName"):
		out.make = t("bld.chamber.hero")
	if Ui.usw:
		out.swap = t("units.tapReserve" if x.loc == "Party" else "units.tapParty")
	return out


static func has_hero() -> bool:
	return St.all_c().any(func(c: Dictionary) -> bool: return c.get("hero", false))


static func fallen() -> Array:
	var list := J.last(St.S.get("fallen", []), 20)
	list.reverse()
	return list.map(func(x: Dictionary) -> String: return "🪦 %s, %s, %s" % [x.n, x.r, fell(x)])


static func fell(x: Dictionary) -> String:
	if x.get("town"):
		return t("units.fellTown")
	if x.get("by", "") in ["trip", "hunger", "rite"]:
		return t("units.fell." + x.by)
	return t("units.fellOn", {level = x.get("L", 0.0)})


static func legend(id: String) -> Dictionary:
	var l: Dictionary = D.LEG[id]
	var own := St.all_c().any(func(c: Dictionary) -> bool: return c.get("legend", "") == id)
	var gone: bool = St.S.get("fallen", []).any(func(f: Dictionary) -> bool: return f.n == l.name)
	return {
		name = l.name,
		pic = id + ".webp",
		sub = "%s · %s · %s" % ["★".repeat(6), D.ROLE[l.role], l.title],
		now = t("units.inRoster" if own else "raid.state.fallen" if gone else "units.notYet"),
		text = l.bio,
		kit = l.kit,
		lines = l.lines,
		note = "" if own or gone else t("units.legendChance"),
	}


# ---------- one of them ----------

static func champion() -> Dictionary:
	var x: Dictionary = picked()
	var c: Dictionary = x.c
	var s := CoreUnits.stats(c)
	var known := support(c)
	var cls: String = c.get("cls", "")
	var sub := cls if cls else ", ".join(known)
	var blow: Dictionary = D.RAID.crit
	var crit := roundi(100 * (blow.chance + (blow.assassin if cls == "Assassin" else 0.0) + Inv.ranged_of(c).get("crit", 0.0)))
	var acc: float = D.RAID.acc + (D.RAID.accArcher if cls == "Archer" else 0.0)
	var place := t("units.inParty" if x.loc == "Party" else "units.inReserve")
	var rest := Trip.rest_left(c)
	if C.Hurt.is_hurt(c):
		place += " · " + C.hurt_tag(c)
	elif Jail.jailed(c):
		place += " · " + t("lodge.at.jail")
	elif Trip.in_mist(c.name):
		place += " · " + t("trip.away")
	elif rest:
		place += " · " + t("trip.resting", {left = rest})
	if CoreUnits.fearful(c):
		place += " · 😨"
	if c.get("grief"):
		place += " · 🖤"
	var role: String = "[b]%s[/b] · " % t("units.yourHero") if c.get("hero") else ""
	role += D.ROLE[c.role]
	if sub:
		role += " · " + (D.ELS[c.el].e + " " if c.get("el") else "") + sub
	var out := {
		tab = Ui.utab, rail = "units", c = C.who(c), max = D.MAX_LV, role = role, place = place, here = x.loc == "Party",
		status = [
			["❤️", t("row.health"), J.num(s.hp)], ["⚔️", t("row.damage"), J.num(s.atk)], ["🛡️", t("row.defense"), J.num(s.def)],
			["🎯", t("row.accuracy"), J.num(acc) + "%"], ["💥", t("row.critChance"), "%d%%" % crit],
		],
		tabs = ["combat", "social", "skills", "gear", "skins"].map(func(q: String) -> Array: return [q, t("units.tab." + q)]),
		swap = {
			t = t("units.cancelSwap" if Ui.usw else "units.swapOut" if x.loc != "Reserve" else "units.add" if St.S.champs.size() < D.PARTY_MAX else "units.swapIn"),
			off = St.busy or St.S.get("bench", []).is_empty(),
		},
		note = t("units.statsNote"),
	}
	if Ui.swmsg:
		out.why = C.bare(Ui.swmsg)
	# The town can pay for them here: a debt always, the tax from the day before.
	if Tax.tax_mark(c) or Jail.debt(c):
		out.lines = [C.tax_words(c)]
		if Jail.debt(c) or Tax.can_help(c):
			out.pay = C.pay_button(c, St.busy)
	match Ui.utab:
		"skins": out.parts = skins(c)
		"skills": out.parts = skills(c)
		"social": out.parts = social(c)
		"gear": out.merge(Packs.gear_tab(c))
		_: out.parts = combat(c, s, crit, acc, known, sub) + promo(c)
	return out


static func support(c: Dictionary) -> Array:
	return c.get("sskills", []).filter(func(k: String) -> bool: return SUPPORT_USE.has(k)) if D.SKILLS.has(c.role) else []


static func combat(c: Dictionary, s: Dictionary, crit: int, acc: float, known: Array, sub: String) -> Array:
	var cls: String = c.get("cls", "")
	var lv: float = c.get("lv", 1.0)
	var top: bool = lv >= D.MAX_LV
	var shot := Inv.ranged_of(c)
	var floor_: float = CoreUnits.floor_of(c)
	var mood: Dictionary = Lodge.mood(c)
	var none := t("row.none")
	var list := []
	if c.get("born"):
		list.append(C.row(t("row.stars"), t("row.promoted", {star = c.star, born = c.born})))
	list.append(C.row(t("row.level"), "%s / %s%s" % [J.num(lv), J.num(D.MAX_LV), " " + t("row.max") if top else ""]))
	list.append(C.row(t("row.climb"), (t("row.cleared", {n = floor_}) if floor_ else t("row.notStarted")) + ("" if top else " · " + t("row.next", {n = floor_ + 1}))))
	list.append(C.row(t("row.health"), s.hp))
	list.append(C.row(t("row.damage"), s.atk))
	list.append(C.row(t("row.defense"), s.def))
	var regen: Variant = Inv.eq_bonus(c).get("regen", 0.0)
	list.append(C.row(t("row.regen"), t("row.regenNote", {n = "+" + J.num(regen), s = D.GEAR_REGEN.every}) if regen else none))
	list.append(C.row(t("row.accuracy"), J.num(acc) + "%"))
	list.append(C.row(t("row.critChance"), "%d%%" % crit))
	list.append(C.row(t("row.critDamage"), "%d%%" % roundi(100 * (D.RAID.crit.deep if cls == "Assassin" else D.RAID.crit.blow))))
	var shots: float = shot.get("shots", 1.0)
	list.append(C.row(t("row.attacks"), "1" if shot.is_empty() else t("row.shots" if shots > 1 else "row.shot", {n = shots})))
	list.append(C.row(t("row.pierce"), t("row.yes" if cls in ["Mage", "Necromancer"] or shot.get("pierce") else "row.no")))
	if cls == "Necromancer":
		list.append(C.row(t("row.special"), t("row.minions")))
	if c.get("el"):
		list.append(C.row(t("hero.element"), D.ELS[c.el].e + " " + D.ELS[c.el].n))
	var m := roundi((mood.m - 1) * 100)
	list.append(C.row(t("row.mood"), none if mood.m == 1 else t("row.stats", {p = ("+" if m > 0 else "") + str(m)})))
	list.append(C.row(t("row.resolveFx"), t("row.stats", {p = "+5"}) if c.get("rs", 50.0) >= 70 else none))
	if J.has(St.S.champs, c):
		var b := roundi((Rel.bond_mul(c, St.S.champs) - 1) * 100)
		list.append(C.row(t("row.bonds"), t("row.bondFx", {p = ("+" if b > 0 else "") + str(b)}) if b else none))
	list.append(C.row(t("row.wins"), c.get("wins", 0.0)))
	var out := [C.rows(list)]
	var does := "<br>".join(known.map(func(id: String) -> String: return ("<b>%s:</b> " % id if known.size() > 1 else "") + DESC.get(id, "")))
	if not does:
		does = DESC.get(sub, C.ROLED.get(c.role, ""))
	if does:
		out.append(C.words(does))
	if c.get("el"):
		var good := FAMILY.keys().filter(func(k: String) -> bool: return FAMILY[k].get("weak", "") == c.el)
		var bad := FAMILY.keys().filter(func(k: String) -> bool: return FAMILY[k].get("resist", "") == c.el)
		out.append(C.words(t("units.elNote", {el = D.ELS[c.el].e + " " + D.ELS[c.el].n, good = ", ".join(good), bad = ", ".join(bad), cost = D.RETRAIN}), true))
		var stuck: bool = Money.town_money() < D.RETRAIN or St.busy or Wild.is_out(c.name)
		out.append(C.chips(D.ELS.keys().map(func(q: String) -> Dictionary: return C.tap(D.ELS[q].e + " " + D.ELS[q].n, "el", {k = q}, c.el == q or stuck, c.el == q))))
	if c.get("legend"):
		out.append(C.words("<br>".join(D.LEG[c.legend].kit.map(func(k: Array) -> String: return "<b>%s:</b> %s" % k)), true))
	return out


static func promo(c: Dictionary) -> Array:
	var p: Variant = Units.promo_info(c)
	var out := [C.title(t("promo.title"))]
	if Ui.promo_msg:
		out.append(C.box([C.words(Ui.promo_msg)]))
	if p == null:
		out.append(C.words(t("promo.max"), true))
		return out
	var gone: bool = Wild.is_out(c.name)
	var at: float = CoreUnits.floor_of(c)
	out.append(C.words(t("promo.needs", {from = c.star, to = c.star + 1, level = p.at, name = c.name, now = t("promo.done") if at >= p.at else t("promo.now", {level = at})}), true))
	out.append(C.mats(p.cost, t("mats.attempt")))
	out.append(C.words(C.tm("promo.chances", {ok = 100 - p.fail - p.death, fail = p.fail, death = p.death}), true))
	out.append(C.go([C.tap(t("promo.go"), "promo", {}, not (p.ready and p.paid and not St.busy and not gone))]))
	if gone:
		out.append(C.words(Wild.out_txt(c), true))
	return out


static func social(c: Dictionary) -> Array:
	var so: float = c.get("soc", 50.0)
	var mood: Dictionary = Lodge.mood(c)
	var hard: Dictionary = Units.resolve(c)
	var list := [
		C.row(t("hero.pers"), c.get("pers", "—")),
		C.row(t("row.soc"), "%s · %s" % [J.num(so), t("soc.very" if so >= 70 else "soc.friendly" if so >= 45 else "soc.reserved" if so >= 25 else "soc.loner")]),
		C.row(t("row.happy"), "%s %d · %s" % [mood.e, J.rounded(c.get("hap", 50.0)), mood.n]),
		C.row(t("row.resolve"), "%s %d · %s" % [hard.e, J.rounded(c.get("rs", 50.0)), hard.n]),
	]
	if c.get("grief"):
		list.append(C.row(t("row.grieving"), t("row.grief", {name = c.grief.n, h = J.up(c.grief.h)})))
	list.append(C.row(t("row.home"), Lodge.home_txt(c)))
	list.append(C.row(t("row.job"), Town.job_txt(c)))
	list.append(C.row(t("row.wins"), c.get("wins", 0.0)))
	var about: String = D.PERS.get(c.get("pers", ""), "") + " " + (t("soc.busy") if so >= 60 else t("soc.crowded") if so < 40 else "")
	var out := [C.rows(list), C.words(about.strip_edges(), true)]
	# Those they are close to, or cannot stand.
	out.append(C.title(t("rel.title")))
	var near := St.all_c().filter(func(o: Dictionary) -> bool: return not is_same(o, c) and absf(Rel.rel_v(c.name, o.name)) >= 5)
	J.sort_by(near, func(a: Dictionary, b: Dictionary) -> float: return absf(Rel.rel_v(c.name, b.name)) - absf(Rel.rel_v(c.name, a.name)))
	if near.is_empty():
		out.append(C.words(t("rel.none"), true))
	else:
		var line := func(o: Dictionary) -> Dictionary:
			var v: float = Rel.rel_v(c.name, o.name)
			var l := Rel.rel_lab(v)
			return C.row(C.RI[o.role] + " " + o.name, "%s %s (%d)" % [l.e, l.n, J.rounded(v)])
		out.append(C.rows(near.slice(0, 6).map(line)))
	var events := J.last(St.S.get("evts", []).filter(func(e: Dictionary) -> bool: return e.a == c.name or e.b == c.name), 3)
	if events:
		events.reverse()
		out.append(C.title(t("rel.recent")))
		for e: Dictionary in events:
			out.append(C.words("💞 " + e.txt, true))
	out.append(C.words(t("rel.note"), true))
	if c.get("memories"):
		out.append(C.title(t("soc.memories"), null, 16))
		var i := 0
		for m: Dictionary in c.memories:
			i += 1
			out.append(C.words("%d. %s" % [i, Rel.recall(m)]))
	return out + wishes(c)


static func wishes(c: Dictionary) -> Array:
	var ws: Array = Lodge.wishes(c)
	if ws.is_empty():
		return []
	var room := room_name(ws[0].k)
	var list := ws.map(
		func(w: Dictionary) -> Dictionary:
			var f: Dictionary = D.FURNITURE[w.f]
			return {ic = f.get("icon", f.get("e", "")), t = f.n, lines = [t("in.wishOk" if w.ok else "in.wishWant", {room = room_name(w.k)})]}
	)
	var note := t("in.wishNote", {name = c.name, room = room})
	if ws.all(func(w: Dictionary) -> bool: return w.ok):
		note += " " + t("in.allWishes")
	return [C.title(t("in.wishes")), C.cards(list, 150), C.words(note, true)]


static func room_name(k: Variant) -> String:
	var key := J.num(k)
	if key == "lodge" or key == "guard":
		return t("in.the", {name = t("map." + key)})
	return t("in.the", {name = D.BLD[St.S.plots[int(key)].k].n.to_lower()})


static func skills(c: Dictionary) -> Array:
	var out := []
	var mana := func(n: Variant) -> String: return " " + t("paths.wait", {s = n})  # (how long each waits: there is no mana)
	var own := func(id: String, name: String, says: String, cd: Variant = 0) -> Dictionary: return {a = name, b = C.said(says + (mana.call(cd) if cd else "")), pic = "skill:" + id}
	var known := support(c)
	var list := []
	# Whoever has paths (a Guardian, a Mage): the panel where a path and its skills are chosen; on a path, their six, the
	# passive and the mastery, in place of all their other skills, as on the wheel.
	var walks := false
	if GuardPath.paths_for(c):
		var P: Variant = GuardPath.path_of(c)
		out.append(C.go([C.tap(t("paths.open" if P else "paths.openPick" if GuardPath.path_open(c) else "paths.openLook"), "paths")]))
		if P:
			walks = true
			for id: String in PathView.places(c):
				if id:
					var K := PathView.row_of(c, id)
					list.append({a = K.n, b = C.said(K.d + (mana.call(K.cd) if K.get("cd") else "")), pic = PathView.pic(id)})
			list.append({a = P.passive.n, b = C.said(P.passive.d[GuardPath.path_rank(c) - 1])})
			var M: Variant = GuardPath.mastery_of(c)
			if M:
				list.append({a = M.n, b = C.said(M.d)})
	if c.role == "tank" and not list:
		list = [
			own.call("t:taunt", t("raid.ab.taunt"), t("raid.ab.tauntNote"), D.RAID.skill.tank.cd), own.call("c:sweep", t("raid.ab.sweep"), t("raid.ab.sweepNote"), D.RAID.sweep.cd),
			own.call("w:wall", t("raid.tag.shieldWall"), t("raid.ab.wallNote"), D.RAID.wallCd), own.call("k:bash", t("raid.ab.bash"), t("raid.ab.bashNote"), D.RAID.bash.cd),
		]
		for id: String in c.get("tskills", []):
			if D.TANK_SKILLS.has(id):
				var k: Dictionary = D.TANK_SKILLS[id]
				list.append(own.call("r:" + id, k.n, k.d, k.cd))
	elif c.role != "tank" and not walks:
		for k: String in known:
			list.append(own.call("s:" + k, k, DESC[k], SUPPORT_USE[k].cd))
	if list:
		out.append_array([C.title(t("skills.combat")), C.rows(list)])
		var most: float = D.SUPPORT_LEARN[-1]
		if D.SKILLS.has(c.role) and known.size() < most:
			out.append(C.words(t("skills.moreStars", {n = float(known.size()), most = most}), true))
	list = []
	if walks:
		return out + _crafts(c)
	if c.role == "healer":
		list.append(own.call("b:bubble", t("raid.ab.bubble"), t("raid.ab.bubbleNote"), D.RAID.bubble.cd))
	for id: String in c.get("heals", []):
		if D.HEAL_SKILLS.has(id):
			var h: Dictionary = D.HEAL_SKILLS[id]
			list.append(own.call("h:" + id, h.n, "%s%s · %s" % [h.d, mana.call(h.cd), t("skills.radius" if h.type == "group" else "skills.reach", {n = h.get("range", D.RAID.healRange)})]))
	if list:
		out.append_array([C.title(t("skills.healing")), C.rows(list)])
	var path: Array = CoreUnits.mage_path(c)
	if path:
		out.append(C.title(t("skills.path", {el = D.ELS[c.el].e + " " + D.ELS[c.el].n})))
		list = []
		for sp: Dictionary in path:
			var more: String = t("paths.wait", {s = sp.cd}) if sp.known else t("skills.unlocks", {lv = maxf(1, sp.lv - (c.star - 1) * D.MAGE_HEADSTART)})
			var r := {a = sp.n if sp.known else "🔒 " + sp.n, b = C.said(sp.d + " " + more)}
			if sp.known:
				r.pic = "skill:m:" + sp.n
			else:
				r.dim = true
			list.append(r)
		out.append(C.rows(list))
	list = []
	for id: String in c.get("dskills", []):
		if D.DPS_SKILLS.has(id):
			list.append(own.call("d:" + id, D.DPS_SKILLS[id].n, D.DPS_SKILLS[id].d, D.DPS_SKILLS[id].cd))
	if list:
		out.append_array([C.title(t("skills.combat")), C.rows(list)])
	return out + _crafts(c)


# What they are good at in town.
static func _crafts(c: Dictionary) -> Array:
	var out := []
	var list := []
	for k: String in SKL:
		if k == "arcane" and not D.TOWER.classes.has(c.get("cls", "")):
			continue
		var h: float = c.get("sk", {}).get(k, 0.0)
		var l: float = CoreUnits.j_lv(c, k)
		list.append({a = SKL[k].e + " " + SKL[k].n, b = t("walk.lv", {l = l}), share = 1.0 if l >= 10 else J.rounded(100 * fmod(h, 24) / 24) / 100})
	out.append_array([C.title(t("skills.crafts")), C.rows(list), C.words(t("skills.craftAbout", {job = "<b>%s</b>" % Town.job_txt(c)}), true)])
	out.append(C.words("<br>".join(SKL.values().map(func(k: Dictionary) -> String: return k.e + " " + k.fx)), true))
	return out


static func skins(c: Dictionary) -> Array:
	var one := func(id: String, sign: String, name: String) -> Dictionary:
		var on: bool = c.get("skin", "default") == id
		var card := {ic = sign, t = name, lines = [t("skin.on" if on else "skin.tap")], what = "skin", with = {k = id}}
		if on:
			card.on = true
		return card
	var list := [one.call("default", C.RI[c.role], t("skin.default"))]
	for k: Dictionary in D.SKINS:
		if k.r == c.role and St.S.get("skins", []).has(k.id):
			list.append(one.call(k.id, k.e, k.n))
	list.append({ic = "🛒", t = t("skin.more"), lines = [t("skin.store")], what = "gostore", with = {k = "1"}})
	return [C.cards(list)]


# ---------- the party ----------

static func party() -> Dictionary:
	var all := Units.all_units()
	var plan := Tactics.party_plan(St.S)
	var team: Array = St.S.champs
	var slots := places(team, plan.formation)
	var deep := 0.0
	var front := []
	for i in team.size():
		deep = maxf(deep, slots[i].y)
		if slots[i].y == 0:
			front.append(team[i].name)
	var cards := []
	for i in team.size():
		var c: Dictionary = team[i]
		var more := {tag = t("lobby.front" if slots[i].y == 0 else "lobby.rear" if slots[i].y == deep else "lobby.mid")}
		if c.get("recoveringUntil", 0.0) > Clock.world_now():
			more.hurt = "🩹 " + t("lobby.hurt", {n = Clock.play_min_left(c.recoveringUntil)})
		cards.append(C.champ(c, more))
	var choices := func(plan_: String, ids: Array) -> Array:
		return ids.map(
			func(id: String) -> Dictionary:
				var b := C.tap(t("lobby.tactic." + id), "plan", {k = plan_, choice = id}, St.busy, plan[plan_] == id)
				b.dots = places(team, id).map(func(p: Vector2) -> Array: return [p.x * 29 / 92, (p.y + 14) * 29 / 92]) if plan_ == "formation" else []
				return b
		)
	var out := {
		count = t("lobby.partyCount", {n = float(team.size()), max = D.PARTY_MAX}),
		plans = [
			{t = t("lobby.formation"), note = t("lobby.frontLine", {names = " · ".join(front)}), list = choices.call("formation", Tactics.FORMATIONS)},
			{t = t("lobby.targeting"), note = t("lobby.aim." + plan.priority), list = choices.call("priority", Tactics.PRIORITIES)},
		],
		party = cards,
		free = maxi(0, int(D.PARTY_MAX) - team.size()),
		reserve = all.filter(func(u: Dictionary) -> bool: return u.loc != "Party").map(func(u: Dictionary) -> Dictionary: return C.champ(u.c)),
		swaps = not St.busy and not St.S.get("bench", []).is_empty(),
	}
	if team.is_empty():
		out.plans = []
	return out


## Where each of them marches (js/tactics.js, formationSlots), for the drawing and for who is in front:
## x to the side, y back. The battle's rules have the same (rules/battle); this goes once they are here.
static func places(team: Array, shape: String) -> Array:
	return Tactics.formation_slots(team, shape).map(func(o: Dictionary) -> Vector2: return Vector2(o.side, o.depth))


# ---------- the store ----------

static func store() -> Dictionary:
	var own: Array = St.S.get("skins", [])
	var list := []
	for k: Dictionary in D.SKINS:
		if Ui.sf != "all" and k.r != Ui.sf:
			continue
		var has := own.has(k.id)
		var sure: bool = Ui.scf == k.id
		list.append({
			k = k.id, ic = k.e, col = k.c, t = k.n, sub = t("store.roleSkin", {role = D.ROLE[k.r]}),
			buy = t("store.owned") if has else t("store.confirm") if sure else t("store.buy", {p = k.p}),
			off = has or Money.town_money() < k.p, sure = sure and not has,
		})
	return {
		purse = "◆ " + J.num(Money.town_money()),
		kinds = ["all", "tank", "healer", "damage", "enhancer", "sabotager"].map(
			func(r: String) -> Dictionary: return {k = r, t = t("store.all") if r == "all" else D.ROLE[r], on = Ui.sf == r}
		),
		list = list,
		note = Ui.smsg if Ui.smsg else t("store.note"),
	}


# ---------- synthesis ----------

static func synth() -> Dictionary:
	var can := Units.all_units().filter(func(u: Dictionary) -> bool: return u.loc == "Reserve" and not Wild.is_out(u.c.name))
	Ui.syf = Ui.syf.filter(func(name: String) -> bool: return can.any(func(u: Dictionary) -> bool: return u.c.name == name))
	var out := [C.title(t("bld.synth"), C.tap(t("wild.backToTown"), "syb")), C.words(t("synth.about"), true)]
	if Ui.sym:
		out.append(C.box([C.words(Ui.sym)]))
	out.append(C.words(t("synth.have", {n = "<b>✨ %s</b>" % J.num(J.down(St.S.res.get("essence", 0.0)))}), true))
	out.append(C.title(t("synth.pick")))
	# (Never the hero: they are your main character.)
	var list := []
	var gain := 0.0
	for u: Dictionary in can:
		var c: Dictionary = u.c
		var on := Ui.syf.has(c.name)
		if on:
			gain += Units.ess_of(c)
		if c.get("hero"):
			continue
		var card := {c = C.who(c), t = c.name, stars = int(c.star), lines = ["%s · ✨%s" % [t("walk.lv", {l = c.get("lv", 1.0)}), J.num(Units.ess_of(c))]], what = "syf", with = {k = c.name}}
		if on:
			card.on = true
		list.append(card)
	out.append(C.cards(list) if list else C.words(t("synth.only"), true))
	out.append(C.box([C.words("<b>%s</b>" % t("synth.gain", {n = gain})), C.go([C.tap(t("synth.go"), "sygo", {}, Ui.syf.is_empty() or St.busy)]), C.words(t("synth.gone"), true)]))
	return {parts = out}
