## How a blow reads (js/hitfx.js, fxDraw in js/fx.js): the glint where it lands, a slash, claws or a bolt, dust where
## one falls, and the sparks.
class_name HitMarks


## A thin four-pointed glint: a short one for a hit, a long golden cross for a critical one.
static func glints(x: Pen, fx: Fx, scr: Callable) -> void:
	if not Fray.moves or not fx.glints:
		return
	var t: float = Fray.R.t
	fx.glints = fx.glints.filter(func(g: Dictionary) -> bool: return t - g.at < 0.13)
	for g in fx.glints:
		var q := Fray.unit((t - g.at) / 0.13)
		var p: Vector2 = scr.call(g.x, 0.75, g.y)
		var long: float = (25 if g.big else 12) * (0.55 + 0.45 * q)
		var wide: float = (2.8 if g.big else 1.7) * (1 - q)
		x.alpha = 1 - q * q
		x.ink = Pen.hue("#ffd98a" if g.big else "#fff0d2")
		x.begin()
		_spike(x, p, g.a + 0.75, long, wide)
		if g.big:
			_spike(x, p, g.a + 0.75 + PI / 2, long * 0.6, wide)
		x.fill()
	x.alpha = 1


# A long thin diamond lying along direction a.
static func _spike(x: Pen, p: Vector2, a: float, long: float, wide: float) -> void:
	var c := cos(a)
	var s := sin(a)
	x.move(p.x - c * long, p.y - s * long)
	x.to(p.x + s * wide, p.y - c * wide)
	x.to(p.x + c * long, p.y + s * long)
	x.to(p.x - s * wide, p.y + c * wide)


## A blade's crescent (left: 1 as it starts, 0 at its end), thick in the middle and sharp at both ends. cut: one of a
## tank's three swings: from their right, back from their left, the flat of the shield, which goes straight on, or the
## heavy one from over the head, the largest.
static func slash(x: Pen, p: Vector2, a: float, left: float, size := 1.0, cut := "") -> void:
	var q := 1 - Fray.unit(left) if Fray.moves else 0.5
	x.save()
	x.shift(p.x, p.y)
	x.stretch(size, size * 0.7)
	if cut == "over":
		x.turn(a)
		x.shift(-16 + q * 20, 0)
		x.stretch(1.5, 1.15)
	elif cut == "shield":
		x.turn(a)
		x.shift(-8 + q * 14, 0)
		x.stretch(0.7, 1.3)
	else:
		x.turn(a + 0.6 - q * 1.2 if cut == "right" else a - 0.5 + q * 0.9)
	x.alpha = 1 - q * 0.8
	x.ink = Pen.hue("#f3ead8")
	x.begin()
	x.arc(0, 0, 21, -1.15, 1.15)
	x.arc(-7, 0, 21.5, 0.96, -0.96, true)
	x.fill()
	x.restore()


## Three ragged gashes: a monster's claws, or a wound that will bleed.
static func claw(x: Pen, p: Vector2, left: float, size := 1.0, col := "#d8382b") -> void:
	var q := 1 - Fray.unit(left) if Fray.moves else 0.5
	x.save()
	x.shift(p.x, p.y)
	x.turn(0.95)
	x.stretch(size, size)
	x.alpha = 1 - q * 0.75
	x.ink = Pen.hue(col)
	x.begin()
	for i: int in [-1, 0, 1]:
		var y := i * 5.5
		var from := -12.0 + absf(i) * 3
		x.move(from, y)
		x.to(from + 10, y - 1.7)
		x.to(from + 22 * minf(1, 0.55 + q), y + 1)
		x.to(from + 10, y + 1.7)
	x.fill()
	x.restore()


## Dust where someone falls or vanishes: low, soft clouds that roll apart. left: seconds still to go.
static func dust(x: Pen, p: Vector2, left: float, size := 1.0) -> void:
	var q := 1 - Fray.unit(left / 0.6) if Fray.moves else 0.4
	if q >= 1:
		return
	x.alpha = 1 - q
	for i in 4:
		var a := i * 1.57 + 0.5
		var r := (7 + 8 * q + Fray.scatter(i) * 4) * size
		var c := p + Vector2(cos(a) * (4 + 15 * q), sin(a) * (2 + 6 * q) - 5 * q) * size
		x.soft = Pen.sunny(c.x, c.y, r, [[0.0, Pen.hue("rgba(122,108,94,.42)")], [1.0, Pen.hue("rgba(92,80,70,0)")]])
		x.fill_rect(c.x - r, c.y - r, r * 2, r * 2)
	x.soft = {}
	x.alpha = 1


## A spell in flight: a soft glow round a bright core; lightning is jagged.
static func bolt(x: Pen, a: Vector2, b: Vector2, col: String) -> void:
	var points := [a]
	if col == "#ffe14d":
		var d := b - a
		var n := floorf(Fray.R.t * 24) if Fray.moves else 0.0
		for i in range(1, 4):
			var off := (Fray.scatter(n + i * 7) - 0.5) * 0.7
			points.append(a + d * i / 4 + Vector2(-d.y, d.x) * off)
	points.append(b)
	x.round_ends = true
	x.line = Pen.hue(col)
	x.alpha = 0.6
	x.wide = 7
	x.lines(points)
	x.alpha = 1
	x.line = Pen.hue("#fff6e2")
	x.wide = 2
	x.lines(points)
	x.round_ends = false


## Sparks and blood: each is a streak along its flight, then a speck.
static func sparks(x: Pen, fx: Fx, scr: Callable, size: float) -> void:
	for p in fx.parts:
		var left: float = 1 - p.t / p.life
		if left <= 0:
			continue
		var q: Vector2 = scr.call(p.x, 0.55, p.y)
		x.alpha = minf(1, left * 1.6)
		x.ink = p.c
		if left < 0.55:
			# Slowed down, it is only a speck.
			var s: float = p.s * 0.8 * size
			x.fill_rect(q.x - s / 2, q.y - s / 2, s, s)
			continue
		var v := Vector2(p.vx, p.vy)
		var long: float = p.s * (0.6 + v.length() * 0.013) * size
		var wide: float = p.s * 0.7 * size
		x.at = Transform2D(v.angle(), q)
		x.fill_rect(-long, -wide / 2, long, wide)
		x.at = Transform2D.IDENTITY
	x.alpha = 1
