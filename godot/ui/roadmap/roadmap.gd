## The land the goblin road runs through, seen from above, under its mist (README.md): over the whole screen, whatever its
## shape. The page over it (ui/pages/road.gd) puts its names where spot() says.
class_name RoadMap
extends ColorRect

const Drift := preload("res://ui/look/drift.gd")
const HERE := "res://ui/roadmap/"
const SIZE := Vector2(2048, 1575)  # of the picture
const MIDDLE := 0.545  # so far down it is the middle of what shows, when a screen is too wide for all of it
# Where things lie on it, from its top left corner, 0 to 1 (from tools/godot-check/design/mistmap.py, scene.json).
const GATE := Vector2(0.3466, 0.6254)
const STOPS: Array[Vector2] = [Vector2(0.4798, 0.5771), Vector2(0.6879, 0.4956), Vector2(0.868, 0.4157)]
const WAY: Array[float] = [
	0.361, 0.620, 0.388, 0.609, 0.414, 0.598, 0.441, 0.587, 0.468, 0.578, 0.494, 0.576, 0.520, 0.574, 0.546, 0.568, 0.571, 0.562, 0.596, 0.536, 0.621, 0.517, 0.650, 0.504, 0.680, 0.496,
	0.710, 0.494, 0.737, 0.490, 0.759, 0.477, 0.778, 0.462, 0.795, 0.450, 0.815, 0.439, 0.844, 0.426,
]
const RING := Vector2(0.0132, 0.0127)  # half as wide and high as a circle's stones
const BURNS := 2.6  # seconds the old mist takes to go
const TEAL := Color("64ffdf")
const GOLD := Color("ffd98a")

static var _seen := -1  # how far they had come when the map was looked at last

var reached := 0  ## how many stops they have reached
var here := -1  ## the stop they are at now; -1: still in town
var lit: Array = []  ## the stops one can travel to
var next := -1  ## the one after what is reached
var _paint := ShaderMaterial.new()
var _marks := Control.new()
var _glow := GradientTexture2D.new()
var _waits: Array[String] = []
var _given := {}
var _time := 0.0
var _gone := 1.0
var _there := 0.0


func _init() -> void:
	mouse_filter = MOUSE_FILTER_STOP
	_paint.shader = load(HERE + "roadmap.gdshader")
	material = _paint
	var g := Gradient.new()
	g.set_color(0, Color.WHITE)
	g.set_color(1, Color(1, 1, 1, 0))
	g.add_point(0.5, Color(1, 1, 1, 0.32))
	_glow.gradient = g
	_glow.fill = GradientTexture2D.FILL_RADIAL
	_glow.fill_from = Vector2(0.5, 0.5)
	_glow.fill_to = Vector2(0.5, 0)
	_glow.width = 64
	_glow.height = 64
	_marks.mouse_filter = MOUSE_FILTER_IGNORE
	_marks.draw.connect(_draw_marks)
	add_child(_marks)
	_marks.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	resized.connect(_fit)


## Shows the way as far as this. (Its pictures are fetched beside the game, which does not wait for them.)
func tell(far: int, at: int, jumps: Array, after: int) -> void:
	here = at
	lit = jumps
	next = after
	if _given.is_empty() and _waits.is_empty() or far != reached:
		reached = far
		_want("land", "land")
		_want("drift", "drift")
		_want("mist", "mist-%d" % far)
		if _seen >= 0 and _seen < far and Drift.moves:
			_want("before", "mist-%d" % _seen)
			_paint.set_shader_parameter("from", STOPS[far - 1])
			_paint.set_shader_parameter("gone", 0.0)
			_gone = 0.0
		_seen = far
	_marks.queue_redraw()


func _want(what: String, file: String) -> void:
	var path := HERE + file + ".webp"
	if _given.get(what) == path:
		return
	_given[what] = path
	if ResourceLoader.load_threaded_request(path, "Texture2D") == OK:
		_waits.append(what)


## Whether all of it can be seen.
func ready_to_see() -> bool:
	return _waits.is_empty() and _there >= 1 and _gone >= 1


## Where this spot of the picture is on the screen, from this one's corner.
func spot(p: Vector2) -> Vector2:
	var k := _scale()
	return Vector2(size.x / 2 + (p.x - 0.5) * SIZE.x * k, size.y / 2 + (p.y - _middle()) * SIZE.y * k)


## Half as wide and high as a circle of stones is on the screen.
func ring() -> Vector2:
	return RING * SIZE * _scale()


func _scale() -> float:
	return maxf(size.x / SIZE.x, size.y / SIZE.y)


func _middle() -> float:
	var half := size.y / (SIZE.y * _scale()) / 2
	return clampf(MIDDLE, half, 1 - half)


func _fit() -> void:
	if size.x < 1 or size.y < 1:
		return
	var part := size / (SIZE * _scale())
	_paint.set_shader_parameter("shows", Vector4(0.5 - part.x / 2, _middle() - part.y / 2, part.x, part.y))
	_marks.queue_redraw()


func _process(by: float) -> void:
	for what: String in _waits.duplicate():
		var path: String = _given[what]
		if ResourceLoader.load_threaded_get_status(path) == ResourceLoader.THREAD_LOAD_IN_PROGRESS:
			continue
		_paint.set_shader_parameter(what, ResourceLoader.load_threaded_get(path))
		_waits.erase(what)
	if not _waits.is_empty():
		return
	if _there < 1:
		_there = minf(1, _there + by / 0.35) if Drift.moves else 1.0
		_paint.set_shader_parameter("there", _there)
	elif _gone < 1:
		_gone = minf(1, _gone + by / BURNS) if Drift.moves else 1.0
		_paint.set_shader_parameter("gone", _gone)
		if _gone >= 1:
			_paint.set_shader_parameter("before", null)
			_given.erase("before")
	if Drift.moves:
		_time += by
		_paint.set_shader_parameter("time", _time)
		_marks.queue_redraw()


# The way walked and the way ahead, the circles, and the pennant over where the party is.
func _draw_marks() -> void:
	var beat := 0.5 + 0.5 * sin(_time * 2.2)
	var till := STOPS[reached - 1].x if reached else GATE.x
	var to := STOPS[next].x if next >= 0 else till
	for i in range(0, WAY.size(), 2):
		var p := Vector2(WAY[i], WAY[i + 1])
		if p.x > to - 0.012 or absf(p.x - till) < 0.016:
			continue
		var walked := p.x < till
		var far: bool = i + 2 < WAY.size() and WAY[i + 2] < to - 0.012
		_dash(spot(p), spot(p + Vector2(0.012, -0.004)) if not far else spot(p.lerp(Vector2(WAY[i + 2], WAY[i + 3]), 0.5)), TEAL if walked else GOLD, 0.9 if walked else 0.7)
	_circle(GATE, TEAL, 0.75 + 0.25 * beat)
	for i in 2:
		if i in lit or i < reached:
			_circle(STOPS[i], TEAL, 0.9 + 0.25 * beat if i in lit else 0.6)
		elif i == next:
			_circle(STOPS[i], GOLD, 0.35 + 0.3 * beat)
	_pennant(spot(STOPS[here] if here >= 0 else GATE), beat)


func _dash(a: Vector2, b: Vector2, col: Color, strong: float) -> void:
	_marks.draw_line(a, b, Color(0, 0, 0, 0.45 * strong), 4, true)
	_marks.draw_line(a, b, Color(col, strong), 2, true)


# A travel circle that is awake: its stones glow, and light lies on the ground about it.
func _circle(at: Vector2, col: Color, strong: float) -> void:
	var p := spot(at)
	var r := ring()
	var wide := r * 3.4
	_marks.draw_texture_rect(_glow, Rect2(p - wide, wide * 2), false, Color(col, 0.62 * strong))
	_marks.draw_set_transform(p, 0, Vector2(1, r.y / r.x))
	_marks.draw_circle(Vector2.ZERO, r.x * 0.94, Color(col, 0.16 * strong), true, -1, true)
	_marks.draw_circle(Vector2.ZERO, r.x * 0.95, Color(col.lerp(Color.WHITE, 0.25), strong), false, 1.8, true)
	_marks.draw_circle(Vector2.ZERO, r.x * 0.66, Color(col, 0.75 * strong), false, 1.2, true)
	_marks.draw_set_transform(Vector2.ZERO)


# Where the party stands: a golden pennant on its pole.
func _pennant(p: Vector2, beat: float) -> void:
	var k := clampf(ring().x / 11.0, 0.9, 1.7)
	var top := p - Vector2(0, 30 * k)
	_marks.draw_line(p, top, Color(0.05, 0.03, 0.01, 0.85), 4 * k, true)
	_marks.draw_line(p, top, Color("e9d3a0"), 1.7 * k, true)
	var tip := top + Vector2(19 * k, (6 + beat * 1.6) * k)
	var cloth := PackedVector2Array([top, top + Vector2(10 * k, (0.6 - beat) * k), tip, top + Vector2(10 * k, (12.6 - beat) * k), top + Vector2(0, 12.5 * k)])
	_marks.draw_colored_polygon(cloth, Color("d69a35"))
	_marks.draw_colored_polygon(PackedVector2Array([top, cloth[1], tip, top + Vector2(0, 6 * k)]), Color("ffd77f"))
	cloth.append(top)
	_marks.draw_polyline(cloth, Color(0.1, 0.05, 0.01, 0.95), 1.3 * k, true)
	_marks.draw_circle(top - Vector2(0, 1.5 * k), 2.2 * k, Color("fff1c4"), true, -1, true)
