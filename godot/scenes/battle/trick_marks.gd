## What a monster's trick looks like (js/castmarks.js, js/trickmarks.js): the bar over one that is casting, the stars
## round a dazed one, the marks over those a chant works on, the lit fuse, the knight's cover, the kobold's snare and
## the archers' red line.
class_name TrickMarks

const Tables := preload("res://rules/core/tables.gd")
const Tricks := preload("res://rules/battle/goblintricks.gd")


## Whether monster g has a sign to answer: its mark goes over everything else.
static func urgent(g: Dictionary) -> bool:
	return Fray.yes(g.get("cast")) or Fray.yes(g.get("fuse")) or Fray.yes(g.get("aim"))


## The boss's health (so much is left), wider than the others' and framed in gold.
static func boss_bar(x: Pen, g: Dictionary, left: float, p: Vector2, font: Font) -> void:
	var mini_boss := Fray.yes(g.get("mini"))
	var half := 42.0 if mini_boss else 29.0
	x.ink = Pen.hue("#0b0605")
	x.fill_rect(p.x - half - 2, p.y - 2, half * 2 + 4, 11)
	x.ink = Pen.hue("#e2392f")
	x.fill_rect(p.x - half, p.y, half * 2 * maxf(0, left / g.max), 7)
	x.line = Pen.hue("#ffcf5a")
	x.wide = 1.6
	x.stroke_rect(p.x - half - 2, p.y - 2, half * 2 + 4, 11)
	if mini_boss:
		x.words(Fray.kind_of(g).get("n", ""), p.x, p.y - 6 - 4.5 * Fray.writing, font, 13 * Fray.writing, Pen.hue("#ffde78" if Fray.num(g, "daze") > 0 else "#f3dfae"), 3.2, Pen.hue("rgba(12,9,6,.9)"))


## Over monster g: p is just above its head, keg where the powder goblin's keg stands on the screen.
static func over(x: Pen, g: Dictionary, p: Vector2, keg: Vector2) -> void:
	var t: float = Fray.R.t
	if g.get("cast"):
		# Fills from the left; full, the spell is done.
		var q := Fray.unit((t - g.cast.from) / (g.cast.end - g.cast.from))
		var y := p.y - 15
		x.ink = Pen.hue("rgba(10,4,18,.9)")
		x.fill_rect(p.x - 25, y - 2, 50, 12)
		x.ink = Pen.hue("#4b2a72")
		x.fill_rect(p.x - 23, y, 46, 8)
		x.ink = Pen.hue("#ff9ae0" if q > 0.7 else "#c07bff")
		x.fill_rect(p.x - 23, y, 46 * q, 8)
		x.line = Pen.hue("#f0dcff")
		x.wide = 1.5
		x.stroke_rect(p.x - 24, y - 1, 48, 10)
	if g.get("fuse"):
		# A dark ball with a rim that burns away: at nothing, it bursts.
		var circle: float = Tables.RAID.circle.time
		var q := Fray.unit((g.fuse.stop + circle - t) / (Tables.RAID.fuse.run + circle))
		var y := p.y - 10
		x.ink = Pen.hue("#1a0d08")
		x.ring(p.x, y, 9)
		x.fill()
		x.line = Pen.hue("#ff9a2e")
		x.wide = 3.5
		x.ring(p.x, y, 9, -PI / 2, -PI / 2 + q * TAU)
		x.stroke()
		x.ink = Pen.hue("#fff2b0")
		_star(x, p.x, y, 5)
	if Fray.num(g, "fury") > 0:
		x.line = Pen.hue("#ff5a3c")
		x.wide = 2.5
		for up: int in [0, 5]:
			var y := p.y - (8 + up + sin(Fray.clock() * 6))
			x.lines([Vector2(p.x - 6, y + 4), Vector2(p.x, y), Vector2(p.x + 6, y + 4)])
	if Fray.kind_of(g).get("trick") == "fuse":
		_sparks(x, g, keg)


## The stars that go round a dazed one's head (at p): those behind it smaller and dimmer.
static func dizzy(x: Pen, g: Dictionary, p: Vector2) -> void:
	var left := Fray.num(g, "daze")
	if left <= 0:
		return
	var was := x.alpha
	var big := 1.4 if g.get("boss") else 1.0
	for i in 4:
		var a := Fray.clock() * 4.6 + i * TAU / 4
		var near := 0.5 + 0.5 * sin(a)
		var at := p + Vector2(cos(a) * 21, sin(a) * 7.5 - 4) * big
		var r := lerpf(4.5, 7.5, near) * big
		x.alpha = lerpf(0.55, 1, near) * minf(1, left / 0.2)
		x.ink = Pen.hue("#5a3408")
		_star(x, at.x, at.y, r + 2)
		x.ink = Pen.hue("#ffe27a" if i % 2 else "#fff6c8")
		_star(x, at.x, at.y, r)
	x.alpha = was


static func _star(x: Pen, px: float, py: float, r: float) -> void:
	x.begin()
	for i in 10:
		var a := i * PI / 5 - PI / 2
		var d := r * 0.45 if i % 2 else r
		x.to(px + cos(a) * d, py + sin(a) * d)
	x.fill()


# A few lazy sparks before the fuse is lit, a shower of them after.
static func _sparks(x: Pen, g: Dictionary, at: Vector2) -> void:
	var lit := Fray.yes(g.get("fuse"))
	var n := 9 if lit else 2
	var now := Fray.clock() * (3.2 if lit else 1.1)
	for i in n:
		var turn := now + float(i) / n
		var age := fmod(turn, 1)
		var a := -PI / 2 + (Fray.scatter(floori(turn) * 13 + i, 91.7, 3.1, 24634.63) - 0.5) * 2.6
		var d := age * (20 if lit else 9)
		x.alpha = 1 - age
		x.ink = Pen.hue("#fff2b0" if i % 2 else "#ffa030")
		x.fill_rect(at.x + cos(a) * d - 1, at.y + sin(a) * d + age * age * 9 - 1, 2.4, 2.4)
	x.alpha = 1


## The light on a figure: violet while it casts, red under a chant, orange with its fuse lit.
static func glow(g: Dictionary) -> Vector3:
	if g.dead:
		return Vector3.ZERO
	var beat := 0.75 + 0.25 * sin(Fray.clock() * 9)
	if g.get("cast"):
		return Vector3(0.3, 0.1, 0.5) * beat
	if g.get("fuse"):
		return Vector3(0.45, 0.14, 0) * beat
	if g.get("aim"):
		return Vector3(0.34 * beat, 0.05 * beat, 0.02)
	if g.get("rage"):
		return Vector3(0.4 * beat, 0.05 * beat, 0.02)
	return Vector3(0.2, 0.02, 0.01) if Fray.num(g, "fury") > 0 else Vector3.ZERO


# ---------- on the ground ----------
## How wide a running powder goblin will burst.
static func fuse_ring(x: Pen, g: Dictionary) -> void:
	if not g.get("fuse") or g.get("windup"):
		return
	x.line = Pen.hue("rgba(255,140,60,.8)")
	x.wide = 2
	x.dash = [7.0, 6.0]
	x.ring(g.x, g.y, Tables.RAID.fuse.r)
	x.stroke()
	x.dash = []


static func floor(x: Pen) -> void:
	for s: Dictionary in Fray.list(Fray.R, "snares"):
		_snare(x, s)
	for g in Fray.up:
		if g.get("lay"):
			# While a kobold lays one: the ring closes round its feet.
			var snare: Dictionary = Tricks.TRICK.snare
			x.line = Pen.hue("#ffb45a")
			x.wide = 2.5
			x.ring(g.x, g.y, snare.r, -PI / 2, -PI / 2 + TAU * Fray.unit((Fray.R.t - g.lay.from) / snare.lay))
			x.stroke()
		if g.get("aim"):
			_line(x, g.aim)
		if g.get("guard") != null and g.get("aggro") and Fray.num(g, "daze") <= 0:
			_cover(x, g)


# The covered side: a steel arc before the knight, gone while it is dazed; it lights as it is struck.
static func _cover(x: Pen, g: Dictionary) -> void:
	var half: float = Tricks.TRICK.shield.arc / 2
	var rang: bool = Fray.R.t - Fray.num(g, "rangAt", -9) < 0.25
	for b: Array in [["rgba(6,12,20,.75)", 8], ["#ffffff" if rang else "#9cc4e4", 6 if rang else 4]]:
		x.line = Pen.hue(b[0])
		x.wide = b[1]
		x.ring(g.x, g.y, 21, g.guard - half, g.guard + half)
		x.stroke()


# A round iron jaw: a dark ring edged in orange, with teeth pointing in.
static func _snare(x: Pen, s: Dictionary) -> void:
	var left: float = s.end - Fray.R.t
	var ready: bool = Fray.R.t >= s.arm
	# (In its last seconds it blinks: nearly gone.)
	if Fray.moves and left < 1.5 and floori(left * 6) % 2:
		return
	x.ink = Pen.hue("rgba(48,24,6,.55)")
	x.line = Pen.hue("rgba(14,6,2,.85)")
	x.wide = 7
	x.ring(s.x, s.y, s.r)
	x.fill()
	x.stroke()
	x.line = Pen.hue("#ffb45a" if ready else "#8d7456")
	x.wide = 3
	x.stroke()
	x.ink = Pen.hue("#ffe2b0" if ready else "#b39c7c")
	x.begin()
	var mid := Vector2(s.x, s.y)
	for i in 12:
		var a := i / 12.0 * TAU
		var p: Vector2 = mid + Vector2.from_angle(a - 0.13) * (s.r - 1)
		x.move(p.x, p.y)
		p = mid + Vector2.from_angle(a + 0.13) * (s.r - 1)
		x.to(p.x, p.y)
		p = mid + Vector2.from_angle(a) * s.r * 0.55
		x.to(p.x, p.y)
	x.fill()


static func _strip(x: Pen, l: Dictionary, far: float, half: float) -> void:
	var way := Vector2.from_angle(l.a)
	var side := Vector2(-way.y, way.x) * half
	var from := Vector2(l.x, l.y)
	x.begin()
	for p: Vector2 in [from + side, from + way * far + side, from + way * far - side, from - side]:
		x.to(p.x, p.y)
	x.shut()


# The strip the shot will come down, filling from the archer's end.
static func _line(x: Pen, l: Dictionary) -> void:
	var w: float = l.get("wide", Tricks.TRICK.aim.wide)
	var t: float = Fray.R.t
	var q := Fray.unit((t - l.from) / (l.end - l.from))
	var last: bool = Fray.moves and l.end - t < 0.25
	x.ink = Pen.hue("rgba(58,6,6,.5)")
	_strip(x, l, l.far, w)
	x.fill()
	x.ink = Pen.hue("rgba(200,40,18,.55)")
	_strip(x, l, l.far * (q if Fray.moves else 1.0), w)
	x.fill()
	x.line = Pen.hue("#ffc27a" if last else "#f0502e")
	x.wide = 3.5 if last else 2.5
	_strip(x, l, l.far, w)
	x.stroke()
	# Whoever stands on it.
	x.line = Pen.hue("#ffdf9e")
	x.wide = 2
	var way := Vector2.from_angle(l.a)
	for u: Dictionary in Fray.R.units:
		var d := Vector2(u.x - l.x, u.y - l.y)
		if not u.dead and d.dot(way) > 0 and d.dot(way) < l.far and absf(d.cross(way)) < w + 9:
			x.ring(u.x, u.y, 15)
			x.stroke()
