## A blue ring under what is close enough to use, and its name over it (nearMark in js/nearby.js).
class_name NearMark


## near: x, y, r, name (none for a person: theirs is over them already). scr: where x, how high, y is on the screen.
static func draw(x: Pen, near: Dictionary, scr: Callable, font: Font, time: float) -> void:
	var c: Vector2 = scr.call(near.x, 0, near.y)
	var r := maxf(10, c.distance_to(scr.call(near.x + near.r, 0, near.y)))
	var pulse := 0.75 + 0.25 * sin(time * 1000 / 220) if Fray.moves else 1.0
	x.begin()
	x.oval(c.x, c.y, r, r * 0.55)
	for w: Array in [[11.0, 0.1], [7.0, 0.15], [3.0, pulse]]:
		x.wide = w[0]
		x.line = Color(Pen.hue("#78beff" if w[0] == 3.0 else "#6fb6ff"), w[1])
		x.stroke()
	if not near.get("name"):
		return
	var top: Vector2 = scr.call(near.x, 1.4, near.y) - Vector2(0, 13)
	var wide := font.get_string_size(near.name, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x + 14
	x.ink = Pen.hue("rgba(10,8,6,.75)")
	x.fill_rect(top.x - wide / 2, top.y - 9, wide, 18)
	x.words(near.name, top.x, top.y, font, 12, Color.WHITE)
