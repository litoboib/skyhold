# A Guardian's paths by touch: the Skills panel (opened from their Skills page) offers the three paths from level 15,
# puts a skill in one of the places it may stand in, shows the passive and gives a mastery at level 40, with no word cut
# and no button covered at any step; in a battle each path's Guardian has six buttons (the attack with the path's own weapon
# skill, four chosen skills and the ultimate), each with its picture, 48 across or more, on the screen and clear of the
# others; a tap casts each; bells and wounds to come stand on the attack button, guards on the portrait.
#   -- size=640x360 [shots=<folder>] [whole=vanguard,revenant,gravewarden: only the whole fights, of these paths]
extends "audit.gd"

const GuardPath := preload("res://rules/core/guardpath.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Text := preload("res://rules/core/text.gd")
const Art := preload("res://ui/art.gd")


var fit: GDScript = load("/home/user/skyhold/tools/godot-check/ui/demo/fit.gd")


func play() -> void:
	if asked.has("whole"):
		await wholes()
		return
	await fresh()
	await panel()
	await fresh()
	await example()
	await fresh()
	await asleep()
	for id: String in OWN.call():
		await fresh()
		await in_battle(id)
	await fresh()
	await no_path()
	await wholes()


# (A Guardian's three. A Mage's are tried in the test room: testroom.gd.)
var OWN := func() -> Array: return GuardPath.paths().keys().filter(func(id: String) -> bool: return GuardPath.paths()[id].of == "guardian")


func wholes() -> void:
	for id: String in str(asked.get("whole", ",".join(OWN.call()))).split(","):
		await fresh()
		await whole(id)


# The tank alone in the goblin town, on that path at level 40 ("": on none).
func into(id: String, lv := 40.0) -> RefCounted:
	var c: Dictionary = S().champs.filter(func(o: Dictionary) -> bool: return o.role == "tank")[0]
	load("res://rules/core/inventory.gd").ensure_inv(c)
	c.lv = lv
	if id:
		c.path = {id = id, slots = GuardPath.path_start(id), mastery = GuardPath.paths()[id].masteries.keys()[0]}
	g.fights.Road.on = false
	g.fights.Raid.fight(1.0)
	await rest(0.6)
	var u: RefCounted = g.F.R.units.filter(func(o: RefCounted) -> bool: return o.beh == "tank")[0]
	g.fights.RaidOrders.raid_select(u)
	await rest(0.3)
	return u


# A goblin beside them that does not fall, and nobody else.
func beside(u: RefCounted) -> RefCounted:
	var R: RefCounted = g.F.R
	var foe: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.k == "goblin" and not o.dead)[0]
	for o: RefCounted in R.gobs + R.units:
		if o != foe and o != u:
			o.dead = true
			o.hp = 0.0
		o.cd = 99.0
	foe.x = u.x + 34
	foe.y = u.y + 6
	foe.max = 99999.0
	foe.hp = foe.max
	foe.aggro = true
	return foe


func shown() -> Array:
	return g.stage.page.wheel.skills.filter(func(c: Control) -> bool: return c.visible)


func in_battle(id: String) -> void:
	var u := await into(id)
	var P: Dictionary = GuardPath.paths()[id]
	var w: Control = g.stage.page.wheel
	var page := Rect2(Vector2.ZERO, g.stage.page.size)
	var want: Array = GuardPath.path_slots(u.c).slice(1) + [GuardPath.ultimate_of(u.c)]
	var got := shown().map(func(c: Control) -> String: return str(c.o.get("id", "")))
	ok("%s: four skills and the ultimate %s" % [P.n, got], got == want.map(func(k: String) -> String: return "p:" + k))
	ok("  the attack shows the path's weapon skill (%s)" % w.big.o.get("pic"), w.big.o.get("pic") == "skill:p:" + GuardPath.path_slots(u.c)[0])
	ok("  each has its picture", shown().all(func(c: Control) -> bool: return c.o.get("pic") == "skill:" + c.o.id and Art.get_pic(c.o.pic, 40) != null))
	var all: Array = [w.big] + shown()
	var least: float = shown().map(func(c: Control) -> float: return c.size.x).min()
	ok("  six buttons, none under 48 across (%.1f)" % least, all.size() == 6 and least >= 48)
	ok("  all on the screen", all.all(func(c: Control) -> bool: return page.encloses(c.get_global_rect())))
	var gap := 999.0
	for a: Control in all:
		for b: Control in all:
			if a != b:
				gap = minf(gap, a.get_global_rect().get_center().distance_to(b.get_global_rect().get_center()) - (a.size.x + b.size.x) / 2)
	ok("  none touches another (the nearest two %.1f apart)" % gap, gap >= 1)
	var stick: Control = g.stage.page.hands.stick
	var others: Array = [g.stage.page.faces] + g.stage.page.units.filter(func(c: Control) -> bool: return c.is_visible_in_tree())
	var rects: Array = others.map(func(o: Control) -> Rect2: return o.get_global_rect()) + [Rect2(stick.global_position + stick.home_rect().position, stick.home_rect().size)]
	var over := []
	for c: Control in all:
		for r: Rect2 in rects:
			if r.grow(-2).intersects(c.get_global_rect().grow(-2)):
				over.append("%s %s over %s" % [c.o.get("name"), c.get_global_rect(), r])
	ok("  nor the stick or a portrait %s" % [over], over.is_empty())
	await shot("path " + id)
	# A tap on each casts it.
	var foe := beside(u)
	# (Awake as the rules count it.)
	g.F.R.noisy = true
	await game(0.5)
	ok("  a goblin stands beside them, awake", g.fights.RaidFight.raid_aggro().has(foe) and g.fights.Delve.delve_shown(foe))
	var signs := {}
	for c: Control in shown():
		u.mp = u.mmax
		u.hp = u.max * 0.5
		u.cast = null
		await game(0.2)
		# (A battle opens with two to four seconds before the first skill, by the dice (raid.gd: u.scd): the tap waits
		# until the rules say that this one is ready.)
		var key: String = c.o.id
		var ready := func() -> bool:
			return g.fights.RaidOrders.raid_abilities(u).all(func(a: Dictionary) -> bool: return a.id != key or a.wait.call() <= 0)
		ok("  %s comes ready" % c.o.name, await walk_until(ready, 30))
		await game(0.1)
		var before: float = g.F.R.casts.get("path:" + c.o.id.substr(2), 0.0)
		touch(c.get_global_rect().get_center(), true)
		await process_frame
		touch(c.get_global_rect().get_center(), false)
		await game(0.2)
		var now_: float = g.F.R.casts.get("path:" + c.o.id.substr(2), 0.0)
		ok("  a tap casts %s (%d times; %s; waits %.0f%%)" % [c.o.name, now_ - before, g.F.R.msg, c.o.get("wait", 0.0) * 100], now_ == before + 1 and c.o.get("wait", 0.0) > 0)
		for o: Dictionary in g.stage.page.state.units[0].get("good", []):
			signs[o.pic] = true
		await game(1.5)
	await shot("path " + id + " cast")
	ok("  a guard that holds stands on the portrait %s" % [signs.keys()], signs.keys().any(func(p: String) -> bool: return p.begins_with("skill:p:" + id)))
	# What the attack button tells.
	u.debt.clear()
	u.bells = 2
	await game(0.2)
	ok("  two bells stand on the attack button (%s)" % w.tally.text, w.tally.visible and w.tally.text == "●●" and w.tally.tooltip_text == Text.t("raid.bells", {n = 2}))
	ok("  under its picture, inside the button", w.big.get_global_rect().encloses(w.tally.get_global_rect()))
	await shot("path " + id + " bells")
	g.stage.set_text_size(1.3)
	await game(0.3)
	w = g.stage.page.wheel
	var large: Array = [w.big] + shown()
	ok("  at the largest text too: six on the screen, the bells inside the button (%s)" % w.tally.text,
		large.size() == 6 and large.all(func(c: Control) -> bool: return page.encloses(c.get_global_rect())) and w.tally.visible and w.big.get_global_rect().encloses(w.tally.get_global_rect()))
	g.stage.set_text_size(1.0)
	await game(0.3)
	w = g.stage.page.wheel
	u.bells = 0
	u.debt.append({amt = 37.4, left = 5.0, from = null})
	await game(0.2)
	ok("  wounds to come stand there (%s)" % w.tally.text, w.tally.visible and w.tally.text == "−38")
	var bad: Array = g.stage.page.state.units[0].get("bad", []).map(func(o: Dictionary) -> String: return o.pic)
	ok("  and among what hurts, on the portrait %s" % [bad], bad.has("skill:p:" + GuardPath.path_slots(u.c)[0]))
	u.debt.clear()
	await game(0.2)
	ok("  with neither, nothing stands there", not w.tally.visible)


# The later skills of a path in the bar (each in the first place it may stand in that no other of them has taken), and
# the second mastery: what a Guardian who changed everything goes out with.
func later(c: Dictionary, id: String) -> Array:
	c.lv = 40.0
	c.path = {id = id, slots = GuardPath.path_start(id)}
	var first: Array = GuardPath.path_start(id)
	var taken := {}
	var placed := []
	for k: String in GuardPath.path_skills(id):
		if first.has(k) or GuardPath.skills()[k].bank == "ultimate":
			continue
		for n: float in GuardPath.places_of(k):
			if taken.has(n):
				continue
			var r: Dictionary = GuardPath.place_skill(c, k, int(n))
			if r.error == "":
				c.path = r.pick
				taken[n] = true
				placed.append(k)
				break
	c.path.mastery = GuardPath.paths()[id].masteries.keys()[1]
	return placed


# The whole goblin town with the party, played by touch, the Guardian on that path with its later skills: it ends, every
# button of theirs was used, and at every look the six have a name and a picture.
func whole(id: String) -> void:
	var c := tank()
	load("res://rules/core/inventory.gd").ensure_inv(c)
	var placed := later(c, id)
	var judged: Dictionary = GuardPath.judge_path(c, c.path)
	ok("%s, the later skills: %s stand in the bar, which the rules allow (%s)" % [GuardPath.paths()[id].n, placed, judged.error], placed.size() >= 2 and judged.error == "")
	g.fights.Road.on = false
	g.fights.Raid.fight(1.0)
	await rest(0.6)
	var R: RefCounted = g.F.R
	var u: RefCounted = R.units.filter(func(o: RefCounted) -> bool: return o.beh == "tank")[0]
	g.fights.RaidOrders.raid_select(u)
	await rest(0.3)
	var w: Control = g.stage.page.wheel
	var got := shown().map(func(x: Control) -> String: return str(x.o.get("id", "")))
	var want: Array = GuardPath.path_slots(u.c).slice(1) + [GuardPath.ultimate_of(u.c)]
	ok("  their buttons %s, the attack %s" % [got, w.big.o.get("pic")], got == want.map(func(k: String) -> String: return "p:" + k) and w.big.o.get("pic") == "skill:p:" + GuardPath.path_slots(u.c)[0])
	ok("  each with a name and a picture", shown().all(func(x: Control) -> bool: return str(x.o.get("name", "")) != "" and Art.get_pic(x.o.pic, 40) != null) and Art.get_pic(w.big.o.pic, 40) != null)
	await shot("whole " + id)
	_seen = {}
	_watch = u
	await fight("the town, " + id)
	_watch = null
	var cast: Array = want.filter(func(k: String) -> bool: return R.casts.get("path:" + k, 0) > 0)
	print("      cast: ", want.map(func(k: String) -> String: return "%s %d" % [k, R.casts.get("path:" + k, 0)]), "; on the portrait: ", _seen.keys())
	ok("  every skill of the bar was cast in it (%d of %d)" % [cast.size(), want.size()], cast.size() == want.size() or u.dead)
	ok("  the attack button told something, or the portrait did", not _seen.is_empty())


var _watch: RefCounted
var _seen := {}


func game(s: float) -> void:
	await super(s)
	_process_watch()


# What the attack button and the portrait tell of the Guardian, gathered over a battle.
func _process_watch() -> void:
	if _watch == null or g.stage.shown[0] != "battle" or not g.stage.page.get("wheel"):
		return
	var w: Control = g.stage.page.wheel
	if w.tally.visible and w.tally.text:
		_seen["tally " + ("wounds" if w.tally.text.begins_with("−") else "bells")] = true
	for o: Dictionary in g.stage.page.state.get("units", []):
		for k: String in ["good", "bad"]:
			for b: Dictionary in o.get(k, []):
				if str(b.get("pic", "")).begins_with("skill:p:"):
					_seen[b.pic.substr(8)] = true


# Without a path: the skills they had, a fifth circle for the fifth of them (as in today's game), no tally.
func no_path() -> void:
	var u := await into("", 14.0)
	var w: Control = g.stage.page.wheel
	var ids := shown().map(func(c: Control) -> String: return str(c.o.get("id", "-")))
	ok("no path: today's skills %s, no tally, the painted attack (%s)" % [ids, w.big.o.get("pic")],
		ids == ["t:taunt", "c:sweep", "k:bash", "r:wind", "w:wall"] and not w.tally.visible and w.big.o.get("pic") == "skill:hit:tank")
	await fresh()
	S().champs.filter(func(o: Dictionary) -> bool: return o.role == "tank")[0].tskills = []
	u = await into("", 14.0)
	w = g.stage.page.wheel
	ids = shown().map(func(c: Control) -> String: return str(c.o.get("id", "-")))
	ok("  with four skills, four circles %s: the fifth is not there" % [ids], ids.size() == 4 and not w.skills[4].visible)
	ok("  none under 48 across", shown().all(func(c: Control) -> bool: return c.size.x >= 48))
	await shot("no path")
	u.hp = u.max


# ---------- the Skills panel ----------
func tank() -> Dictionary:
	return S().champs.filter(func(o: Dictionary) -> bool: return o.role == "tank")[0]


func open_panel(c: Dictionary, lv: float, path := "") -> void:
	c.lv = lv
	if path:
		c.path = {id = path, slots = GuardPath.path_start(path)}
	g.Ui.tab = "units"
	g.Ui.ugrid = false
	g.Ui.usel = S().champs.find(c)
	g.Ui.utab = "skills"
	g.draw()
	await rest(0.4)
	await press(Text.t("paths.open" if c.get("path") else "paths.openPick" if lv >= 15 else "paths.openLook"))


func skill_n(id: String) -> String:
	return GuardPath.skills()[id].n


# The owner's first example (tests/paths.test.js): Shield Rush for Crushing Bash, Reprisal, and all of it there when the
# game opens again.
func example() -> void:
	var c := tank()
	var name: String = c.name
	await open_panel(c, 40.0)
	await press(Text.t("paths.take", {path = GuardPath.paths().vanguard.n}))
	await press(skill_n("vanguard_shield_rush"))
	ok("the owner's example: what Shield Rush does is told (%s)" % over().state.skill.text.left(40), "110% damage" in over().state.skill.text and c.path.slots == GuardPath.path_start("vanguard"))
	await press(Text.t("paths.equip"))
	await press_at(place(3).get_global_rect().get_center())
	ok("  Shield Rush stands where Crushing Bash stood", c.path.slots[2] == "vanguard_shield_rush" and not c.path.slots.has("vanguard_crushing_bash"))
	await press(Text.t("paths.tab.passives"))
	await press(GuardPath.paths().vanguard.masteries.vanguard_reprisal.n)
	ok("  Reprisal changes the attack: the first place is marked", over().state.places[0].glow and over().state.places[0].tag == Text.t("paths.mastered"))
	await press(Text.t("paths.done"))
	g.tick()
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	c = S().champs.filter(func(o: Dictionary) -> bool: return o.name == name)[0]
	ok("  the game closed and opened again: the path, the bar and the mastery are there %s" % [c.get("path")],
		c.get("path", {}).get("id") == "vanguard" and c.path.slots[2] == "vanguard_shield_rush" and c.path.get("mastery") == "vanguard_reprisal")
	ok("  nobody else has a path", S().champs.all(func(o: Dictionary) -> bool: return o == c or not o.has("path")))
	g.fights.Road.on = false
	g.fights.Raid.fight(1.0)
	await rest(0.6)
	var u: RefCounted = g.F.R.units.filter(func(o: RefCounted) -> bool: return o.beh == "tank")[0]
	var names: Array = g.fights.RaidOrders.raid_abilities(u).map(func(a: Dictionary) -> String: return a.n)
	ok("  in battle: %s" % [names], names == ["vanguard_commanding_roar", "vanguard_shield_rush", "vanguard_whirlwind_slash", "vanguard_iron_fortress", "vanguard_unbreakable"].map(skill_n))


# A mastery whose skill leaves the bar says it is asleep, and brings the skill back; nothing is changed away from home.
func asleep() -> void:
	var c := tank()
	await open_panel(c, 40.0, "vanguard")
	await press(Text.t("paths.tab.passives"))
	await press(GuardPath.paths().vanguard.masteries.vanguard_bulwark.n)
	await press(Text.t("paths.tab.skills"))
	await press(skill_n("vanguard_shield_rush"))
	await press(Text.t("paths.equip"))
	await press(Text.t("paths.cancel"))
	ok("a mastery asleep: Cancel leaves the bar as it was", c.path.slots == GuardPath.path_start("vanguard") and not over().state.places.any(func(p: Dictionary) -> bool: return p.here))
	await press(Text.t("paths.equip"))
	await press_at(place(5).get_global_rect().get_center())
	await press(Text.t("paths.tab.passives"))
	ok("  its skill left the bar: both warnings (%s)" % note(), Text.t("paths.warn.inactive_mastery") in note() and Text.t("paths.warn.no_guard") in note() and GuardPath.mastery_of(c) == null)
	await fits("mastery asleep")
	await press(Text.t("paths.restore", {skill = skill_n("vanguard_iron_fortress")}))
	await press_at(place(4).get_global_rect().get_center())
	ok("  'Put it back' and a place: the mastery works again", GuardPath.mastery_of(c) != null and GuardPath.mastery_of(c).id == "vanguard_bulwark")
	# Two of the bar change places.
	await press_at(place(4).get_global_rect().get_center())
	await press(Text.t("paths.move"))
	await press_at(place(3).get_global_rect().get_center())
	ok("  two of the bar change places %s" % [c.path.slots.slice(2)], c.path.slots.slice(2) == ["vanguard_iron_fortress", "vanguard_crushing_bash", "vanguard_shield_rush"])
	await press(Text.t("paths.done"))
	# Out on a trip: looked at, not changed.
	var was: Dictionary = c.path.duplicate(true)
	S().trip = {team = [c.name]}
	await open_panel(c, 40.0)
	var st: Dictionary = over().state
	ok("  out on a trip it says so (%s), and the button to move a skill is off" % note(), note() == Text.t("paths.away") and st.skill.button != null and st.skill.button.off)
	await press(Text.t("paths.tab.paths"))
	ok("  nor can another path be taken, nor a mastery", over().state.ways.all(func(w: Dictionary) -> bool: return w.take == null or w.take.off))
	await press(Text.t("paths.tab.passives"))
	ok("  nor a mastery; the path is as it was", over().state.mastery.cards.all(func(m: Dictionary) -> bool: return m.off) and c.path == was)
	await press(Text.t("paths.done"))
	S().erase("trip")


# The panel as it stands: no word cut, no button small or covered.
func fits(called: String) -> void:
	await rest(0.2)
	var wrong: Array = await fit.look(g.stage, g.stage)
	ok("  %s: no word cut, no button small or covered %s" % [called, wrong.slice(0, 4)], wrong.is_empty())
	await shot("panel " + called)


func over() -> Control:
	return g.stage.over if g.stage.shown_over[0] == "paths" else null


func says() -> String:
	return over().get_node("Note").text if over() and over().has_node("Note") else words_of(over()) if over() else "shut"


func note() -> String:
	var l: Node = over().find_child("Note", true, false) if over() else null
	return l.text if l else ""


func place(n: int) -> BaseButton:
	return over().find_child("Place%d" % n, true, false)


func panel() -> void:
	var c := tank()
	c.lv = 14.0
	g.Ui.tab = "units"
	g.Ui.ugrid = false
	g.Ui.usel = S().champs.find(c)
	g.Ui.utab = "skills"
	g.draw()
	await rest(0.4)
	ok("the Guardian's Skills page offers a look at the paths before level 15", find(Text.t("paths.openLook")) != null)
	await press(Text.t("paths.openLook"))
	ok("  the panel opens on the three paths %s" % [g.stage.shown_over], over() != null and over().state.view == "paths" and over().state.ways.size() == 3)
	ok("  none can be taken yet, and it says from when (%s)" % note(), over().state.ways.all(func(w: Dictionary) -> bool: return w.take.off) and note() == Text.t("paths.closed", {lv = 15.0, now = 14.0, who = GuardPath.classes().guardian.n}))
	await fits("closed")
	await press(Text.t("paths.done"))
	ok("  Done shuts it", over() == null and g.stage.shown[0] == "champion")
	c.lv = 15.0
	g.draw()
	await rest(0.3)
	await press(Text.t("paths.openPick"))
	await fits("three paths")
	await press(Text.t("paths.take", {path = GuardPath.paths().revenant.n}))
	ok("  at 15 a path is taken (%s): its first skills stand in the bar %s" % [note(), c.get("path")], c.get("path", {}).get("id") == "revenant" and c.path.slots == GuardPath.path_start("revenant") and over().state.view == "skills")
	ok("  six places at the foot, the sixth Second Wind until the ultimate", over().state.places.size() == 6 and over().state.places[5].id == "wind" and place(6) != null)
	await fits("skills at 15")
	# A skill of a higher level says when it opens.
	var grid: Array = over().state.grid
	var later: Dictionary = grid.filter(func(s: Dictionary) -> bool: return s.shut)[0]
	await press(later.name)
	ok("  one of a higher level says when it opens (%s)" % over().state.skill.how, over().state.skill.how == Text.t("paths.opens", {lv = GuardPath.skills()[later.id].lv}) and over().state.skill.button == null)
	# At 40 everything is open: a skill is put in another place.
	c.lv = 40.0
	g.draw()
	await rest(0.3)
	var free: Dictionary = over().state.grid.filter(func(s: Dictionary) -> bool: return not s.n and GuardPath.places_of(s.id).size() > 1)[0]
	await press(free.name)
	await press(Text.t("paths.equip"))
	var lit: Array = over().state.places.filter(func(p: Dictionary) -> bool: return p.here).map(func(p: Dictionary) -> int: return p.n)
	ok("  Equip lights the places it may stand in %s, the others cannot be tapped" % [lit], lit == [3, 4, 5] and place(1).disabled and not place(4).disabled and note() == "" and over().state.skill.how == Text.t("paths.tapPlace"))
	await fits("placing")
	await press_at(place(4).get_global_rect().get_center())
	ok("  a tap puts it there (%s)" % note(), c.path.slots[3] == free.id and note() == Text.t("paths.put", {skill = free.name, n = 4}))
	ok("  the ultimate stands in the sixth place", over().state.places[5].id == GuardPath.ultimate_of(c))
	await fits("skills at 40")
	# The passive and the masteries.
	await press(Text.t("paths.tab.passives"))
	var m: Dictionary = over().state.mastery.cards[0]
	ok("  the passive at rank 2, two masteries to choose from", over().state.view == "passives" and over().state.mastery.cards.size() == 2 and over().state.passive.facts[0] == Text.t("paths.rank", {n = 2}))
	await fits("passives")
	await press(m.n)
	ok("  a tap takes one (%s)" % note(), c.path.get("mastery") == m.id and note() == Text.t("paths.took", {what = m.n}))
	await fits("mastery chosen")
	# Another path: its first skills, no mastery.
	await press(Text.t("paths.tab.paths"))
	await press(Text.t("paths.take", {path = GuardPath.paths().gravewarden.n}))
	ok("  another path starts with its first skills and no mastery", c.path.id == "gravewarden" and not c.path.has("mastery") and c.path.slots == GuardPath.path_start("gravewarden"))
	g.stage.set_text_size(1.3)
	await rest(0.4)
	await fits("skills, largest text")
	await press(Text.t("paths.tab.passives"))
	await fits("passives, largest text")
	await press(Text.t("paths.tab.paths"))
	await fits("paths, largest text")
	g.stage.set_text_size(1.0)
	await rest(0.3)
	g.Taps.go(g, "phone_back", {over = "paths", page = "champion"})
	await rest(0.3)
	ok("  the phone's back button shuts it", over() == null)
	var rows: String = words_of(g.stage.page)
	ok("  their Skills page lists the six, the passive, and has the button", GuardPath.path_start("gravewarden").slice(1).all(func(k: String) -> bool: return GuardPath.skills()[k].n in rows) and GuardPath.paths().gravewarden.passive.n in rows and find(Text.t("paths.open")) != null)
	await shot("skills page")
