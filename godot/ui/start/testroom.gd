# A trial build's test room (start.gd), asked for in the settings: the party's tank alone in an empty room with a grid on its
# floor and a training dummy that never falls and never hits back. Mana never runs out there, and the
# tank stands a little hurt, so that Second Wind can be used; skills take as long as ever to be
# ready again. All of it happens in a copy of the town that is thrown away: nothing is saved, won, used up or lost, and no time
# goes by outside. For trying things only: no player's game has it.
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

const CELL := 30.0  # a square of the floor
const WIDE := 24  # squares, with the walls
const DEEP := 24
const HEALTH := 1.0e9
const LINE := 0.035
const SIZE := 0.75  # the dummy, beside a champion
const HURT := 0.6  # how much health the tank has there: whoever is unhurt cannot use Second Wind

var called := "The test room"
var play: Node  # the game (ui/real/game.gd)
var room: F.Battle = null
var dummy: F.Body
var _town := {}  # the real town, meanwhile
var _leave := Button.new()
var _stands: Node3D


func _init(game: Node) -> void:
	play = game
	layer = 110
	_leave.text = "Leave the test room"
	_leave.custom_minimum_size = Vector2(150, 44)
	_leave.visible = false
	add_child(_leave)


func _ready() -> void:
	_leave.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 8)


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
	play.told = {}
	room = _battle(St.all_c()[id])
	if F.R != room or not play.fights.on():
		Raid.show_battle(room)
	_dress()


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
		# (Seen too in the one white and the one black picture of a slash.)
		view.thing(p[0], p[1], _stands).layers |= Paint.INK


static func _line(s: SurfaceTool, a: Vector2, b: Vector2) -> void:
	var side := (b - a).normalized().orthogonal() * LINE / 2
	for p: Vector2 in [a - side, a + side, b + side, a - side, b + side, b - side]:
		s.set_normal(Vector3.UP)
		s.add_vertex(Vector3(p.x, 0, p.y))


func _process(_dt: float) -> void:
	_leave.visible = room != null
	if not room:
		return
	if F.R != room:  # (somebody else ended it)
		return _home()
	var u := room.units[0]
	u.mp = u.mmax
	if u.wind == null and u.rcd <= 0:
		u.hp = minf(u.hp, u.max * HURT)
	dummy.hp = HEALTH
	dummy.x = dummy.hx
	dummy.y = dummy.hy
	dummy.windup = null
	for f: Node in play.fights.view.fighters.get_children():
		if f is Fighter and f.monster:
			f.visible = false
	# (It rocks under a blow, once that is seen to land.)
	if _stands and is_instance_valid(_stands):
		var fx: Fx = play.fights.view.fx
		var o: Dictionary = play.fights.mirror.of(dummy)
		_stands.rotation.z = maxf(fx.reels(o) * Sweep.REEL, fx.flash(o) * 0.12)


# The battle's own touches would take the finger before the button had it: heard first, here.
func _input(e: InputEvent) -> void:
	if (e is InputEventScreenTouch or e is InputEventMouseButton) and e.pressed and _leave.is_visible_in_tree() and _leave.get_global_rect().has_point(e.position):
		get_viewport().set_input_as_handled()
		leave.call_deferred()


func leave() -> void:
	if not room:
		return
	_home()
	Raid.raid_close()


# The real town again, as it was.
func _home() -> void:
	room = null
	_stands = null
	_leave.visible = false
	St.busy = false
	St.set_s(_town)
	_town = {}
	St.finish_load()
