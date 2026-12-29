# The map of a battle, over the whole screen (js/minimap.js): a sheet of parchment that a finger drags
# about and two fingers (or the buttons) make larger and smaller. It shows only what the party has
# seen: unexplored ground is blank paper.
#   map: { title, w, h (the level's size), cols, rows (of what follows, one for each square, as a text of 0
#     and 1: from the top left, row by row), seen, vis, open (floor; none: all of it), divide (where the frost begins),
#     roads: [ [ [x, y], ... ] ], trees: [ [x, y, size] ], houses: [ [x, y, w, h, turned] ], doors: [ [x, y, upright] ],
#     chests: [ [x, y] ], places: [ { name, x, y } ], foes: [ [x, y, boss] ], units: [ { x, y, role, lead } ],
#     blocks: [ [x, y, w, h] ] closed ground, width: of the roads, rings: [ [x, y, a circle to travel by] ],
#     goal: [x, y], far: the Mist's three ways (near, ... ) or none, words: { woods, frost } }
extends Control

const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
const Words := preload("res://ui/words.gd")
const PAPER := preload("res://ui/made/paper.png")
const SPAN := 900.0  # how much of the level stands from top to bottom when it opens...
const NEAR := 320.0  # ...and at its largest
const STEP := 1.5
const MARGIN := 46.0  # points of blank paper past the level's edge
const GROUND := Color("cbbb91")
const WALL := Color("5a4a35")

signal asked(what: String, with: Dictionary)

var map := {}
var at := Vector2.ZERO
var sc := 0.0
var follow := true
var fingers := {}
var sheet := Control.new()
var ground := Control.new()
var veil := ColorRect.new()
var marks := Control.new()
var title: Label
var tools: Control
var far: HBoxContainer
var seen_pic: ImageTexture
var wall_pic: ImageTexture
var now_pic: ImageTexture


func _init() -> void:
	mouse_filter = MOUSE_FILTER_STOP


func _ready() -> void:
	var back := Panel.new()
	back.add_theme_stylebox_override("panel", Iron.look("slab_plain"))
	back.mouse_filter = MOUSE_FILTER_IGNORE
	add_child(back)
	back.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	add_child(sheet)
	sheet.set_anchors_and_offsets_preset(PRESET_FULL_RECT, PRESET_MODE_MINSIZE, 10)
	sheet.clip_contents = true
	var mat := ShaderMaterial.new()
	mat.shader = preload("res://ui/battle/paper.gdshader")
	mat.set_shader_parameter("paper", PAPER)
	veil.material = mat
	for c: Control in [ground, veil, marks]:
		c.mouse_filter = MOUSE_FILTER_IGNORE
		sheet.add_child(c)
		c.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	sheet.mouse_filter = MOUSE_FILTER_IGNORE
	ground.draw.connect(draw_ground)
	marks.draw.connect(draw_marks)
	var rim := Panel.new()
	rim.mouse_filter = MOUSE_FILTER_IGNORE
	rim.add_theme_stylebox_override("panel", Iron.box({edge = Iron.TRIM2, lines = [[1, 2, Color("1d130b")]]}))
	sheet.add_child(rim)
	rim.set_anchors_and_offsets_preset(PRESET_FULL_RECT)
	title = K.title("", 18, {wrap = false})
	var head := K.panel("shade", title, [14, 6])
	head.mouse_filter = MOUSE_FILTER_IGNORE
	sheet.add_child(head)
	var shut := K.button("✕", ask.bind("map", {open = false}), {kind = "stop", fill = false, name = Words.t("raid.mapClose")})
	sheet.add_child(shut)
	shut.set_anchors_and_offsets_preset(PRESET_TOP_RIGHT)
	shut.grow_horizontal = GROW_DIRECTION_BEGIN
	tools = K.col([], 8, false)
	for b: Array in [["+", STEP, "raid.mapIn"], ["−", 1 / STEP, "raid.mapOut"], ["⌖", 0.0, "raid.mapParty"]]:
		tools.add_child(K.button(b[0], tool.bind(b[1]), {size = 22 / Iron.ts, wide = 44, low = 44, name = Words.t(b[2])}))
	sheet.add_child(tools)
	tools.set_anchors_and_offsets_preset(PRESET_BOTTOM_RIGHT, PRESET_MODE_MINSIZE, 8)
	tools.grow_horizontal = GROW_DIRECTION_BEGIN
	tools.grow_vertical = GROW_DIRECTION_BEGIN
	far = K.row([], 4)
	sheet.add_child(far)
	far.set_anchors_and_offsets_preset(PRESET_BOTTOM_LEFT, PRESET_MODE_MINSIZE, 10)
	far.grow_vertical = GROW_DIRECTION_BEGIN


func ask(what: String, with: Dictionary) -> void:
	asked.emit(what, with)


func put(to: Dictionary) -> void:
	if map.is_empty() or map.get("far") != to.get("far"):
		K.clear(far)
		if to.get("far"):
			for k: String in ["near", "half", "far"]:
				far.add_child(K.button(Words.t("far." + k), ask.bind("far", {k = k}), {kind = "choice", on = k == to.far, size = 13}))
			far.custom_minimum_size.x = minf(size.x * 0.56, 400)
	if map.is_empty() or map.seen != to.seen or map.vis != to.vis:
		var open: String = to.get("open", "")
		seen_pic = cells(to, func(i: int) -> Color: return Color.WHITE if to.seen[i] == "1" else Color(1, 1, 1, 0))
		now_pic = cells(to, func(i: int) -> Color: return Color(1, 0.97, 0.87, 0.35) if to.vis[i] == "1" and (not open or open[i] == "1") else Color(1, 0.97, 0.87, 0))
		wall_pic = cells(to, func(i: int) -> Color: return WALL if open and to.seen[i] == "1" and open[i] == "0" else Color(WALL, 0))
		veil.material.set_shader_parameter("seen", seen_pic)
	map = to
	title.text = to.title
	settle()


# One dot for each square, with a clear border so that the level's edge is soft. Drawn large they run
# into each other like ink.
func cells(m: Dictionary, colour: Callable) -> ImageTexture:
	var img := Image.create(m.cols + 2, m.rows + 2, false, Image.FORMAT_RGBA8)
	img.fill(colour.call(0) * Color(1, 1, 1, 0))
	for i in m.seen.length():
		img.set_pixel(i % int(m.cols) + 1, i / int(m.cols) + 1, colour.call(i))
	return ImageTexture.create_from_image(img)


func least() -> float:
	return minf(sheet.size.x / map.w, sheet.size.y / map.h)


func settle() -> void:
	if map.is_empty() or not is_inside_tree() or sheet.size.x < 1:
		return
	if not sc:
		sc = sheet.size.y / SPAN
	sc = clampf(sc, least(), maxf(least(), sheet.size.y / NEAR))
	if follow:
		for u: Dictionary in map.units:
			if u.get("lead"):
				at = Vector2(u.x, u.y)
	at = Vector2(keep(at.x, map.w, sheet.size.x), keep(at.y, map.h, sheet.size.y))
	var cell := Vector2(map.w / float(map.cols), map.h / float(map.rows))
	var m: ShaderMaterial = veil.material
	m.set_shader_parameter("size", sheet.size)
	m.set_shader_parameter("from", (to_sheet(Vector2.ZERO)))
	m.set_shader_parameter("cell", cell * sc)
	m.set_shader_parameter("count", Vector2(map.cols + 2, map.rows + 2))
	ground.queue_redraw()
	marks.queue_redraw()


# The middle of the sheet, held so that only a strip of blank paper shows past the level's edge.
func keep(x: float, all: float, view: float) -> float:
	var half := (view / 2 - MARGIN) / sc
	return all / 2 if half * 2 >= all else clampf(x, half, all - half)


func to_sheet(p: Vector2) -> Vector2:
	return sheet.size / 2 + (p - at) * sc


func over(pic: Texture2D) -> void:
	var cell := Vector2(map.w / float(map.cols), map.h / float(map.rows))
	ground.draw_texture_rect(pic, Rect2(to_sheet(-cell), Vector2(map.cols + 2, map.rows + 2) * cell * sc), false)


func draw_ground() -> void:
	if map.is_empty():
		return
	var g := ground
	g.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	g.draw_rect(Rect2(Vector2.ZERO, sheet.size), GROUND)
	var split: float = map.get("divide", 0) if map.get("divide") else 0.0
	if split:
		var x := to_sheet(Vector2(split, 0)).x
		g.draw_rect(Rect2(x, 0, maxf(0, sheet.size.x - x), sheet.size.y), Color("b3bfc6"))
	for b: Array in map.get("blocks", []):
		g.draw_rect(Rect2(to_sheet(Vector2(b[0] - b[2] / 2, b[1] - b[3] / 2)), Vector2(b[2], b[3]) * sc), Color("8a7452"))
	var wide: float = map.get("width", 34.0)
	for road: Array in map.get("roads", []):
		var pts := PackedVector2Array()
		for p: Array in road:
			pts.append(to_sheet(Vector2(p[0], p[1])))
			g.draw_circle(pts[-1], wide / 2 * sc, Color("efe4c3"))
		if pts.size() > 1:
			g.draw_polyline(pts, Color("efe4c3"), wide * sc)
	for r: Array in map.get("rings", []):
		for ring: Array in [[5.0, Color("3a240e")], [3.0, Color("41ffdf") if r[2] else Color("ffe68c")]]:
			g.draw_circle(to_sheet(Vector2(r[0], r[1])), 7, ring[1], false, ring[0], true)
	for o: Array in map.get("trees", []):
		# A small pine, as a mapmaker inks it.
		var k: float = 24 * o[2] * sc
		var p := to_sheet(Vector2(o[0], o[1]))
		if not Rect2(Vector2(-40, -40), sheet.size + Vector2(80, 80)).has_point(p):
			continue
		var col := Color("6d8390") if split and o[0] >= split else Color("77784c")
		for t: Array in [[-1.1, -0.2, 0.5], [-0.6, 0.6, 0.75]]:
			g.draw_colored_polygon(PackedVector2Array([p + Vector2(0, t[0]) * k, p + Vector2(t[2], t[1]) * k, p + Vector2(-t[2], t[1]) * k]), col)
	for o: Array in map.get("houses", []):
		g.draw_set_transform(to_sheet(Vector2(o[0], o[1])), o[4], Vector2.ONE)
		var r := Rect2(-o[2] / 2 * sc, -o[3] / 2 * sc, o[2] * sc, o[3] * sc)
		g.draw_rect(r, Color("8a7452"))
		g.draw_rect(r, WALL, false, 1.5)
		g.draw_line(Vector2(r.position.x, 0), Vector2(r.end.x, 0), WALL, 1.5)
		g.draw_set_transform(Vector2.ZERO)
	over(wall_pic)
	over(now_pic)


func seen(p: Vector2) -> bool:
	var i := int(p.y / map.h * map.rows) * int(map.cols) + int(p.x / map.w * map.cols)
	return i >= 0 and i < map.seen.length() and map.seen[i] == "1"


func dot(p: Vector2, r: float, col: Color, ring := Color.TRANSPARENT) -> void:
	if ring.a > 0:
		marks.draw_circle(to_sheet(p), r + 1, ring, true, -1, true)
		r -= 1
	marks.draw_circle(to_sheet(p), r, col, true, -1, true)


func word(text: String, p: Vector2, high: float, col := Color("fff6df")) -> void:
	var f := Iron.font("head")
	var fs := Iron.px(high)
	var on := to_sheet(p) - Vector2(f.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x / 2, 0)
	marks.draw_string_outline(f, on, text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, 4, Color("261a0cd9"))
	marks.draw_string(f, on, text, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, col)


func draw_marks() -> void:
	if map.is_empty():
		return
	if map.get("divide"):
		word(map.words.woods, Vector2(map.divide / 2, map.h / 2), 22)
		word(map.words.frost, Vector2((map.w + map.divide) / 2, map.h / 2), 22)
	for d: Array in map.get("doors", []):
		if seen(Vector2(d[0], d[1])):
			var half := Vector2(maxf(3, 10 * sc), 60 * sc) / 2 if d[2] else Vector2(60 * sc, maxf(3, 10 * sc)) / 2
			marks.draw_rect(Rect2(to_sheet(Vector2(d[0], d[1])) - half, half * 2), Color("7a4a22"))
	for p: Dictionary in map.get("places", []):
		if seen(Vector2(p.x, p.y)):
			word(p.name, Vector2(p.x, p.y - 34), 14, Color("f3dfae"))
	for c: Array in map.get("chests", []):
		if seen(Vector2(c[0], c[1])):
			var r := Rect2(to_sheet(Vector2(c[0], c[1])) - Vector2(7, 5), Vector2(14, 10))
			marks.draw_rect(r, Color("ffd34d"))
			marks.draw_rect(r, Color("3a240e"), false, 1.5)
			marks.draw_line(r.position + Vector2(0, 4), r.position + Vector2(14, 4), Color("3a240e"), 1.5)
	for g: Array in map.get("foes", []):
		dot(Vector2(g[0], g[1]), 7.0 if g[2] else 4.5, Color("c8301f"), Color("3d0d06"))
	if map.get("goal"):
		var p := to_sheet(Vector2(map.goal[0], map.goal[1]))
		var pts := PackedVector2Array([p + Vector2(0, -7), p + Vector2(7, 0), p + Vector2(0, 7), p + Vector2(-7, 0), p + Vector2(0, -7)])
		marks.draw_colored_polygon(pts.slice(0, 4), Color("16141f"))
		marks.draw_polyline(pts, Color("ffd34d"), 2, true)
	for u: Dictionary in map.units:
		if not u.get("lead"):
			dot(Vector2(u.x, u.y), 6.5, Iron.ROLE.get(u.role, Color.WHITE), Color.WHITE)
	for u: Dictionary in map.units:
		if u.get("lead"):
			dot(Vector2(u.x, u.y), 11, Color(1, 0.83, 0.3, 0.35))
			dot(Vector2(u.x, u.y), 8, Iron.ROLE.get(u.role, Color.WHITE), Color("ffd34d"))


# ---------- fingers ----------
func tool(by: float) -> void:
	if by:
		zoom(by, sheet.size / 2)
	else:
		follow = true
	settle()


## Larger or smaller, holding that point of the sheet where it is.
func zoom(by: float, about: Vector2) -> void:
	var was := sc
	sc = clampf(sc * by, least(), maxf(least(), sheet.size.y / NEAR))
	at += (about - sheet.size / 2) * (1 / was - 1 / sc)


func finger_down(id: int, p: Vector2) -> void:
	fingers[id] = p


func finger_move(id: int, p: Vector2) -> void:
	if not fingers.has(id) or fingers.size() > 2:
		return
	var was: Vector2 = fingers[id]
	var share := 1.0
	for o: int in fingers:
		if o != id:
			# (With two fingers, each moves the sheet by half its own way.)
			share = 2.0
			var d0 := was.distance_to(fingers[o])
			var d1 := p.distance_to(fingers[o])
			if d0 > 8 and d1 > 8:
				zoom(d1 / d0, (p + fingers[o]) / 2 - sheet.global_position)
	at -= (p - was) / share / sc
	follow = false
	fingers[id] = p
	settle()


func finger_up(id: int, _p: Vector2, _t: float) -> void:
	fingers.erase(id)


func finger_lost(id: int) -> void:
	fingers.erase(id)


func _gui_input(e: InputEvent) -> void:
	if e is InputEventMouseButton and e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]:
		zoom(1.15 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1 / 1.15, e.position - sheet.position)
		settle()


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED:
		settle.call_deferred()
