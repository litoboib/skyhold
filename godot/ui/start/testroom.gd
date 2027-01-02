# A trial build's test room (start.gd), asked for in the settings: the party's tank alone in an empty room with a grid on its
# floor and a training dummy that never falls and never hits back. Mana never runs out there, and the
# tank stands a little hurt, so that Second Wind can be used; skills take as long as ever to be
# ready again. All of it happens in a copy of the town that is thrown away: nothing is saved, won, used up or lost, and no time
# goes by outside. A Guardian's three paths can be tried there too: "Paths and skills" opens their Skills panel with every
# level reached (in the copy alone), so that any path, skill and mastery can be chosen and used on the dummy at once.
# "Try a path" (the owner, 1 January 2027: "If I wanted to test trial a path like death knight, are you able to let me
# with a test dummy?") does it in one tap: the Guardian of the copy (a stand-in, if the town has none) takes the path at
# level 15, 20, 30 or 40 with whatever that level opens, a mastery too at 40; a few goblins that hit back can be called
# in, and "Ready again" ends every wait and mends the Guardian. Whoever falls there stands up again at once.
# For trying things only: no player's game has it.
extends CanvasLayer

const St := preload("res://rules/town/state.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Units := preload("res://rules/core/units.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Delve := preload("res://rules/battle/delve.gd")
const F := preload("res://rules/battle/fight.gd")
const Raid := preload("res://rules/battle/raid.gd")
const Road := preload("res://rules/battle/road.gd")
const Tactics := preload("res://rules/battle/tactics.gd")
const Trip := preload("res://rules/battle/trip.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const PathView := preload("res://ui/real/pathview.gd")
const Inv := preload("res://rules/core/inventory.gd")
const Link := preload("res://rules/battle/townlink.gd")

const CELL := 30.0  # a square of the floor
const WIDE := 24  # squares, with the walls
const DEEP := 24
const HEALTH := 1.0e9
const LINE := 0.035
const SIZE := 0.75  # the dummy, beside a champion
const HURT := 0.6  # how much health the tank has there: whoever is unhurt cannot use Second Wind
const LEVELS := [15.0, 20.0, 30.0, 40.0]  # a path, its second rank, its ultimate, its mastery (PATH_LV in js/pathtables.js)
const FOES := ["goblin", "goblin_archer", "kobold"]  # who is called in to hit back
const WAITS := ["scd", "hgcd", "bagCd", "wcd", "ccd", "bcd", "kcd", "rcd"]

var called := "The test room"
var play: Node  # the game (ui/real/game.gd)
var room: F.Battle = null
var dummy: F.Body
var _town := {}  # the real town, meanwhile
var _leave := Button.new()
var _paths := Button.new()
var _try := Button.new()
var _bar := HBoxContainer.new()
var _panel := PanelContainer.new()  # "Try a path"
var _title := Label.new()
var _taps := []  # [button, what it does]: the chooser's
var _marks := []  # [button, whether it is the one chosen]
var _path := ""  # the path on trial, and at which level
var _level := 0.0
var _fresh := {}  # whoever is in there, as they came in
var _came := {}  # each one who has been in there, as they came in, by name
var _worn := {}  # and as the room last began with them
var _fell := 0.0  # seconds since they fell in there
var _tapped := 0  # when a button of the room was last tapped (ms)
var _stands: Node3D
var _who := {}  # the tank in there (of the copy)
var _choosing := false
var _notes := []  # what writes a death down beside the real save, put aside meanwhile


func _init(game: Node) -> void:
	play = game
	layer = 110
	_leave.text = "Leave the test room"
	_paths.text = "Paths and skills"
	_try.text = "Try a path"
	for b: Button in [_try, _paths, _leave]:
		b.custom_minimum_size = Vector2(104 if b == _try else 150, 44)
		_bar.add_child(b)
	_chooser()
	_bar.add_theme_constant_override("separation", 8)
	_bar.visible = false
	add_child(_bar)


func _ready() -> void:
	_bar.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 8)
	_panel.set_anchors_and_offsets_preset(Control.PRESET_CENTER, Control.PRESET_MODE_MINSIZE)


# The chooser: a path, a level, goblins, and everything ready again.
func _chooser() -> void:
	var rows := VBoxContainer.new()
	rows.add_theme_constant_override("separation", 5)
	_title.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	rows.add_child(_title)
	# (A row of paths for each class that has them: the Guardian's, the Mage's.)
	var ways := []
	for k: String in GuardPath.classes():
		var paths := []
		for id: String in GuardPath.paths():
			if GuardPath.paths()[id].of == k:
				paths.append([GuardPath.paths()[id].n, try_path.bind(id), func() -> bool: return _path == id])
		ways.append(paths)
	var levels := LEVELS.map(func(l: float) -> Array: return ["Level %d" % l, try_level.bind(l), func() -> bool: return _level == l])
	var more := [["Add 3 goblins", add_foes, null], ["Send them away", no_foes, null], ["Ready again", ready_again, null]]
	for row: Array in ways + [levels, more, [["Close", func() -> void: _panel.visible = false, null]]]:
		var line := HBoxContainer.new()
		line.alignment = BoxContainer.ALIGNMENT_CENTER
		line.add_theme_constant_override("separation", 6)
		for b: Array in row:
			var button := Button.new()
			button.text = b[0]
			button.custom_minimum_size = Vector2(118, 36)
			line.add_child(button)
			_taps.append([button, b[1]])
			if b[2]:
				_marks.append([button, b[2]])
		rows.add_child(line)
	var edge := MarginContainer.new()
	for side: String in ["left", "right", "top", "bottom"]:
		edge.add_theme_constant_override("margin_" + side, 8)
	edge.add_child(rows)
	_panel.add_child(edge)
	var back := StyleBoxFlat.new()
	back.bg_color = Color(0.05, 0.05, 0.07, 0.93)
	back.set_corner_radius_all(6)
	_panel.add_theme_stylebox_override("panel", back)
	_panel.visible = false
	add_child(_panel)


## Who goes in: the party's first tank, or else any in town, or else whoever stands first.
static func who() -> Variant:
	var all := St.all_c()
	for c: Dictionary in all:
		if c.role == "tank":
			return c
	return all[0] if all else null


## Why it cannot be entered now ("" if it can).
func why_not() -> String:
	if room or St.busy or F.R or Trip.trip() or Road.under_way():
		return called + " opens once nobody is out in the Mist, on the road or in a fight."
	if St.problem or St.closed or who() == null or play.opening_now() or not play.streets:
		return called + " opens once your town is ready."
	return ""


func enter() -> void:
	var no := why_not()
	if no:
		play.told = {title = called, text = no, button = "OK", extra = []}
		return
	St.save()
	var it: Dictionary = who()
	var id: int = St.all_c().find(it)
	_town = St.S
	St.set_s(_town.duplicate(true))
	# (As while a town is being loaded: whoever asks for it to be saved is told no, and nothing is written.)
	St._loading = true
	# (Nor is a death written down beside the real save: the next opening would bury whoever such a note names.)
	_notes = [Link.note_death, Link.note_hard]
	Link.note_death = func(_c: Dictionary, _how: Dictionary, _again: bool) -> void: pass
	Link.note_hard = func() -> void: pass
	play.told = {}
	_who = St.all_c()[id]
	_fresh = _who.duplicate(true)
	_came = {_who.name: _fresh}
	_path = ""
	_level = 0.0
	_begin()


# The room with the tank as they are now (again after their path or skills were changed).
func _begin() -> void:
	_worn = _who.duplicate(true)
	room = _battle(_who)
	if F.R != room or not play.fights.on():
		Raid.show_battle(room)
	_dress()


## The chooser is opened, or shut again.
func trying() -> void:
	if room:
		_panel.visible = not _panel.visible


## The Guardian of the copy takes this path, at the level chosen (the highest, if none was).
func try_path(id: String) -> void:
	_try_on(id, _level if _level else LEVELS[-1])


## The path on trial (if none was chosen, the first of whoever is in there; Vanguard for anybody else) as it is at this
## level.
func try_level(l: float) -> void:
	var own := GuardPath.paths_for(_who)
	_try_on(_path if _path else own[0] if own else GuardPath.paths().keys()[0], l)


func _try_on(id: String, l: float) -> void:
	if not room or not GuardPath.paths().has(id):
		return
	# (Whoever walks that path goes in: the town's own, or one made for the copy.)
	var of: String = GuardPath.paths()[id].of
	if GuardPath.path_class(_who) != of:
		var own: Variant = null
		for c: Dictionary in St.all_c():
			if GuardPath.path_class(c) == of:
				own = c
				break
		if own:
			_who = own
			if not _came.has(own.name):
				_came[own.name] = own.duplicate(true)
			_fresh = _came[own.name]
		else:
			_stand_in(of)
	_path = id
	_level = l
	_wear()
	_begin()


# A town without a Guardian, or without a Mage: one made for the copy alone, as a champion is summoned (gear.js: one
# weapon, a tank's shield, basic clothes).
func _stand_in(of := "guardian") -> void:
	var row: Dictionary = GuardPath.classes()[of]
	var c := {name = "Stand-in " + row.n, role = row.role, star = 3.0, tier = 3.0, v = Units.vr(), fl = 0.0, lv = 1.0}
	if row.get("cls"):
		c.cls = row.cls
	Units.add_cls(c)
	Inv.ensure_inv(c)
	St.S.get_or_add("bench", []).append(c)
	_who = c
	_fresh = c.duplicate(true)
	_came[c.name] = _fresh


# The level and the path on trial, on the Guardian as they came in: the path's first skills, and at the level of
# masteries its first mastery, with the skill that mastery needs in the bar.
func _wear() -> void:
	_who.clear()
	_who.merge(_fresh.duplicate(true))
	if not _path:
		return
	_who.lv = _level
	_who.path = {id = _path, slots = GuardPath.path_start(_path)}
	if GuardPath.path_level(_who) < GuardPath.lv().mastery:
		return
	for m: String in GuardPath.paths()[_path].masteries:
		var pick: Dictionary = _who.path.duplicate(true)
		var needs: String = GuardPath.paths()[_path].masteries[m].get("needs", "")
		if needs and not needs in pick.slots and GuardPath.places_of(needs):
			var placed := GuardPath.place_skill(_who, needs, GuardPath.places_of(needs)[0])
			if placed.has("pick"):
				pick = placed.pick.duplicate(true)
		pick.mastery = m
		var says := GuardPath.judge_path(_who, pick)
		if not says.error and says.get("active"):
			_who.path = pick
			return


## A few goblins of the first level come in and go at the Guardian: for what only works when somebody hits back.
func add_foes() -> void:
	if not room:
		return
	var map: Dictionary = room.map
	var camp := {name = "", x = map.w / 2, y = map.h / 2 - 150, n = float(FOES.size()), i = float(map.camps.size()), freed = false, cheer = 0.0, foes = FOES}
	map.camps.append(camp)
	var before := room.gobs.size()
	Raid._camp(camp, map, {mon = Raid.level_mon(1.0), road = {}, boss = {hp = 1.0, atk = 1.0}}, room.gobs)
	for g: F.Body in room.gobs.slice(before):
		g.aggro = true
	_panel.visible = false


## They are gone again: the dummy alone.
func no_foes() -> void:
	if not room:
		return
	for g: F.Body in room.gobs:
		if g != dummy and not g.dead:
			g.hp = 0.0
			g.dead = true
	_panel.visible = false


## Every skill can be used at once, and the Guardian is as well as they came in.
func ready_again() -> void:
	if not room:
		return
	var u := room.units[0]
	for k: String in u.hcd:
		u.hcd[k] = 0.0
	for k: String in WAITS:
		u.set(k, 0.0)
	u.hp = u.max
	_panel.visible = false


func _foes() -> bool:
	return room.gobs.any(func(g: F.Body) -> bool: return g != dummy and not g.dead)


## A Guardian's Skills panel, with every level reached in this copy: whatever is chosen there is tried here.
func choose() -> void:
	if not room or not GuardPath.paths_for(_who):
		return
	_panel.visible = false
	# (With a path on trial the panel shows the level on trial: what is shut there is shut at that level.)
	if not _path:
		_who.lv = maxf(_who.get("lv", 1.0), GuardPath.lv().mastery)
	PathView.open(_who)
	PathView.lent = {may = func() -> bool: return room != null, changed = func() -> void: pass}
	_choosing = true
	play._show_over()


func _battle(c: Dictionary) -> F.Battle:
	var map := _map()
	var R := F.Battle.new()
	R.ground(map)
	R.mode = "test"
	R.mon = "Goblins"
	R.LS = 1.0
	R.mcd = INF
	R.plan = Tactics.party_plan(St.S)
	R.speed = 1.0
	R.units.append(Raid._champion(c, [c], 0, map.start))
	dummy = F.Body.new()
	dummy.k = "goblin"
	dummy.name = "Training dummy"
	dummy.x = map.w / 2
	dummy.y = map.h / 2 - 20
	dummy.hx = dummy.x
	dummy.hy = dummy.y
	dummy.hp = HEALTH
	dummy.max = HEALTH
	dummy.cd = INF
	dummy.mcd = INF
	dummy.aggro = true
	R.gobs.append(dummy)
	F.R = R
	Delve.delve_init()
	R.msgT = 0.0
	return R


static func _map() -> Dictionary:
	var grid := PackedByteArray()
	grid.resize(WIDE * DEEP)
	for y in range(2, DEEP - 2):
		for x in range(2, WIDE - 2):
			grid[y * WIDE + x] = 1
	var dcell := PackedInt32Array()
	dcell.resize(WIDE * DEEP)
	dcell.fill(-1)
	var w := WIDE * CELL
	var h := DEEP * CELL
	var hall := {x = 2 * CELL, y = 2 * CELL, w = w - 4 * CELL, h = h - 4 * CELL, cx = w / 2, cy = h / 2}
	return {
		name = "Test room", w = w, h = h, theme = "dungeon", lit = true, grid = grid, cols = WIDE, rows = DEEP, dcell = dcell,
		start = {x = w / 2, y = h / 2 + 110}, rooms = [hall], halls = [], floors = [hall],
		camps = [{name = "", x = w / 2, y = h / 2, n = 1.0, i = 0.0, freed = false, cheer = 0.0}],
		road = [], doors = [], chests = [], houses = [], fires = [], rubble = [], patches = [], pillars = [],
	}


# The lines on the floor, and the dummy of the barracks in the place of the figure the rules' monster would have.
func _dress() -> void:
	var view: BattleView = play.fights.view
	var s := SurfaceTool.new()
	s.begin(Mesh.PRIMITIVE_TRIANGLES)
	var size := CELL * Fray.S
	for i in range(2, WIDE - 1):
		_line(s, Vector2(i, 2) * size, Vector2(i, DEEP - 2) * size)
		_line(s, Vector2(2, i) * size, Vector2(WIDE - 2, i) * size)
	view.thing(s.commit(), Paint.make({plain = true, through = true, tint = Vector4(0.55, 0.75, 0.9, 0.22)}), view.place, Transform3D(Basis.IDENTITY, Vector3.UP * 0.012), false)
	_stands = Node3D.new()
	view.add_child(_stands)
	_stands.position = Vector3(dummy.x, 0, dummy.y) * Fray.S
	var straw := Batch.new()
	straw.put("p_Dummy", Transform3D(Basis.from_scale(Vector3.ONE * SIZE), Vector3.ZERO))
	for p in straw.done():
		view.thing(p[0], p[1], _stands)


static func _line(s: SurfaceTool, a: Vector2, b: Vector2) -> void:
	var side := (b - a).normalized().orthogonal() * LINE / 2
	for p: Vector2 in [a - side, a + side, b + side, a - side, b + side, b - side]:
		s.set_normal(Vector3.UP)
		s.add_vertex(Vector3(p.x, 0, p.y))


func _process(dt: float) -> void:
	_bar.visible = room != null and PathView.c == null
	_paths.visible = not GuardPath.paths_for(_who).is_empty()
	if not room or not _bar.visible:
		_panel.visible = false
	if not room:
		return
	if _panel.visible:
		_title.text = "%s: %s" % [_who.name, "%s, level %d" % [GuardPath.paths()[_path].n, _level] if _path else "as they are"]
		for m: Array in _marks:
			m[0].modulate = Color(1, 0.86, 0.45) if m[1].call() else Color.WHITE
	if F.R != room:  # (somebody else ended it)
		return _home()
	# (The panel was shut: the room begins again with what was chosen.)
	if _choosing and PathView.c == null:
		_choosing = false
		_begin()
		return
	var u := room.units[0]
	# (Whoever falls there stands up again a moment later, as the room last began with them.)
	if u.dead or room.over:
		_fell += dt
		if _fell > 1.2:
			_fell = 0.0
			play.told = {}
			_who.clear()
			_who.merge(_worn.duplicate(true))
			_begin()
			play._show_over()
		return
	_fell = 0.0
	u.mp = u.mmax
	# (Hurt a little for Second Wind's sake, while they have it and nobody is there to hurt them.)
	if u.beh == "tank" and u.wind == null and u.rcd <= 0 and not _foes() and GuardPath.ultimate_of(_who) == "":
		u.hp = minf(u.hp, u.max * HURT)
	dummy.hp = HEALTH
	dummy.x = dummy.hx
	dummy.y = dummy.hy
	dummy.windup = null
	for f: Node in play.fights.view.fighters.get_children():
		if f is Fighter and f.monster and is_same(f.o, play.fights.mirror.of(dummy)):
			f.visible = false
	# (It rocks under a blow, once that is seen to land.)
	if _stands and is_instance_valid(_stands):
		var fx: Fx = play.fights.view.fx
		var o: Dictionary = play.fights.mirror.of(dummy)
		_stands.rotation.z = maxf(fx.reels(o) * Sweep.REEL, fx.flash(o) * 0.12)


# The battle's own touches would take the finger before the button had it: heard first, here.
func _input(e: InputEvent) -> void:
	if not (e is InputEventScreenTouch or e is InputEventMouseButton) or not e.pressed:
		return
	for b: Array in [[_leave, leave], [_paths, choose], [_try, trying]] + _taps:
		if b[0].is_visible_in_tree() and b[0].get_global_rect().has_point(e.position):
			get_viewport().set_input_as_handled()
			# (A finger is also told as a mouse: one tap, one doing.)
			if Time.get_ticks_msec() - _tapped > 250:
				_tapped = Time.get_ticks_msec()
				b[1].call_deferred()
			return
	# (A finger on the chooser itself is the chooser's, not the battle's.)
	if _panel.is_visible_in_tree() and _panel.get_global_rect().has_point(e.position):
		get_viewport().set_input_as_handled()


func leave() -> void:
	if not room:
		return
	_home()
	Raid.raid_close()


# The real town again, as it was.
func _home() -> void:
	room = null
	_stands = null
	_who = {}
	_fresh = {}
	_worn = {}
	_path = ""
	_level = 0.0
	_panel.visible = false
	_choosing = false
	if PathView.lent:
		PathView.shut()
	_bar.visible = false
	St.busy = false
	if _notes:
		Link.note_death = _notes[0]
		Link.note_hard = _notes[1]
		_notes = []
	St.set_s(_town)
	_town = {}
	St.finish_load()
