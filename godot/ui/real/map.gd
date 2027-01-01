# The town's map and the panels of its places, told from the save (js/map.js, mappanel.js, sbmap.js,
# wanderview.js). The streets open the same panels.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Work := preload("res://ui/real/work.gd")
const Guild := preload("res://ui/real/guild.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Tables := preload("res://rules/core/tables.gd")
const Clock := preload("res://rules/core/clock.gd")
const Units := preload("res://rules/town/units.gd")
const CoreUnits := preload("res://rules/core/units.gd")
const Town := preload("res://rules/town/town.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Homes := preload("res://rules/town/homes.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Guards := preload("res://rules/battle/defenses.gd")
const Money := preload("res://rules/town/money.gd")
const Potions := preload("res://rules/town/potions.gd")
const Weather := preload("res://rules/town/weather.gd")
const Wild := preload("res://rules/town/wildgate.gd")
const Wander := preload("res://rules/town/wander.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Moments := preload("res://rules/town/moments.gd")
const Roads := preload("res://ui/real/roads.gd")
const Places := preload("res://rules/town/townplaces.gd")

const FROM := -65.0  # the map's north-west corner, in the town's units
const PX := 8.5  # points of the map for each unit
const WIDE := 130.0
const SIGN := {chamber = "✨", synth = "🔮", guard = "🛡️", lodge = "🛏️", wild = "🧭", portal = "🌀"}
const STREETS := [0, 42, 88, 140, 180, 228, 272]  # the gates, by bearing (js/stonebridge.js)
## Where to stop on each court (js/stonebridgelanes.js).
const STOPS := {
	orchard = [24.42, -40.0], ropery = [45.0, 12.65], mill = [-18.2, 46.5], smiths = [-32.2, 11.4], garden = [-42.0, -22.0], guild = [-50.6, -1.8],
}

static var tale := 0  # which of the baker's lines the card over the map shows
static var find := ""
## The talk going on with whoever's panel is open: { with: their name, msg }, and what this visit has seen.
static var talk := {}
static var talked := {}


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


## Where a point of the town is on the map.
static func spot(x: float, z: float) -> Array:
	return [(x - FROM) * PX, (z - FROM) * PX]


static func landmarks() -> Array:
	var out := [["sbm.square", [0.0, 11.0]]]
	for k: String in STOPS:
		out.append(["sbm.court." + k, STOPS[k]])
	out.append(["sbm.blacksmith", [-37.29, 1.07]])
	out.append(["sbm.apothecary", [20.03, 1.21]])
	for deg: int in STREETS:
		out.append(["sbm.gate.%d" % deg, Places.at(deg, 56)])
	return out


# ---------- the page ----------

static func stores() -> Array:
	return ["wood", "stone", "crystals", "food", "herbs", "ore", "potion"].map(
		func(r: String) -> Array: return [D.RESI[r], J.down(Potions.potions_all() if r == "potion" else Money.stock(r)), D.RESN[r]]
	)


static func town() -> Dictionary:
	var spots: Dictionary = Places.place_spots(St.S.plots)
	var inn: Dictionary = St.S.lodge
	var pins := []
	var pin := func(k: String, sign: String, label: String, name: String, kind: String) -> Dictionary:
		var p := spot(spots[k].at[0], spots[k].at[1])
		var one := {k = k, x = p[0], y = p[1], sign = sign, label = label, name = name, kind = kind}
		if Ui.msel == k:
			one.on = true
		pins.append(one)
		return one
	for k: String in SIGN:
		if spots.has(k):
			var one: Dictionary = pin.call(k, SIGN[k], t("map." + k), t("map." + k), "fx")
			if k == "lodge":
				one.hp = maxf(0, inn.hp) / Town.lodge_max(inn)
				one.dim = inn.hp <= 0
	for k: String in Places.WAITS:
		if spots.has(k):
			pin.call(k, D.BLD[Places.WAITS[k]].e, t("sbm." + k), t("sbm." + k), "fx")
	for i in St.S.plots.size():
		var p: Variant = St.S.plots[i]
		if not spots.has(str(i)):
			continue
		if p == null:
			pin.call(str(i), "+", "", t("map.empty"), "lot")
			continue
		var one: Dictionary = pin.call(str(i), D.BLD[p.k].e, t("map.wrecked") if p.hp <= 0 else t("map.lv", {lv = p.l}), t("map.plot", {name = D.BLD[p.k].n, lv = p.l}), "")
		one.hp = maxf(0, p.hp) / Town.max_hp(p)
		one.dim = p.hp <= 0
	var out := {hud = stores(), pins = pins, folk = folk()}
	if Roads.on_foot():
		var p := spot(Roads.door().x, Roads.door().y)
		out.road = {x = p[0], y = p[1], t = "%s · %s" % [Roads.gate_name(), t("field.road.set")]}
	var open := panel(Ui.msel)
	if open:
		# (It opens on the side of the screen away from its place.)
		var x := -1.0
		if spots.has(Ui.msel):
			x = spot(spots[Ui.msel].at[0], 0)[0]
		elif Ui.msel.begins_with("w:"):
			x = walks.get(Ui.msel.substr(2), {}).get("x", -1.0)
		open.left = x >= WIDE * PX / 2
		out.panel = open
	if Ui.msel.is_valid_int() and St.S.plots[int(Ui.msel)] == null:
		var kinds: Array = D.BLD.keys()
		var order: Array = Tables.of("buildings").BLD_CAT.keys()
		J.sort_by(kinds, func(a: String, b: String) -> int: return order.find(D.BLD[a].cat) - order.find(D.BLD[b].cat))
		out.build = kinds.map(
			func(k: String) -> Dictionary:
				var b := {k = k, t = D.BLD[k].n, pic = "bld:" + k}
				if Ui.bk == k:
					b.on = true
				if not St.afford(Town.bcost(k, 0)) or Town.bld_locked(k):
					b.dim = true
				return b
		)
	else:
		var wx: Dictionary = Weather.wx_now().w
		out.foot = {weather = "%s %s" % [wx.e, wx.n], words = "⏳ " + C.said(t("bar.break", {left = "<b>%s</b>" % Defenses.left()})) if St.S.get("started") and St.S.get("clearedAt") else t("bar.tapPlot")}
		if St.S.get("started") and Units.free_champions() and not St.busy and Ui.solid:
			out.foot.walk = t("bar.walk")
	out.find = {list = [["", t("sbm.find")]] + landmarks().map(func(l: Array) -> Array: return [l[0], t(l[0])]), at = find}
	var lines := Moments.doorstop_lines()
	if lines:
		out.tale = {title = t("sq.baker"), lines = ["“%s”" % lines[mini(tale, lines.size() - 1)]], next = t("open.next")}
	return out


# ---------- champions strolling on the map ----------

static var walks := {}  # name -> { x, y, at, to, wait }: only in memory


static func corners() -> Array:
	var out := range(8).map(func(i: int) -> Array: return Places.at(i * 45, 18))
	for deg: int in [88, 140, 180, 228, 272]:
		out.append(Places.at(deg, 30))
	return out.map(func(p: Array) -> Array: return spot(p[0], p[1]))


## The corners next to corner i: round the square, and out along five streets.
static func next_to(i: int) -> Array:
	if i >= 8:
		return [[2, 3, 4, 5, 6][i - 8]]
	var out := [(i + 1) % 8, (i + 7) % 8]
	if i >= 2 and i <= 6:
		out.append(8 + i - 2)
	return out


static func folk() -> Array:
	var c := corners()
	var out := []
	var show: Array = Wander.wanderers().slice(0, int(Tables.of("life").WANDER.show))
	for who: Dictionary in show:
		if not walks.has(who.name):
			var i := randi() % c.size()
			walks[who.name] = {x = c[i][0], y = c[i][1], at = i, to = next_to(i).pick_random(), wait = randf() * 3}
		var w: Dictionary = walks[who.name]
		var one := {k = "w:" + who.name, x = w.x, y = w.y, c = C.who(who), name = t("wander.aria", {name = who.name})}
		if St.S.get("wlog", []).any(func(l: Dictionary) -> bool: return l.n == who.name and l.get("f") and Clock.world_now() - l.t < Tables.of("life").WANDER.fresh * 3600000.0):
			one.found = true
		if Ui.msel == one.k:
			one.on = true
		out.append(one)
	return out


## They go on a little (dt: seconds). Gives where each is now, by their key on the map.
static func stroll(dt: float) -> Dictionary:
	var c := corners()
	var rule: Dictionary = Tables.of("life").WANDER
	var out := {}
	for who: Dictionary in Wander.wanderers():
		var w: Variant = walks.get(who.name)
		if w == null:
			continue
		out["w:" + who.name] = w
		if w.wait > 0:
			w.wait -= dt
			continue
		var step: float = rule.speed / 100 * WIDE * PX * (0.5 if who.get("grief") else 1.0) * (1.3 if who.get("pers", "") == "Curious" else 1.0) * dt
		var to := Vector2(c[w.to][0], c[w.to][1])
		var now := Vector2(w.x, w.y).move_toward(to, step)
		w.x = now.x
		w.y = now.y
		if now == to:
			var on := next_to(w.to).filter(func(i: int) -> bool: return i != w.at)
			w.at = w.to
			w.to = on.pick_random() if on and randf() < 0.85 else next_to(w.at).pick_random()
			if randf() < rule.pause:
				w.wait = 1 + randf() * 4
	return out


# ---------- the panels ----------

## The panel of place k: { title, parts, go, after }, or {} when there is none to show.
static func panel(k: String) -> Dictionary:
	if not k:
		return {}
	if Places.WAITS.has(k):
		return waiting(k)
	if k.begins_with("w:"):
		return walker(k.substr(2))
	match k:
		"chamber": return chamber()
		"weather": return weather()
		"guard": return guard()
		"wild": return guild()
		"lodge": return lodge()
		"synth": return synth()
		"portal": return portal()
	return plot(int(k)) if k.is_valid_int() else {}


static func sheet(title: String, about: String, body: Array, go := [], after := []) -> Dictionary:
	return {title = title, parts = [C.words(about, true)] + body, go = go, after = after}


## A button of a panel, as js/map.js's act().
static func act(line: String, k: String, off := false) -> Dictionary:
	return C.tap(line, "act", {k = k}, off).merged({kind = "go"})


static func note(line: String) -> Dictionary:
	return C.words(line, true)


static func chamber() -> Dictionary:
	var c := Work.chamber()
	var first := [C.go([act(t("homes.button"), "openhm")])] if Homes.quarter_open() else []
	return sheet(t("bld.chamber"), c.d, first + c.body, c.go.map(func(b: Dictionary) -> Dictionary: return b.merged({kind = "go"})))


static func weather() -> Dictionary:
	var x := Weather.wx_now()
	var now := int(x.h / 4)
	var hours: Array = Tables.of("life").WXL
	var body := [{k = "mats", t = t("wx.today"), list = []}]
	for i in x.f.size():
		var w: Dictionary = D.WX[x.f[i]]
		var line := "%s %s: %s" % [w.e, hours[i], w.n]
		body.append(note("<b>%s %s</b>" % [line, t("wx.now")] if i == now else line))
	body.append(note(t("wx.about")))
	return sheet("%s %s" % [x.w.e, x.w.n], x.w.d + (" " + t("wx.night") if x.phase == "night" else ""), body)


static func walker(name: String) -> Dictionary:
	var c: Variant = St.champion(name)
	if c == null:
		return {}
	var mood: Dictionary = Lodge.mood(c)
	var hard: Dictionary = Units.resolve(c)
	var pers: String = c.get("pers", "")
	var mine := J.last(St.S.get("wlog", []).filter(func(x: Dictionary) -> bool: return x.n == name), 3)
	mine.reverse()
	var body := [note("%s %s · %s %s" % [mood.e, mood.n, hard.e, hard.n])]
	body.append(note("<br>".join(mine.map(func(x: Dictionary) -> String: return "%s %s" % [x.e, x.s])) if mine else t("wander.nothing")))
	var you := you_are()
	if talk.get("with") == name:
		body.append(note(talk.msg))
	elif you and not is_same(you, c):
		body.append(C.go([C.tap(t("walk.chat"), "mt", {k = "chat"})]))
	return sheet(
		"%s %s" % [c.name, "★".repeat(int(c.star))], "%s: %s %s" % [pers if pers else t("wander.who"), D.PERS.get(pers, ""), t("wander.party" if J.has(St.S.champs, c) else "wander.reserve")], body
	)


## Whoever the player walks as, or {} with nobody there.
static func you_are() -> Dictionary:
	var c: Variant = St.champion(St.S.get("walker", ""))
	if c:
		return c
	return St.S.champs[0] if St.S.champs else {}


static func guard() -> Dictionary:
	var def: Dictionary = St.S.def
	var out_there: int = def.guards.filter(func(g: Dictionary) -> bool: return g.get("pat", false)).size()
	var state := t("bld.guard.state", {n = float(def.guards.size()), max = Defenses.g_slots(), patrol = float(out_there), wall = def.wall, cut = J.rounded((1 - Guards.dmul()) * 100)})
	return sheet(t("bld.guard"), t("bld.guard.about"), [note(state)], [act(t("bld.guard.open"), "opendef"), act(Work.jail_tab(), "openjail"), act(t("bld.enter"), "inside")])


static func guild() -> Dictionary:
	var now := Guild.under_way()
	return sheet(t("map.wild"), t("guild.about"), now, [act(t("guild.open" if now else "guild.plan"), "openwild")])


static func health(hp: float, most: float) -> Dictionary:
	var f := maxf(0, hp) / most
	return {k = "mats", list = [{ic = "❤️", t = t("bld.health", {n = J.rounded(hp), max = most}), share = f, ok = false, col = "3f9a62" if f > 0.6 else "d9a43a" if f > 0.3 else "c4553c"}]}


static func lodge() -> Dictionary:
	var inn: Dictionary = St.S.lodge
	var there := func(list: Array) -> float: return float(list.filter(func(n: Variant) -> bool: return n != null).size())
	var relax: Array = Wander.at_spot("lodge") if inn.hp > 0 else []
	var most: float = Town.lodge_max(inn)
	var cold := St.all_c().filter(func(c: Dictionary) -> bool: return Lodge.sleeps(c) == "stable").size()
	var body := [health(inn.hp, most)]
	body.append(note(t("bld.lodge.state", {rooms = there.call(inn.rooms), max = float(inn.rooms.size()), stable = float(cold), chefs = there.call(inn.chefs), lv = inn.lv, menu = D.MEALS[inn.lv - 1]})))
	body.append(note(t("bld.lodge.relax", {who = ", ".join(relax.map(func(c: Dictionary) -> String: return c.name)) if relax else t("bld.lodge.nobody")})))
	var go := [act(t("bld.lodge.open"), "openlg")]
	if inn.hp > 0:
		go.append(act(t("bld.enter"), "inside"))
	if inn.hp < most:
		var cost: Dictionary = Town.rep_cost(Town.lodge_base(inn), inn.hp, most)
		if inn.hp <= 0:
			body.append(note(t("bld.lodge.wrecked")))
		body.append(C.mats(cost, t("mats.repair")))
		go.append(act(t("bld.repair"), "repair", not St.afford(cost) or St.busy))
	return sheet(t("bld.lodge", {lv = inn.lv}), t("bld.lodge.about", {cost = Lodge.INN.night}), body, go)


static func synth() -> Dictionary:
	return sheet(
		t("bld.synth"), t("bld.synth.about"), [note(t("bld.synth.reserve", {n = float(St.S.get("bench", []).size())}))],
		[act(t("bld.synth.open"), "opensy", not St.S.get("started") or St.busy)]
	)


## Whether the player has seen dungeon level l.
static func seen(l: float) -> bool:
	return St.S.get("seen", {}).get(J.num(l), false) as bool


static func depth(l: float) -> Dictionary:
	var out: Dictionary = D.DEPTHS[0]
	for d: Dictionary in D.DEPTHS:
		if l >= d.from:
			out = d
	return out


static func portal() -> Dictionary:
	var team: Array = St.S.champs
	var cap: float = Combat.party_cap()
	Ui.sel = clampf(Ui.sel, 1, maxf(1, cap))
	var l := Ui.sel
	var foes: String = depth(l).fam
	var hard := fmod(l, 5) == 0  # a bottleneck
	var known := seen(l)
	var raid: bool = l == D.RAID.level
	var about := ""
	if not St.S.get("started"):
		about = t("portal.noHero")
	elif team.is_empty():
		about = t("portal.empty")
	elif raid:
		about = C.tm("portal.raid", {level = l, n = float(D.RAID.camps.size())})
	elif not known:
		about = t("portal.unknown", {level = l})
	else:
		var many := 30 + 2 * (l - 1) + (10 if hard else 0)
		about = C.tm("portal.level", {level = l, n = J.rounded(many * D.RAID.share), foes = foes.to_lower()}) + (" " + t("portal.bottleneck") if hard else "")
	if team and team.size() < D.PARTY_MAX:
		about += " " + t("portal.short", {n = float(team.size()), max = D.PARTY_MAX})
	var gone := team.filter(func(c: Dictionary) -> bool: return Wild.is_out(c.name))
	var body := []
	if gone:
		body.append(note(t("trip.partyAway", {names = ", ".join(gone.map(func(c: Dictionary) -> String: return c.name))})))
	var after := []
	if team:
		body.append({k = "fewer", t = t("portal.levelN", {level = l}), less = C.tap("−", "act", {k = "lvm"}), more = C.tap("+", "act", {k = "lvp"})})
		if known:
			after.append_array(matchup(foes))
		var relic: Array = Combat.relic_of(l)
		var prize := "%s %s ×%d" % [relic[1], relic[2], 2 if fmod(l, 10) == 0 else 1] if known else t("portal.unknownRelic")
		after.append(note(t("portal.claimed") if St.S.get("firstDone", []).has(l) else t("portal.reward", {relic = prize})))
		if cap < St.S.unlocked:
			var low: Dictionary = team[0]
			for c: Dictionary in team:
				if CoreUnits.floor_of(c) < CoreUnits.floor_of(low):
					low = c
			var done: float = CoreUnits.floor_of(low)
			after.append(note(t("portal.cap", {level = cap, name = low.name, done = t("portal.cleared", {level = done}) if done else t("portal.none")})))
		if l == Tables.RAID.level:
			after.append(note(t("portal.tougher")))
		after.append(note(t("portal.growth")))
		after.append(note(t("portal.breaks", {left = "<b>%s</b>" % Defenses.left()})))
	var way := t("portal.busy" if St.busy else "portal.liberate" if raid else "portal.enterUnknown" if not known else "portal.breakthrough" if hard else "portal.enter")
	if l == 1:
		var now := Guild.under_way()
		after.append(C.box([C.words(t("portal.mist"))] + (now if now else [C.words(t("portal.mistPlan")), C.go([C.tap(t("guild.plan"), "act", {k = "openwild"})])])))
	if l == 1 and Roads.on_foot():
		body.append(note(t("field.road.gate")))
		return sheet(t("bld.portal"), about, body, [], after)
	return sheet(t("bld.portal"), about, body, [act(way, "enter", team.is_empty() or St.busy or not gone.is_empty())], after)


static func matchup(foes: String) -> Array:
	var f: Dictionary = Tables.of("monsters").FAMILY.get(foes, Tables.of("monsters").FAMILY.Goblins)
	var kinds: Dictionary = Tables.of("monsters").MONSTER
	var line := t("portal.matchup", {fam = f.n, weak = D.ELS[f.weak].e + " " + D.ELS[f.weak].n, resist = D.ELS[f.resist].e + " " + D.ELS[f.resist].n})
	var mages: Array = St.S.champs.filter(func(c: Dictionary) -> bool: return c.get("el", "") not in [null, ""])
	if mages:
		line += " " + t("portal.mages", {list = " ".join(mages.map(func(c: Dictionary) -> String: return D.ELS[c.el].e + ("✓" if f.weak == c.el else "✗" if f.resist == c.el else "")))})
	return [note(line), note(t("portal.meet", {list = ", ".join(f.roster.map(func(r: Array) -> String: return kinds[r[0]].e + " " + kinds[r[0]].n.to_lower()))}))]


static func plot(i: int) -> Dictionary:
	var p: Variant = St.S.plots[i]
	if p == null:
		if not Ui.bk:
			return {}
		var cost: Dictionary = Town.bcost(Ui.bk, 0)
		var lock: String = Town.bld_locked(Ui.bk)
		var need := [note("🔒 " + lock)] if lock else []
		return sheet(D.BLD[Ui.bk].n, D.BLD[Ui.bk].d + ".", need + [C.mats(cost, t("mats.need"))], [act(t("bld.build"), "build", not St.afford(cost) or St.busy or lock != "")])
	var job: bool = D.JOB.has(p.k)
	var body := []
	var go := []
	var most: float = Town.max_hp(p)
	body.append(health(p.hp, most))
	if job:
		go.append(act(t("bld.manage"), "openwk"))
	if p.hp < most:
		var fix: Dictionary = Town.rep_cost(Town.bcost(p.k, p.l - 1), p.hp, most)
		body.append(note(t("bld.wrecked" if p.hp <= 0 else "bld.repairFirst")))
		body.append(C.mats(fix, t("mats.repair")))
		go.append(act(t("bld.repair"), "repair", not St.afford(fix) or St.busy))
		return sheet(t("bld.plot", {name = D.BLD[p.k].n, lv = p.l}), D.BLD[p.k].d + ".", body, go)
	if p.k == "memorial":
		var sad := St.all_c().filter(func(c: Dictionary) -> bool: return c.get("grief") != null).size()
		var dead := J.last(St.S.get("fallen", []), 4)
		dead.reverse()
		body.append(note(t("bld.grieving", {n = float(sad)}) + ("<br>" + t("bld.remembered", {names = ", ".join(dead.map(func(x: Dictionary) -> String: return x.n))}) if dead else "")))
	if job:
		body.append(note(t("bld.workers", {n = float(p.get("w", []).size()), max = Town.slots(p)})))
	if p.l >= Town.top_level(p.k):
		body.append(note(t("bld.max")))
	else:
		var cost: Dictionary = Town.bcost(p.k, p.l)
		body.append(C.mats(cost, t("mats.up", {lv = p.l + 1})))
		go.append(act(t("bld.upgrade", {lv = p.l + 1}), "up", not St.afford(cost) or St.busy))
	if D.ROOMS.has(p.k):
		go.append(act(t("bld.enter"), "inside"))
	return sheet(t("bld.plot", {name = D.BLD[p.k].n, lv = p.l}), D.BLD[p.k].d + ".", body, go)


## A workshop that waits to be built: what to build, its price, and the way to a free lot.
static func waiting(k: String) -> Dictionary:
	var kind: String = Places.WAITS[k]
	var lot: int = St.S.plots.find(null)
	var body := [C.mats(Town.bcost(kind, 0), t("mats.need"))]
	if lot < 0:
		body.append(note(t("sbm.wait.nolot")))
	return sheet(t("sbm." + k), t("sbm.wait." + k, {name = D.BLD[kind].n}), body, [] if lot < 0 else [C.tap(t("sbm.wait.lot"), "pin", {k = str(lot)}).merged({kind = "go"})])
