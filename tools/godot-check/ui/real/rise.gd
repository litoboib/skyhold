# Greywatch Rise of a trial build (ui/start/rise.gd), an area on trial, by a finger: asked for in the settings, walked by
# the party in a copy of the town; its name, its own map and ways; the dig end and its find; home from its way out, where
# nothing leads on; a party that falls there; and afterwards the town is exactly as it was, in the save too.
#   -- size=844x390 [only=walk,fall,leave]
extends "audit.gd"

const Road := preload("res://rules/battle/road.gd")
const Roads := preload("res://ui/real/roads.gd")
var AREA := "greywatch"
var CALLED := "Greywatch Rise"
var GOBS := 34  # how many goblins stand there, in how many bands
var CAMPS := 10

var rise: CanvasLayer
var town := {}
var was := ""
var kept: Variant


func play() -> void:
	for k: String in str(asked.get("only", "walk,fall,leave")).split(","):
		await fresh()
		await enter(k)
		await call(k)
		rise.queue_free()
		Prefs.trial_rise = []
		Prefs.trial_heath = []


static func _less(s: Dictionary) -> String:
	var o := s.duplicate()
	o.erase("wt")
	return var_to_str(o)


func page_says() -> String:
	return words_of(g.stage.over if g.stage.over else g.stage.page)


func on_screen(c: Control) -> bool:
	return Rect2(Vector2.ZERO, Vector2(root.size) / root.content_scale_factor).grow(0.5).encloses(c.get_global_rect())


## Nobody of the party can fall, what they strike does, and they go at whoever is after them.
func strong() -> void:
	for u: RefCounted in g.F.R.units:
		u.hp = u.max
		u.atk = 400.0
		u.stance = "engage"


## Walks by the area's map until so() is true.
func walks(tap: String, so: Callable, most := 300) -> bool:
	for i in most:
		if so.call():
			return true
		if g.stage.shown_over[0] == "road":
			await press_at(find("✕").get_global_rect().get_center())
		strong()
		if Road.road_calm() and not g.F.R.dest:
			await press(T.t("field.road.map"))
			await press(tap)
		await game(1.0)
	return so.call()


## Its button in the settings, brought into view.
func entry() -> Control:
	g.over = "settings"
	g._show_over()
	await rest(0.3)
	var go: Array = g.stage.over.find_children("*", "BaseButton", true, false).filter(func(b: BaseButton) -> bool: return b.text.begins_with(CALLED))
	if go.size() != 1:
		return null
	for s: ScrollContainer in g.stage.over.find_children("*", "ScrollContainer", true, false):
		s.ensure_control_visible(go[0])
	await rest(0.2)
	return go[0]


# From the settings, into the copy.
func enter(k: String) -> void:
	rise = load("res://ui/start/rise.gd").new(g, AREA, CALLED)
	root.add_child(rise)
	if AREA == "greywatch":
		Prefs.trial_rise = [CALLED + ": walk a new area on trial with your party (nothing is kept or lost)", rise.enter]
	else:
		Prefs.trial_heath = [CALLED + ": walk a second area on trial (nothing is kept or lost)", rise.enter]
	g.St.save()
	town = S()
	was = _less(town)
	var go := await entry()
	ok("%s: the settings have its button" % k, go != null)
	ok("and it is on the screen", go != null and on_screen(go))
	if k == "walk":
		await shot("settings")
	await press_at(go.get_global_rect().get_center())
	await rest(0.8)
	await game(0.1)
	kept = Device.read(g.St.TOWN)
	var R: RefCounted = g.F.R
	ok("the walk begins, and the settings are gone", R != null and Road.trial() == AREA and g.fights.view != null and g.stage.over == null)
	ok("in a copy of the town", not is_same(S(), town))


# The town again, as it was.
func as_it_was(how: String) -> void:
	ok("%s: back in the town" % how, g.F.R == null and not g.St.busy and g.fights.view == null and g.stage.shown[0] in ["street", "town"])
	ok("it is the real town, exactly as it was but for the clock", is_same(S(), town) and _less(S()) == was)
	var road: Variant = S().get("road")
	ok("and nothing of the walk is in it", (road == null or (not road.get("run") and not road.get("found"))) and (S().get("fallen", []) as Array).size() == (town.get("fallen", []) as Array).size())
	ok("the town can be saved again", g.St.save() != false and Device.read(g.St.TOWN) != null)
	ok("everybody is there", S().champs.size() == town.champs.size() and S().champs.all(func(c: Dictionary) -> bool: return not c.get("recoveringUntil")))


# Its name, map and ways; the dig end; home from the way out.
func walk() -> void:
	var R: RefCounted = g.F.R
	ok("the party walks it: %d champions, %d goblins in %d bands" % [R.units.size(), R.gobs.size(), R.map.camps.size()], R.units.size() == S().champs.size() and R.gobs.size() == GOBS and R.map.camps.size() == CAMPS)
	ok("the top of the screen says where they are", T.t("field.road.greywatch") in words_of(g.stage.page))
	ok("its way out of the trial is on the screen", rise._leave.is_visible_in_tree() and on_screen(rise._leave))
	ok("at the way in the way home is there, and no way on", Roads.ways().any(func(w: Dictionary) -> bool: return w.k == "home") and not Roads.ways().any(func(w: Dictionary) -> bool: return w.k == "next"))
	await shot("the way in")
	await press(T.t("field.road.map"))
	await rest(0.4)
	var says := page_says()
	ok("its map has its own name and ways", g.stage.shown_over[0] == "road" and T.t("field.road.greywatch") in says and T.t("field.road.ruts") in says and T.t("field.road.side.dig") in says and T.t("field.road.sideHint.dig") in says)
	ok("and nothing of the goblin road", not T.t("field.road.fields") in says and not T.t("field.road.woods") in says and not T.t("field.road.east") in says and g.stage.over.find_child("Stop0", true, false) == null)
	var off: Array = g.stage.over.find_children("*", "BaseButton", true, false).filter(func(b: BaseButton) -> bool: return b.is_visible_in_tree() and not on_screen(b))
	ok("every button of it is on the screen %s" % [off.map(func(b: BaseButton) -> String: return b.text)], off.is_empty())
	ok("the trial's own way out stands aside meanwhile", not rise._leave.is_visible_in_tree())
	await shot("its map")
	await press_at(find("✕").get_global_rect().get_center())
	await rest(0.3)
	# By the dig end: Deepnose's band, the goblin asleep in the cut, the pouch they guarded.
	var m: Dictionary = R.map
	var end: Dictionary = m.sideRoad[-1]
	var deepnose: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.named == "deepnose")[0]
	var seen := {}
	var pouch: Dictionary = m.chests.filter(func(c: Dictionary) -> bool: return c.find == "stolenPouch")[0]
	var rich: float = S().manaCrystals + S().get("portal", {}).get("held", 0.0)
	ok("told to, they walk to the end of the dig end", await walks(T.t("field.road.side.dig"), func() -> bool:
		if R.msg:
			seen[R.msg] = true
		return g.F.rdist(R.lead, end) < 90))
	ok("and fought on the way: Deepnose fell (%d felled)" % R.killed, deepnose.dead and R.killed >= 3)
	await shot("the dig end")
	# (The pouch lies at the very end of it: once its band has fallen, whoever walks there takes it.)
	ok("its band has fallen", await walks(T.t("field.road.side.dig"), func() -> bool: return m.camps[pouch.guard].freed, 60))
	if not pouch.open:
		R.lead.x = pouch.x
		R.lead.y = pouch.y + 50
		await game(0.6)
		g._asked("near", {})
	ok("the pouch is taken (in the copy): %s" % [seen.keys().filter(func(w: String) -> bool: return "◆" in w)], await walk_until(func() -> bool: return pouch.open, 30) and S().manaCrystals + S().get("portal", {}).get("held", 0.0) > rich and S().road.found.has("greywatch:stolenPouch") and not S().road.found.has("stolenPouch"))
	# On to the way out.
	ok("from there they reach the way out", await walks(T.t("field.road.side.dig"), func() -> bool: return Road.road_near(m.exit) and Road.road_calm(), 400))
	ok("at the way out: home, and no way on", Roads.ways().any(func(w: Dictionary) -> bool: return w.k == "home") and not Roads.ways().any(func(w: Dictionary) -> bool: return w.k == "next") and not Road.road_travel(false))
	ok("no circle was opened, and the road is as unknown as before", S().road.circles.is_empty() and S().road.get("reached") == null)
	await shot("the way out")
	# (The walk's buttons are drawn anew with the next picture.)
	if g.stage.shown_over[0] == "road":
		await press_at(find("✕").get_global_rect().get_center())
	await game(0.3)
	await rest(0.4)
	await press(T.t("field.road.home"))
	await rest(0.8)
	await as_it_was("home from the way out")


# Everybody falls there: the page says so, and nobody is lost for it.
func fall() -> void:
	var names: Array = g.F.R.units.map(func(u: RefCounted) -> String: return u.name)
	for u: RefCounted in g.F.R.units:
		u.hp = 0.0
		u.dead = true
	await rest(1.2)
	ok("the page says that they fell", g.F.R != null and g.F.R.over and g.stage.shown_over[0] == "told" and T.t("field.road.loss") in page_says())
	ok("the trial's own way out is put away meanwhile", not rise._leave.is_visible_in_tree())
	await shot("fell")
	await press(T.t("raid.end.return"))
	await rest(0.8)
	await as_it_was("after a fall")
	ok("and they are alive", names.all(func(n: String) -> bool: return g.St.champion(n) != null))
	# (A death there must leave no note beside the real save: the next opening would bury whoever it names.)
	var notes: Array = load("res://rules/town/deathnote.gd").read_notes()
	ok("no death note was written beside the save: %s" % [notes.map(func(d: Dictionary) -> String: return d.n)], notes.is_empty())


# Its own way out, in the middle of a fight; and put away meanwhile, nothing is written.
func leave() -> void:
	var R: RefCounted = g.F.R
	var band: Array = R.gobs.filter(func(o: RefCounted) -> bool: return o.camp == 0)
	R.lead.x = band[0].x + 40
	R.lead.y = band[0].y + 60
	await game(2.0)
	ok("a fight is on", R.gobs.any(func(o: RefCounted) -> bool: return o.aggro and not o.dead))
	g.put_away()
	ok("put away meanwhile, nothing is written", Device.read(g.St.TOWN) == kept)
	await press_at(rise._leave.get_global_rect().get_center())
	await rest(0.8)
	await as_it_was("by its own way out")
	# And a second time in: it begins anew.
	await press_at((await entry()).get_global_rect().get_center())
	await rest(0.8)
	await game(0.1)
	ok("a second walk begins anew", Road.trial() == AREA and g.F.R != R and g.F.R.killed == 0 and g.F.R.gobs.size() == GOBS)
	await press_at(rise._leave.get_global_rect().get_center())
	await rest(0.8)
	await as_it_was("again")
