## Healing (js/healcast.js): the prayer's gesture, the track that fills on the ground as it is spoken, and the bloom
## where it lands.
class_name HealMarks

static var _done := {}  # by Fray.id: the last spell each healer finished


## The rules' signal that a spell was finished (never a periodic tick or an interrupted prayer).
static func heard(u: Dictionary, target: Variant) -> void:
	if Fray.moves:
		_done[Fray.id(u)] = {at = Fray.R.t, target = target, cast = u.get("cast")}


## How a healer holds themself: which spell (id), or nothing.
static func pose(u: Dictionary) -> Dictionary:
	if u.dead or u.get("beh") != "healer" or not Fray.moves:
		return {}
	var cast: Variant = u.get("cast")
	if cast:
		return {id = cast}
	var last: Variant = _done.get(u.get("vid"))
	if not last:
		return {}
	var age: float = Fray.R.t - last.at
	if age >= 0.55 or age < 0:
		_done.erase(u.vid)
		return {}
	return {id = last.cast if last.cast else last}


## Seconds since their last prayer was heard, while they still hold themself after it (else 9).
static func since(u: Dictionary) -> float:
	return Fray.R.t - _done[u.vid].at if not u.get("cast") and _done.has(u.get("vid")) else 9.0


## A fine track fills as the prayer is spoken, outside the gold selection marker.
static func cast_ring(x: Pen, u: Dictionary) -> void:
	x.wide = 2
	x.line = Pen.hue("rgba(94,242,176,.36)")
	x.ring(u.x, u.y, 25)
	x.stroke()
	var end: float = -PI / 2 + TAU * (1 - u.cast.left / u.cast.full)
	x.line = Pen.hue("#aeffcc")
	x.ring(u.x, u.y, 25, -PI / 2, end)
	x.stroke()
	if Fray.moves:
		x.save()
		x.shift(u.x + 25 * cos(end), u.y + 25 * sin(end))
		x.turn(end + PI / 4)
		x.ink = Pen.hue("#ffe69d")
		x.fill_rect(-2.5, -2.5, 5, 5)
		x.restore()


## A green bloom with an ivory cross and rising gold flecks.
static func bloom(x: Pen, p: Vector2, left: float) -> void:
	var gone := 1 - left / 0.6 if Fray.moves else 0.0
	x.save()
	x.shift(p.x, p.y)
	if Fray.moves:
		x.alpha *= minf(1, left / 0.24)
		var r := 20 + 12 * gone
		x.soft = Pen.sunny(0, 0, r, [[0.0, Pen.hue("rgba(168,255,204,.47)")], [0.55, Pen.hue("rgba(65,245,164,.26)")], [1.0, Pen.hue("rgba(65,245,164,0)")]])
		x.fill_rect(-r, -r, r * 2, r * 2)
		x.soft = {}
		for i in 5:
			var a := i * PI * 0.4 + gone
			x.save()
			x.shift(cos(a) * r * 0.72, sin(a) * 9 - gone * 20)
			x.turn(PI / 4)
			x.ink = Pen.hue("#fff2a6" if i % 2 else "#a8ffdb")
			x.fill_rect(-1.5, -1.5, 3, 3)
			x.restore()
	x.shift(13, -4 - gone * 17)
	x.ink = Pen.hue("#116546")
	x.fill_rect(-7, -3, 14, 6)
	x.fill_rect(-3, -7, 6, 14)
	x.ink = Pen.hue("#dcffe1")
	x.fill_rect(-6, -2, 12, 4)
	x.fill_rect(-2, -6, 4, 12)
	x.restore()
