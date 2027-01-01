## What a blow leaves on the ground (js/groundmarks.js): the warning before a heavy one and its cracks after, each
## skill's own mark, and what falls on it.
class_name GroundMarks

const Tables := preload("res://rules/core/tables.gd")

const SLAM := 0.9
const LAST := {cleave = 0.3, volley = 0.4, rend = 0.4, spell = 0.45}
## The colour of each skill an enhancer or sabotager casts, so that they can be told apart.
const CAST := {
	"Vigor": "#9fc4ff", "Fury": "#e8553a", "Haste": "#e9f0a0", "Ward": "#7fb2d8", "Focus": "#ffd34d", "Edge": "#f2efe6", "Pierce": "#e39a4a",
	"War Banner": "#ffb03a", "Snare": "#c79bff", "Slow": "#8fd0f0", "Hex": "#b06be0", "Silence": "#8b93b8", "Wither": "#9aa84a",
}


# Cracks running out from the middle: n of them, as far as r, each narrowing to a point.
static func _cracks(x: Pen, f: Dictionary, n: int, r: float, wide: float) -> void:
	x.begin()
	for i in n:
		var a: float = float(i) / n * TAU + Fray.scatter(i + f.x) * 0.45
		var long: float = r * (0.55 + Fray.scatter(i * 3 + f.y) * 0.45)
		var c := cos(a)
		var s := sin(a)
		x.move(f.x + c * long * 0.12, f.y + s * long * 0.12)
		for step: Array in [[0, 1], [1, 1], [2, 1], [3, 1], [2, -1], [1, -1], [0, -1]]:
			var k: int = step[0]
			var d: float = long * [0.12, 0.42, 0.7, 1.0][k]
			var side: float = (Fray.scatter(i * 5 + k) - 0.5) * r * 0.2 if k else 0.0
			var off: float = side + step[1] * wide * (3 - k) / 3
			x.to(f.x + c * d - s * off, f.y + s * d + c * off)
	x.fill()


## Scorched ground that fills from the middle and is full as the blow lands. (With Animations off: filled from the
## start, a rim that closes tells the time.)
static func danger(x: Pen, z: Dictionary) -> void:
	var left := maxf(0, z.end - Fray.R.t)
	var q := Fray.unit(1 - left / Tables.RAID.circle.time)
	x.ink = Pen.hue("rgba(58,6,6,.62)")
	_disc(x, z, z.radius)
	x.fill()
	x.ink = Pen.hue("rgba(176,36,16,.52)")
	_disc(x, z, z.radius * q if Fray.moves else z.radius - 5)
	x.fill()
	x.line = Pen.hue("rgba(16,3,3,.75)")
	x.wide = 6
	_disc(x, z, z.radius)
	x.stroke()
	var last := Fray.moves and left < 0.3
	x.line = Pen.hue("#ffc27a" if last else "#f0502e")
	x.wide = 3.5 if last else 2.5
	x.stroke()
	if Fray.moves:
		return
	x.line = Pen.hue("#ffdf9e")
	var half: Variant = z.get("half")
	var from: float = (half if half != null else 0.0) - PI / 2
	x.ring(z.x, z.y, z.radius - 5, from, from + (TAU if half == null else PI) * q)
	x.stroke()


# (A half circle, the warchief's sweep: closed along its straight side.)
static func _disc(x: Pen, z: Dictionary, r: float) -> void:
	if z.get("half") == null:
		x.ring(z.x, z.y, r)
		return
	x.ring(z.x, z.y, r, z.half - PI / 2, z.half + PI / 2)
	x.shut()


## Where heavy blows have just landed: the broken ground, and a wave running out from it.
static func slams(x: Pen, fx: Fx) -> void:
	# (Forgotten once they are over, whoever draws them: the list grew by one with every heavy blow of a fight
	# while the effects drew them, or with Animations off.)
	var t: float = Fray.R.t
	fx.slams = fx.slams.filter(func(s: Dictionary) -> bool: return t - s.at < SLAM)
	if not Fray.moves or not fx.slams or Effects.lines("g:blow", "hit") != null:
		return
	for s in fx.slams:
		var age: float = t - s.at
		var q := Fray.unit(age / 0.28)
		x.alpha = 1 - pow(Fray.unit(age / SLAM), 2)
		x.ink = Pen.hue("rgba(12,6,5,.88)")
		_cracks(x, s, 11, s.r * (0.7 + 0.5 * q), 3.4)
		x.ink = Pen.hue("#ff8a3a")
		x.alpha = 1 - Fray.unit(age / 0.45)
		_cracks(x, s, 11, s.r * (0.7 + 0.5 * q), 1.3)
		if q < 1:
			x.alpha = 1 - q
			x.line = Pen.hue("#f7c48a")
			x.wide = 5 * (1 - q) + 1
			x.ring(s.x, s.y, s.r * (0.5 + 0.75 * q))
			x.stroke()
	x.alpha = 1


# How far mark f is through its time.
static func _through(f: Dictionary, still: float) -> float:
	return 1 - Fray.unit(f.t / LAST.get(f.get("as"), 0.6)) if Fray.moves else still


## A skill's mark on the floor (f.as says which; a plain ring for all others), f.t seconds before it is gone.
static func ring(x: Pen, f: Dictionary) -> void:
	if ClassMarks.draw(x, f):
		return
	var q := _through(f, 0.4)
	var grow := 1 - pow(1 - q, 3)
	var what: String = f["as"] if f.get("as") else ""
	var hue: String = CAST.get(what, f.col)
	x.line = Pen.hue(hue)
	x.alpha = minf(1, (1 - q) * 1.6)
	x.wide = 3
	if what == "cleave":
		# Two blades going round, each trailing away to nothing.
		for k in 2:
			var a := q * 5 + k * PI
			for blade: Array in [["#b8402e", 0.26], ["#ffe2c4", 0.1]]:
				x.ink = Pen.hue(blade[0])
				x.begin()
				x.arc(f.x, f.y, f.r, a - 1.7, a)
				for i in 9:
					var b := a - 1.7 * i / 8
					var r: float = f.r * (1 - blade[1] * sin(PI * pow(0.12 + 0.88 * (1 - i / 8.0), 2)))
					x.to(f.x + cos(b) * r, f.y + sin(b) * r)
				x.fill()
	elif what == "volley":
		# (the arrows themselves: fall)
		x.wide = 2
		x.ring(f.x, f.y, f.r)
		x.stroke()
	elif what == "taunt":
		# A shout: broken waves, one behind the other.
		for i in 3:
			var r: float = f.r * (grow - i * 0.13)
			if r < 12:
				continue
			x.wide = 4 - i
			for s in 6:
				x.ring(f.x, f.y, r, s * 1.047 + i * 0.2, s * 1.047 + i * 0.2 + 0.62)
				x.stroke()
	elif what == "spell":
		_spell(x, f, q, grow)
	elif what and f.get("foe"):
		# A curse closes in, thorns pointing inward.
		var r: float = f.r * (1 - 0.45 * grow)
		x.wide = 2.5
		x.ring(f.x, f.y, r)
		x.stroke()
		x.begin()
		for i in 12:
			var a := i / 12.0 * TAU - q * 0.6
			x.move(f.x + cos(a - 0.07) * r, f.y + sin(a - 0.07) * r)
			x.to(f.x + cos(a) * r * 0.8, f.y + sin(a) * r * 0.8)
			x.to(f.x + cos(a + 0.07) * r, f.y + sin(a + 0.07) * r)
		x.stroke()
	elif CAST.has(what):
		# A blessing opens out, with small stones of light set round it.
		var r: float = f.r * (0.35 + 0.65 * grow)
		x.wide = 2
		x.ring(f.x, f.y, r)
		x.stroke()
		x.ink = Pen.hue(hue)
		x.begin()
		for i in 8:
			var a := i / 8.0 * TAU + q * 0.4
			for c: Array in [[0.0, 1.07], [0.045, 1.0], [0.0, 0.86], [-0.045, 1.0]]:
				var at := Vector2(f.x + cos(a + c[0]) * r * c[1], f.y + sin(a + c[0]) * r * c[1])
				if c[1] > 1:
					x.move(at.x, at.y)
				else:
					x.to(at.x, at.y)
		x.fill()
	elif what != "rend":
		x.ring(f.x, f.y, f.r * (1.2 - f.t if Fray.moves else 1.0))
		x.stroke()
	x.alpha = 1


# Where a mage's spell strikes, by element.
static func _spell(x: Pen, f: Dictionary, q: float, grow: float) -> void:
	var r: float = f.r * (0.45 + 0.55 * grow)
	var at := Vector2(f.x, f.y)
	match f.get("el"):
		"earth":
			x.ink = Pen.hue("rgba(16,10,7,.9)")
			_cracks(x, f, 11, r * 1.15, 4.5)
			x.ink = Pen.hue(f.col)
			_cracks(x, f, 11, r * 1.05, 1.8)
		"water":
			# Shards of ice standing out from the middle.
			x.ink = Pen.hue("rgba(190,232,255,.55)")
			x.wide = 1.5
			x.begin()
			for i in 9:
				var a := i / 9.0 * TAU + Fray.scatter(i) * 0.4
				var far := r * (0.8 + Fray.scatter(i + 4) * 0.35)
				for c: Array in [[-0.16, r * 0.42], [0.0, far], [0.16, r * 0.42]]:
					var p: Vector2 = at + Vector2.from_angle(a + c[0]) * c[1]
					if c[0] < 0:
						x.move(p.x, p.y)
					else:
						x.to(p.x, p.y)
			x.fill()
			x.stroke()
		"wind":
			for i in 6:
				var a := q * 4 + i * 2.1
				x.wide = 3 - i * 0.35
				x.ring(f.x, f.y, r * (1 - i * 0.14), a, a + 1.7)
				x.stroke()
		"lightning":
			x.wide = 2
			var n := floorf(Fray.R.t * 20) if Fray.moves else 0.0
			x.begin()
			for i in 6:
				var a := i / 6.0 * TAU + Fray.scatter(n + i)
				x.move(f.x, f.y)
				x.to(f.x + cos(a + 0.35) * r * 0.5, f.y + sin(a + 0.35) * r * 0.5)
				x.to(f.x + cos(a) * r, f.y + sin(a) * r)
			x.stroke()
		_:
			# Fire (the flames themselves: fall): scorched ground with a glowing edge.
			x.ink = Pen.hue("rgba(30,8,4,.5)")
			x.ring(f.x, f.y, r)
			x.fill()
			x.stroke()


## What stands or falls over a skill's mark: a volley's arrows, flames, the gashes of a deep wound.
static func fall(x: Pen, f: Dictionary, scr: Callable) -> void:
	if ClassOver.draw(x, f, scr):
		return
	var q := _through(f, 0.5)
	var what: Variant = f.get("as")
	if what == "rend":
		var p: Vector2 = scr.call(f.x, 0.7, f.y)
		HitMarks.claw(x, p, 1 - q, 1.25, "#8f1420")
	elif what == "volley":
		x.line = Pen.hue("#e8dcc0")
		x.round_ends = true
		x.wide = 2
		var n := mini(16, roundi(f.r / 5.5))
		x.alpha = minf(1, (1 - q) * 3)
		for i in n:
			# Each falls in its own moment, then stands in the ground.
			var down := Fray.unit((q - Fray.scatter(i) * 0.45) / 0.3)
			if not down:
				continue
			var r: float = f.r * 0.9 * sqrt((i + 0.5) / n)
			var g := Vector2(f.x, f.y) + Vector2.from_angle(i * 2.4) * r
			var h := (1 - down) * 3
			x.lines([scr.call(g.x - h * 5, h, g.y), scr.call(g.x - h * 5 - 5, h + 0.6, g.y)])
		x.round_ends = false
		x.alpha = 1
	elif what == "spell" and f.get("el") == "fire":
		var n := mini(14, roundi(f.r / 6))
		x.alpha = minf(1, (1 - q) * 1.4) * 0.85
		for k in 2:
			x.ink = Pen.hue("#ffc25a" if k else "#d9481a")
			x.begin()
			for i in n:
				var r: float = f.r * sqrt((i + 0.5) / n) * (0.6 + 0.4 * q)
				var g := Vector2(f.x, f.y) + Vector2.from_angle(i * 2.4) * r
				var high := (0.5 + Fray.scatter(i) * 0.7) * sin(minf(1, q * 1.3 + 0.15) * PI)
				tongue(x, scr.call(g.x, 0, g.y), scr.call(g.x + 3, maxf(0.05, high) * (0.55 if k else 1.0), g.y), 3.5 if k else 7.0)
			x.fill()
		x.alpha = 1


## A tongue of fire: round at the foot, licking to one side.
static func tongue(x: Pen, foot: Vector2, top: Vector2, w: float, lick := 1.7) -> void:
	var up := foot.y - top.y
	x.move(foot.x, foot.y + w * 0.4)
	x.bend(foot.x - w * 1.5, foot.y - up * 0.3, top.x, top.y)
	x.bend(foot.x + w * lick, foot.y - up * 0.35, foot.x, foot.y + w * 0.4)
