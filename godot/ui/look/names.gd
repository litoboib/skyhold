# Names over the heads of the town's people and over its doors (js/square3dtalk.js, js/square3dnames.js). It
# holds no camera: the view says each time it draws where on the screen they are.
# put([ { t: name, post, x, y (points: where their feet of letters stand), you, lit: can be talked to, door } ]):
# nearest first; a name with no room left is not shown; one more may be { say: words, x, y } someone's words over
# their head; one with pop: a little picture has it in a bubble, grown (0.6 to 1) as it opens. keep: [ Rect2 ] where nothing may stand. marks: { way: [ [ where, which way ] ] arrows on the
# ground, goal: where it ends, ring: [ middle, how wide ] round what is near, glow: 0 to 1 }.
extends Control

const Iron := preload("res://ui/look/iron.gd")
var list := []
var keep := []
var marks := {}


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_preset(PRESET_FULL_RECT)


func put(names: Array, away: Array = [], ground := {}) -> void:
	list = names
	marks = ground
	keep = away
	queue_redraw()


# The way ahead (js/square3dfolk.js drawWalkTrail), and the ring of what is near (js/nearby.js nearMark).
func _on_ground() -> void:
	for twice in 2:
		var col := Color(0.153, 0.09, 0.035, 0.8) if twice == 0 else Color("ffe199")
		var wide := 4.0 if twice == 0 else 2.0
		for a: Array in marks.get("way", []):
			var u: Vector2 = a[1] * 3.6
			var v := Vector2(-u.y, u.x)
			draw_polyline(PackedVector2Array([a[0] - u + v, a[0] + u * 0.4, a[0] - u - v]), col, wide, true)
		if marks.has("goal"):
			var g: Vector2 = marks.goal
			draw_polyline(PackedVector2Array([g + Vector2(0, -7), g + Vector2(5, 0), g + Vector2(0, 7), g + Vector2(-5, 0), g + Vector2(0, -7)]), col, wide, true)
	if marks.has("ring"):
		var line := PackedVector2Array()
		for i in 41:
			line.append(marks.ring[0] + Vector2(cos(TAU * i / 40), sin(TAU * i / 40) * 0.55) * marks.ring[1])
		draw_polyline(line, Color(0.44, 0.71, 1, 0.25), 8, true)
		draw_polyline(line, Color(0.47, 0.75, 1, marks.get("glow", 1.0)), 3, true)


func _says(h: Dictionary, taken: Array, f: Font, px: int) -> void:
	var room := Rect2(Vector2(6, 38), size - Vector2(12, 92))
	if room.size.x <= 0 or room.size.y <= 0:
		return  # (the first picture of a page, before it has its size)
	var said := TextParagraph.new()
	said.width = px * 12.5
	said.add_string(h.say, f, px)
	var s := said.get_size() + Vector2(18, 11)
	for side: float in [0, 0.42, -0.42]:
		var r := Rect2(h.x - s.x / 2 + side * s.x, h.y - s.y - 8, s.x, s.y)
		if not room.encloses(r) or taken.any(func(o: Rect2) -> bool: return o.grow(3).intersects(r)):
			continue
		taken.append(r)
		draw_style_box(Iron.box({top = Color(0.06, 0.047, 0.035, 0.8), low = Color(0.06, 0.047, 0.035, 0.8), edge = Color(0.59, 0.48, 0.33, 0.6), round = 4.0}), r)
		var tip := clampf(h.x, r.position.x + 10, r.end.x - 10)
		draw_colored_polygon(PackedVector2Array([Vector2(tip - 5, r.end.y), Vector2(tip, r.end.y + 6), Vector2(tip + 5, r.end.y)]), Color(0.06, 0.047, 0.035, 0.8))
		said.draw(get_canvas_item(), r.position + Vector2(9, 5), Color("dcae80"))
		return


# A little picture in a bubble, over the head of who talks (js/square3dfolk.js bubble): beside your own.
func _pop(h: Dictionary) -> void:
	var up := Vector2(18, -25) if h.get("you") else Vector2(0, -11)
	draw_set_transform(Vector2(h.x, h.y) + up * Iron.ts, 0, Vector2.ONE * h.get("grown", 1.0) * Iron.ts)
	var paper := Color(1, 0.98, 0.933, 0.95)
	draw_colored_polygon(PackedVector2Array([Vector2(-8, 9), Vector2(-13, 16), Vector2(-2, 9)]), paper)
	draw_style_box(Iron.box({top = paper, low = paper, edge = Color(0.235, 0.157, 0.078, 0.45), round = 9.0}), Rect2(-14, -12, 28, 22))
	var f := Iron.font("plain", true)
	var wide := f.get_string_size(h.pop, HORIZONTAL_ALIGNMENT_LEFT, -1, 15).x
	draw_string(f, Vector2(-wide / 2, -1 + (f.get_ascent(15) - f.get_descent(15)) / 2), h.pop, HORIZONTAL_ALIGNMENT_LEFT, -1, 15, Color.BLACK)
	draw_set_transform(Vector2.ZERO)


func _draw() -> void:
	_on_ground()
	var taken: Array = keep.duplicate()
	var f := Iron.font("bold")
	var px := roundi((12 if size.y < 420 else 14) * Iron.ts)
	for h: Dictionary in list:
		if h.has("say"):
			_says(h, taken, f, px)
			continue
		if h.has("pop"):
			_pop(h)
		var said: Array = [[h.t, Color.WHITE if h.get("you") else (Color("f6e6c8") if h.get("door") else Color("c4e2f2"))]]
		if h.get("post"):
			said.append(["[%s]" % h.post, Color("e8c08a")])
		if not h.t:
			said.pop_front()  # (known by their post alone)
		var wide := 0.0
		for s: Array in said:
			wide = maxf(wide, f.get_string_size(s[0], HORIZONTAL_ALIGNMENT_LEFT, -1, px).x)
		var step := roundf(px * 1.2)
		# (Over the little picture that pops up as they talk.)
		var up := 26 * Iron.ts if h.has("pop") and not h.get("you") else 0.0
		var r := Rect2(h.x - wide / 2, h.y - up - step * said.size(), wide, step * said.size())
		if h.get("door"):
			r = r.grow_individual(9, 3, 9, 3)
		if not Rect2(Vector2.ZERO, size).encloses(r) or taken.any(func(o: Rect2) -> bool: return o.grow(3).intersects(r)):
			continue
		taken.append(r)
		if h.get("door"):
			draw_style_box(Iron.box({top = Color(0.07, 0.086, 0.1, 0.82), low = Color(0.07, 0.086, 0.1, 0.82), edge = Color("937746"), round = 5.0}), r)
		var y := r.position.y + f.get_ascent(px) + (3 if h.get("door") else 0)
		for s: Array in said:
			var at := Vector2(h.x - f.get_string_size(s[0], HORIZONTAL_ALIGNMENT_LEFT, -1, px).x / 2, y)
			if not h.get("door"):
				draw_string_outline(f, at, s[0], HORIZONTAL_ALIGNMENT_LEFT, -1, px, 4, Color(0.05, 0.035, 0.024, 0.88))
			draw_string(f, at, s[0], HORIZONTAL_ALIGNMENT_LEFT, -1, px, s[1])
			y += step
		if h.get("lit") and not h.has("pop"):
			var c := Vector2(h.x, r.position.y - 13)
			draw_set_transform(c, 0, Vector2(1, 0.64))
			draw_circle(Vector2.ZERO, 18, Color(1, 0.87, 0.52, 0.35), true, -1, true)
			draw_circle(Vector2.ZERO, 15, Color("fff3c9"), true, -1, true)
			draw_set_transform(Vector2.ZERO)
			draw_colored_polygon(PackedVector2Array([c + Vector2(-3, 8), c + Vector2(4, 8), c + Vector2(0, 13)]), Color("fff3c9"))
			for i in 3:
				draw_circle(c + Vector2(i * 7 - 7, 0), 2, Color("5a3d17"), true, -1, true)
