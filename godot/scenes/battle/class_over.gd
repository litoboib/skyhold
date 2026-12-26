## What stands or flies over the marks of each class's own skills (js/classskillsover.js): blades, arrows, bones,
## hands. scr: where a spot of the level (and a height above it) is on the screen.
class_name ClassOver


## The same over the floor as ClassMarks.draw; false if this is not one.
static func draw(x: Pen, f: Dictionary, scr: Callable) -> bool:
	if not f.get("full") or f.get("as") not in ClassMarks.KNOWN:
		return false
	if f.get("on") and f.on.dead:
		return true
	x.alpha = ClassMarks.fade(f)
	x.round_ends = true
	_over(x, f, scr, ClassMarks.through(f))
	x.round_ends = false
	x.alpha = 1
	return true


# The i-th of n spots spread evenly inside a mark.
static func _spot(f: Dictionary, i: int, n: int, part := 0.88) -> Vector2:
	return Vector2(f.x, f.y) + Vector2.from_angle(i * 2.4) * f.r * part * sqrt((i + 0.5) / n)


static func _over(x: Pen, f: Dictionary, scr: Callable, q: float) -> void:
	var clock := Fray.clock()
	var here := ClassMarks.place(f)
	var from := Vector2(f.x, f.y)
	var till := Vector2(Fray.num(f, "x2"), Fray.num(f, "y2"))
	match f["as"]:
		"spin":  # The blade itself, at the height of the arm that swings it.
			for b: Array in [["rgba(255,150,70,.6)", 7, 0.62], ["#fff4dc", 2.5, 0.72]]:
				x.line = Pen.hue(b[0])
				x.wide = b[1]
				for half: float in [0.0, PI]:
					var points := []
					for i in 10:
						var a := clock * 11 + half - i * 0.17
						points.append(scr.call(here.x + cos(a) * 34, b[2], here.y + sin(a) * 34))
					x.lines(points)
		"finish":  # Two cuts crossing: long and red when it was the end.
			var sure := Fray.yes(f.get("sure"))
			var p: Vector2 = scr.call(f.x, 0.75, f.y)
			var long := (34.0 if sure else 17.0) * (0.6 + 0.4 * minf(1, q * 3))
			for k: Array in [[1.0, "#d8202c" if sure else "#c9c2b4"], [0.6, "#fff2e0"]]:
				x.ink = Pen.hue(k[1])
				for a: float in [-0.75, 0.75 + PI / 2 + 0.8]:
					var c := cos(a) * long
					var s := sin(a) * long
					var w: float = (6 if sure else 3) * k[0] * (1 - q * 0.6)
					x.begin()
					x.move(p.x - c, p.y - s)
					x.to(p.x + s / long * w, p.y - c / long * w)
					x.to(p.x + c, p.y + s)
					x.to(p.x - s / long * w, p.y + c / long * w)
					x.fill()
		"pin":  # The arrow through its foot.
			var tip: Vector2 = scr.call(here.x + 5, 0, here.y + 3)
			var top: Vector2 = scr.call(here.x + 17, 1.25, here.y + 3)
			var d := top - tip
			var at := func(k: float, off := 0.0) -> Vector2: return tip + d * k + Vector2(-d.y, d.x) * off
			ClassMarks.inked(x, "#c89a5a", 3, func() -> void: x.lines([tip, top]))
			ClassMarks.inked(x, "#f4ead0", 2.5, func() -> void:
				for k: float in [0.78, 0.9, 1.02]:
					x.lines([at.call(k, 0.13), at.call(k - 0.1), at.call(k, -0.13)]))
		"line":  # The arrow on its way through them all.
			var go := minf(1, q * 1.7)
			var on := func(k: float) -> Vector2:
				var p := from.lerp(till, Fray.unit(k))
				return scr.call(p.x, 0.75, p.y)
			x.line = Pen.hue("rgba(255,208,120,.55)")
			x.wide = 9
			x.lines([on.call(go - 0.45), on.call(go)])
			ClassMarks.inked(x, "#fff6dd", 3.5, func() -> void: x.lines([on.call(go - 0.2), on.call(go)]))
		"rain":  # Arrows coming down all the while; those that have fallen stand in the ground.
			var now: float = (f.full - f.t) * 1.6 if Fray.moves else 1.0
			x.line = Pen.hue("#f0e2bf")
			x.wide = 2
			for i in 22:
				var at := now + ClassMarks.scatter(i)
				var k := fmod(at, 1)
				var h := (1 - Fray.unit(k / 0.3)) * 3.2
				var g := _spot(f, (i + floori(at) * 7) % 22, 22)
				if at < 1 and Fray.moves and now < ClassMarks.scatter(i):
					continue
				x.alpha = ClassMarks.fade(f) * (1 - Fray.unit((k - 0.7) / 0.3))
				x.lines([scr.call(g.x - h * 5, h, g.y), scr.call(g.x - h * 5 - 6, h + 0.75, g.y)])
		"burn":
			var n := mini(16, roundi(f.r / 4.5))
			x.alpha = ClassMarks.fade(f) * 0.85
			for k: Array in [["#d9481a", 1.0], ["#ffc25a", 0.55]]:
				x.ink = Pen.hue(k[0])
				x.begin()
				for i in n:
					var g := _spot(f, i, n)
					var high := (0.35 + 0.4 * ClassMarks.scatter(i)) * (0.75 + 0.25 * sin(clock * 11 + i * 2))
					GroundMarks.tongue(x, scr.call(g.x, 0, g.y), scr.call(g.x + 3 * sin(clock * 7 + i), high * k[1], g.y), 6 * k[1], 1.6)
				x.fill()
		"hands":  # Dead arms out of the ground, clutching.
			var up: float = minf(1, minf((f.full - f.t) * 3, f.t * 3)) if Fray.moves else 1.0
			ClassMarks.inked(x, "#c9d6a2", 2.6, func() -> void:
				for i in 9:
					var g := _spot(f, i, 9, 0.86)
					var lean := sin(clock * 3 + i * 1.7) * 5
					var h := (0.5 + 0.25 * ClassMarks.scatter(i)) * up
					var wrist: Vector2 = scr.call(g.x + lean, h, g.y)
					x.lines([scr.call(g.x, 0, g.y), wrist])
					for k: int in [-1, 0, 1]:
						x.lines([wrist, scr.call(g.x + lean + k * 5, h + 0.2 * up, g.y), scr.call(g.x + lean + k * 4 + 2.5, h + 0.33 * up, g.y)]))
		"blink":  # What is seen of them on the way.
			x.ink = Pen.hue("#e4e9ff")
			for i in 7:
				var k := (i + 0.5) / 7
				var g := from.lerp(till, k)
				var p: Vector2 = scr.call(g.x, 0.5 + 0.5 * ClassMarks.scatter(i), g.y)
				var r := 5 * Fray.unit(1.3 - absf(q * 1.4 - k) * 2)
				if r <= 0:
					continue
				x.begin()
				x.move(p.x, p.y - r * 2)
				x.to(p.x + r * 0.6, p.y)
				x.to(p.x, p.y + r * 2)
				x.to(p.x - r * 0.6, p.y)
				x.fill()
		"raise":  # Green light standing over the grave, thinning as they get up.
			for i in 7:
				var g: Vector2 = from + Vector2.from_angle(i / 7.0 * TAU) * f.r * 0.7
				x.line = Pen.hue("#d6ffc9" if i % 2 else "#6fe06a")
				x.wide = 3 * (1 - q) + 1
				x.lines([scr.call(g.x, q * 0.8, g.y), scr.call(g.x, 0.3 + 1.6 * minf(1, q * 2), g.y)])
		"bones":  # Bones flung out in an arc.
			ClassMarks.inked(x, "#f2ead0", 3.5, func() -> void:
				for i in 11:
					var a := i / 11.0 * TAU + ClassMarks.scatter(i)
					var d: float = f.r * (0.15 + 0.9 * q) * (0.7 + 0.4 * ClassMarks.scatter(i + 9))
					var h := 0.4 + sin(minf(1, q * 1.1) * PI) * (0.7 + ClassMarks.scatter(i + 3))
					var c: Vector2 = scr.call(f.x + cos(a) * d, h, f.y + sin(a) * d)
					var turn := Vector2.from_angle(q * 9 + i) * 5
					x.lines([c - turn, c + turn]))
		"cleanse":
			x.ink = Pen.hue(f.col)
			for i in 8:
				var p: Vector2 = scr.call(here.x + cos(i * 2.4) * 14, 0.2 + (0.4 + ClassMarks.scatter(i)) * 1.5 * q + 0.3, here.y)
				x.ring(p.x, p.y, 3 * (1 - q) + 0.8)
				x.fill()
