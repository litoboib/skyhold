## Each class's own skills on the floor, and the signs on whoever is gritting their teeth or weakened
## (js/classskillsfx.js, js/classskillskit.js). What stands or flies over the marks: ClassOver.
class_name ClassMarks

const KNOWN := ["spin", "rush", "grit", "finish", "pin", "line", "rain", "burn", "hands", "blink", "repel", "raise", "bones", "touch", "cleanse"]


## How far a mark is through its time, 0 to 1 (Animations off: as it looks in the middle).
static func through(f: Dictionary) -> float:
	return 1 - Fray.unit(f.t / f.full) if Fray.moves else 0.4


## Strong at once, and gone softly in its last quarter second.
static func fade(f: Dictionary) -> float:
	return minf(1, f.t * 4)


## Where the mark is: with whoever wears it.
static func place(f: Dictionary) -> Vector2:
	return Vector2(f.on.x, f.on.y) if f.get("on") else Vector2(f.x, f.y)


static func scatter(n: float) -> float:
	return Fray.scatter(n, 53.3, 7.9, 31415.93)


## n points round p, each joined from the distance a to the distance b, turned by lean.
static func spokes(x: Pen, p: Vector2, n: int, a: float, b: float, turn := 0.0, lean := 0.0) -> void:
	x.begin()
	for i in n:
		var c := turn + float(i) / n * TAU
		x.move(p.x + cos(c) * a, p.y + sin(c) * a)
		x.to(p.x + cos(c + lean) * b, p.y + sin(c + lean) * b)
	x.stroke()


## A long blade of light from one spot to another, w wide at its head.
static func streak(x: Pen, a: Vector2, b: Vector2, w: float) -> void:
	var s := (b - a).normalized().orthogonal() * w
	x.begin()
	x.move(a.x, a.y)
	x.to(b.x + s.x, b.y + s.y)
	x.to(b.x - s.x, b.y - s.y)
	x.fill()


## Lines drawn twice: a dark edge first, so that they show on any ground.
static func inked(x: Pen, col: String, wide: float, draw_it: Callable) -> void:
	x.line = Pen.hue("rgba(12,8,6,.8)")
	x.wide = wide + 2.5
	draw_it.call()
	x.line = Pen.hue(col)
	x.wide = wide
	draw_it.call()


## Whether mark f is ground a champion's skill lies on for a while: it goes under what warns of a blow.
static func underfoot(f: Dictionary) -> bool:
	return f.k == "ring" and Fray.yes(f.get("full")) and f.get("as") in ["rain", "burn", "hands"]


## Draws a class skill's mark on the floor; false if this is not one.
static func draw(x: Pen, f: Dictionary) -> bool:
	if not f.get("full") or f.get("as") not in KNOWN:
		return false
	if f.get("on") and f.on.dead:
		return true
	x.alpha = fade(f)
	x.round_ends = true
	_floor(x, f, place(f), through(f))
	x.round_ends = false
	x.alpha = 1
	return true


static func _hoop(x: Pen, p: Vector2, r: float, from := 0.0, till := TAU) -> void:
	x.ring(p.x, p.y, r, from, till)
	x.stroke()


static func _disc(x: Pen, p: Vector2, r: float, col: String) -> void:
	x.ink = Pen.hue(col)
	x.ring(p.x, p.y, r)
	x.fill()


static func _floor(x: Pen, f: Dictionary, p: Vector2, q: float) -> void:
	var clock := Fray.clock()
	var r := Fray.num(f, "r")
	var far := Vector2(Fray.num(f, "x2"), Fray.num(f, "y2"))
	match f["as"]:
		"spin":  # Whirlwind: three blades of fire-lit steel, round and round with the Brawler.
			for k in 3:
				var a := clock * 11 + k * TAU / 3
				for b: Array in [["rgba(214,92,40,.75)", 9, 1.5], ["#ffe6bd", 3.5, 0.9]]:
					x.line = Pen.hue(b[0])
					x.wide = b[1]
					_hoop(x, p, r - 5, a - b[2], a)
		"rush":  # Shoulder Charge: the ground torn up behind them, and the blow's star.
			x.ink = Pen.hue("rgba(60,38,22,.7)")
			streak(x, far, p, 13)
			x.ink = Pen.hue("rgba(255,196,120,.75)")
			streak(x, far, p, 5)
			x.line = Pen.hue("#ffd9a0")
			x.wide = 4
			spokes(x, p, 9, r * (0.5 + q), r * (0.9 + 1.1 * q), 0.2)
		"grit":  # Grit: heavy plates closing round their feet.
			x.line = Pen.hue("#ffb45a")
			x.wide = 6
			for k in 4:
				_hoop(x, p, r * (1.7 - 0.8 * minf(1, q * 2)), k * 1.571 + 0.25, k * 1.571 + 1.32)
		"finish":
			if f.get("sure"):
				x.line = Pen.hue("rgba(190,20,30,.85)")
				x.wide = 4
				_hoop(x, p, r * (0.7 + q))
		"pin":  # Pinning Arrow: cracks round the nailed foot, and a rim that empties as it comes loose.
			x.line = Pen.hue("rgba(20,12,8,.8)")
			x.wide = 3
			spokes(x, p, 7, 6, r, 0.3, 0.25)
			x.line = Pen.hue("#ffe9a8")
			_hoop(x, p, r, -PI / 2, -PI / 2 + TAU * Fray.unit(f.t / f.full))
		"line":  # Long Shot: the lane the arrow cuts.
			x.ink = Color(Pen.hue("#ffd682"), 0.42 * (1 - q))
			streak(x, far, p, r)
			streak(x, p, far, r)
			x.line = Pen.hue("#fff3cf")
			x.wide = 3 * (1 - q) + 0.5
			x.lines([p, far])
		"rain":  # Barrage: the ground it falls on.
			_disc(x, p, r, "rgba(40,28,14,.38)")
			x.line = Pen.hue("#e8c884")
			x.wide = 2.5
			x.dash = [10.0, 7.0]
			_hoop(x, p, r)
			x.dash = []
		"burn":  # Fireball's ground, burning on.
			_disc(x, p, r, "rgba(34,10,4,.6)")
			x.ink = Color(Pen.hue("#e85416"), 0.24 + 0.08 * sin(clock * 9))
			x.ring(p.x, p.y, r * 0.86)
			x.fill()
			x.line = Pen.hue("#ff8a2c")
			x.wide = 2.5
			_hoop(x, p, r)
		"hands":  # Grave Hands: turned earth, with a sick green light in it.
			_disc(x, p, r, "rgba(16,22,12,.66)")
			x.line = Pen.hue("#86b85c")
			x.wide = 2.5
			_hoop(x, p, r)
			x.line = Pen.hue("rgba(134,184,92,.4)")
			spokes(x, p, 11, r * 0.3, r * 0.9, 0.4, 0.3)
		"blink":  # Blink: a ring that shuts where they were, one that opens where they are.
			x.line = Pen.hue("#cfd8ff")
			x.wide = 3
			_hoop(x, p, r * (1 - q))
			_hoop(x, far, r * (0.3 + q))
			x.wide = 2
			spokes(x, far, 8, r * (0.6 + q * 0.6), r * (0.8 + q))
		"repel":  # Repel: a wave running outward, arrowheads on its front.
			var at := r * (0.25 + 0.85 * (1 - pow(1 - q, 2)))
			x.line = Pen.hue(f.col)
			x.wide = 6 * (1 - q) + 2
			_hoop(x, p, at)
			x.wide = 3
			x.begin()
			for i in 10:
				var a := i / 10.0 * TAU
				x.move(p.x + cos(a - 0.13) * at * 0.86, p.y + sin(a - 0.13) * at * 0.86)
				x.to(p.x + cos(a) * at * 1.1, p.y + sin(a) * at * 1.1)
				x.to(p.x + cos(a + 0.13) * at * 0.86, p.y + sin(a + 0.13) * at * 0.86)
			x.stroke()
		"raise":  # Raise: a green seal over the grave.
			x.line = Pen.hue("#8dff8a")
			x.wide = 3
			_hoop(x, p, r)
			x.wide = 2
			spokes(x, p, 5, r, r, q * 2, TAU * 0.4)
		"bones":  # Bone Burst: a pale shock running out.
			var at := r * (0.2 + 0.8 * (1 - pow(1 - q, 3)))
			x.ink = Color(Pen.hue("#dee8be"), 0.35 * (1 - q))
			x.ring(p.x, p.y, at)
			x.fill()
			x.line = Pen.hue("#e9e2c0")
			x.wide = 5 * (1 - q) + 1
			_hoop(x, p, at)
		"touch":  # Wither Touch: thorns closing on one monster.
			x.line = Pen.hue(f.col)
			x.wide = 3
			var at := r * (1.5 - 0.6 * q)
			_hoop(x, p, at)
			spokes(x, p, 9, at, at * 0.6, -q, 0.2)
		"cleanse":  # Cleanse: clean water running off them.
			x.line = Pen.hue(f.col)
			for k: Array in [[0.5, 3], [0.9, 1.5]]:
				x.wide = k[1]
				_hoop(x, p, r * (k[0] + q * 0.6))


## Plates of amber round a champion under Grit, and arrows sinking over a monster made weaker. bar: the health bar's
## left end (Vector2.INF: none shows); mid: the middle of the body.
static func body(x: Pen, o: Dictionary, bar: Vector2, mid: Vector2) -> void:
	var grit := Fray.num(o, "grit")
	if grit > 0 and not Effects.wears("grit"):
		x.alpha = minf(1, grit * 3)
		for b: Array in [["rgba(30,14,4,.8)", 7], ["#ffb45a", 4]]:
			x.line = Pen.hue(b[0])
			x.wide = b[1]
			for k in 4:
				var a := Fray.clock() * 1.2 + k * TAU / 4
				_hoop(x, mid, 23, a, a + 1.05)
		x.alpha = 1
	if Fray.num(o, "feeble") > 0:
		var at := bar - Vector2(10, 0) if bar != Vector2.INF else mid - Vector2(24, 18)
		inked(x, "#c3d06a", 2.4, func() -> void:
			for k in [0, 6]:
				var y: float = at.y + k - 4 + sin(Fray.clock() * 5) * 1.5
				x.lines([Vector2(at.x - 5, y), Vector2(at.x, y + 5), Vector2(at.x + 5, y)]))
