## Damage numbers, which keep clear of each other (js/hitnumbers.js).
class_name Numbers

static var _spots := {}  # the place each number took when it first showed, which it keeps (by Fray.id)


static func draw(x: Pen, scr: Callable, size: float, font: Font, heavy: Font, crowd: bool, fx: Fx) -> void:
	var list: Array = Fray.R.txt
	if not list:
		_spots.clear()
		return
	var taken: Array[Rect2] = []
	for t: Dictionary in list:
		# (A blow that is still on its way has no number yet.)
		var late := fx.late(t)
		if late == INF:
			continue
		var big := Fray.yes(t.get("big"))
		# In a crowd the plain blows and the wounds are small and faint: what your champions lose and gain, and the
		# heavy blows, are what to look at.
		var wounds: bool = t.col == "#ff4d5e"
		var minor: bool = crowd and (wounds or t.col == "#fff")
		var px := size * (0.8 if minor else ((1.15 if crowd else 1.35) if big else (0.88 if wounds else 1.0)))
		# Crits pop in large, then settle.
		px *= 1 + maxf(0, t.t + late - 0.62) * 2.2 if big and Fray.moves else 1.0
		var f := heavy if big else font
		var whole := Vector2(f.get_string_size(t.s, HORIZONTAL_ALIGNMENT_LEFT, -1, 32).x * px / 32 + px * 0.5, px * 1.5)
		var id := Fray.id(t)
		var own: Variant = _spots.get(id)
		var p: Vector2 = scr.call(t.x, 1.3, t.y if Fray.moves or not own else own[1])
		if not own:
			own = [_free(p, whole, size, taken), t.y]
			_spots[id] = own
		var at: Vector2 = p + own[0]
		taken.append(Rect2(at, whole))
		x.alpha = minf(1, t.t * 2.5) * (0.5 if minor else 1.0)
		x.words(t.s, at.x, at.y, f, px, Pen.hue(t.col), px * 0.24, Pen.hue("rgba(8,5,4,.9)"))
	x.alpha = 1


# Where a number may go when its place is taken: to either side, then in rows above.
static func _free(p: Vector2, whole: Vector2, size: float, taken: Array[Rect2]) -> Vector2:
	for row in 4:
		for k: int in [0, 1, -1, 2, -2]:
			var off := Vector2(k * 1.7, row * -1.1) * size
			if not taken.any(func(o: Rect2) -> bool:
				var d := (o.position - p - off).abs()
				return d.x < (o.size.x + whole.x) * 0.44 and d.y < (o.size.y + whole.y) * 0.32):
				return off
	var i := taken.size() % 20
	return Vector2([0, 1, -1, 2, -2][i % 5] * 1.7, floori(i / 5.0) * -1.1) * size
