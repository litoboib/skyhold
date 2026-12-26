# Names over the heads of the town's people and over its doors (js/square3dtalk.js, js/square3dnames.js). It
# holds no camera: the view says each time it draws where on the screen they are.
# put([ { t: name, post, x, y (points: where their feet of letters stand), you, lit: can be talked to, door } ]):
# nearest first; a name with no room left is not shown. keep: [ Rect2 ] where nothing may stand.
extends Control

const Iron := preload("res://ui/look/iron.gd")
var list := []
var keep := []


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_preset(PRESET_FULL_RECT)


func put(names: Array, away: Array = []) -> void:
	list = names
	keep = away
	queue_redraw()


func _draw() -> void:
	var taken: Array = keep.duplicate()
	var f := Iron.font("bold")
	var px := roundi((12 if size.y < 420 else 14) * Iron.ts)
	for h: Dictionary in list:
		var said: Array = [[h.t, Color.WHITE if h.get("you") else (Color("f6e6c8") if h.get("door") else Color("c4e2f2"))]]
		if h.get("post"):
			said.append(["[%s]" % h.post, Color("e8c08a")])
		var wide := 0.0
		for s: Array in said:
			wide = maxf(wide, f.get_string_size(s[0], HORIZONTAL_ALIGNMENT_LEFT, -1, px).x)
		var step := roundf(px * 1.2)
		var r := Rect2(h.x - wide / 2, h.y - step * said.size(), wide, step * said.size())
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
		if h.get("lit"):
			var c := Vector2(h.x, r.position.y - 13)
			draw_set_transform(c, 0, Vector2(1, 0.64))
			draw_circle(Vector2.ZERO, 18, Color(1, 0.87, 0.52, 0.35), true, -1, true)
			draw_circle(Vector2.ZERO, 15, Color("fff3c9"), true, -1, true)
			draw_set_transform(Vector2.ZERO)
			draw_colored_polygon(PackedVector2Array([c + Vector2(-3, 8), c + Vector2(4, 8), c + Vector2(0, 13)]), Color("fff3c9"))
			for i in 3:
				draw_circle(c + Vector2(i * 7 - 7, 0), 2, Color("5a3d17"), true, -1, true)
