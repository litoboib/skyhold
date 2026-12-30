## What the enhancers' and sabotagers' skills look like while they work (js/supportmarks.js): beside the health bar
## of everyone helped or hindered, the pictures of what works on them; the War Banner where it stands and the Snare
## where it lies, and the ropes round whoever it holds.
class_name SupportMarks

const Tables := preload("res://rules/core/tables.gd")

const BANNER := "War Banner"
static var _dots := {}


static func _dot(k: String) -> Texture2D:
	if not _dots.has(k):
		_dots[k] = load(Models.MADE + "shared/signs/dot-%s.png" % k.to_lower().replace(" ", "-"))
	return _dots[k]


# The skills that work on o now, with the seconds each has left.
static func _on(o: Dictionary) -> Array:
	var R := Fray.R
	var out := []
	var all: Variant = R.get("buff" if o.get("c") else "debuff")
	for k: String in all if all else {}:
		if all[k] and all[k] > 0:
			out.append([k, all[k]])
	if o.get("c"):
		if Fray.num(o, "sh") > 0:
			out.push_front(["Vigor", 9])
		for l: Dictionary in R.laid:
			if l.k == BANNER and Fray.apart(o, l) < l.r:
				out.append([BANNER, l.end - R.t])
				break
	elif Fray.num(o, "snared") > 0:
		out.push_front(["Snare", o.snared])
	return out


## Beside o's health bar; right: the bar's right end.
static func dots(x: Pen, o: Dictionary, right: Vector2, crowd: bool) -> void:
	if o.dead or (not o.get("c") and not o.get("aggro")):
		return
	var strength := x.alpha
	var on := _on(o)
	# In a crowd, what hinders every monster alike shows on the boss and on the one the player is after.
	if crowd and not o.get("c") and not o.get("boss") and not is_same(o, Fray.after()):
		on = on.filter(func(a: Array) -> bool: return a[0] == "Snare")
	for i in on.size():
		var left: float = on[i][1]
		x.alpha = 0.55 + 0.45 * sin(Fray.R.t * 18) if left < 1 and Fray.moves else 1.0
		x.picture(_dot(on[i][0]), right.x + 2 + (i % 3) * 13.8, right.y - 5.5 - floori(i / 3.0) * 13.8, 15, 15)
	x.alpha = strength


# ---------- on the ground ----------
static func laid(x: Pen) -> void:
	var t: float = Fray.R.t
	for l: Dictionary in Fray.R.laid:
		# Unrolls at first, fades at the last.
		var grow := minf(1, (t - l.from) / 0.25) if Fray.moves else 1.0
		x.alpha = clampf(l.end - t, 0, 1)
		if Effects.lines("s:" + String(l.k), "stays") != null:  # (scenes/effects/ draws it: here only how far it reaches)
			_reach(x, l, l.r * grow)
		elif l.k == "Snare":
			_snare(x, l, l.r * grow)
		else:
			_banner(x, l, l.r * grow)
		x.alpha = 1
	for g: Dictionary in Fray.R.gobs:
		if Fray.num(g, "snared") > 0 and not g.dead:
			_ropes(x, g)


static func _reach(x: Pen, l: Dictionary, r: float) -> void:
	x.line = Pen.hue("rgba(199,155,255,.5)" if l.k == "Snare" else "rgba(255,196,90,.45)")
	x.wide = 1.5
	x.ring(l.x, l.y, r)
	x.stroke()
	if l.k == "Snare":
		_pegs(x, l, r)


# A peg for each monster it can still hold.
static func _pegs(x: Pen, l: Dictionary, r: float) -> void:
	x.ink = Pen.hue("#f0dcff")
	for i in int(Fray.num(l, "left")):
		var a := -PI / 2 + i * TAU / 3
		x.ring(l.x + cos(a) * r, l.y + sin(a) * r, 4)
		x.fill()


static func _banner(x: Pen, l: Dictionary, r: float) -> void:
	x.ink = Pen.hue("rgba(255,196,70,.13)")
	x.ring(l.x, l.y, r)
	x.fill()
	x.line = Pen.hue("rgba(255,211,77,.85)")
	x.wide = 2.5
	x.stroke()
	# Chevrons marching outward: go, faster.
	x.wide = 2
	var run := fmod(Fray.clock() * 0.6, 1)
	x.line = Color(Pen.hue("#ffe08c"), 0.75 * sin(run * PI) + (0.0 if Fray.moves else 0.5))
	for i in 6:
		var at := r * (0.45 + 0.4 * run)
		var way := Vector2.from_angle(i * PI / 3)
		var side := Vector2(-way.y, way.x) * 8
		var mid := Vector2(l.x, l.y)
		x.lines([mid + way * (at - 7) + side, mid + way * at, mid + way * (at - 7) - side])


static func _snare(x: Pen, l: Dictionary, r: float) -> void:
	x.ink = Pen.hue("rgba(40,16,64,.38)")
	x.ring(l.x, l.y, r)
	x.fill()
	for b: Array in [["rgba(18,8,28,.9)", 5], ["#c79bff", 2]]:
		x.line = Pen.hue(b[0])
		x.wide = b[1]
		x.stroke()
	# A web of cords.
	x.line = Pen.hue("rgba(214,184,255,.75)")
	x.wide = 1.5
	x.begin()
	for i in 8:
		var a := i * PI / 4
		x.move(l.x, l.y)
		x.to(l.x + cos(a) * r, l.y + sin(a) * r)
		for f: float in [0.4, 0.72]:
			x.move(l.x + cos(a) * r * f, l.y + sin(a) * r * f)
			x.to(l.x + cos(a + PI / 4) * r * f, l.y + sin(a + PI / 4) * r * f)
	x.stroke()
	_pegs(x, l, r)


# Two loops round the feet, drawn tight as the time runs out.
static func _ropes(x: Pen, g: Dictionary) -> void:
	var r: float = (22 if g.get("boss") else 14) + 3 * maxf(0, g.snared - Tables.SUPPORT.Snare + 0.4)
	for b: Array in [["rgba(18,8,28,.9)", 5], ["#d9b3ff", 2.5]]:
		x.line = Pen.hue(b[0])
		x.wide = b[1]
		x.ring(g.x, g.y, r)
		x.stroke()
		ClassMarks.spokes(x, Vector2(g.x, g.y), 4, r, r + 9, PI / 4)


## The banners themselves, standing up from the floor.
static func banners(x: Pen, scr: Callable, crowd: bool) -> void:
	var t: float = Fray.R.t
	for l: Dictionary in Fray.R.laid:
		if l.k != BANNER:
			continue
		# (A little behind whoever planted it, and to their side: they are not to be hidden.)
		var foot: Vector2 = scr.call(l.x + 11, 0, l.y - 13)
		var high: float = foot.y - scr.call(l.x + 11, 1.9, l.y - 13).y
		var up: float = minf(1, (t - l.from) / 0.3) if Fray.moves else 1.0
		up = 1 + 2.7 * pow(up - 1, 3) + 1.7 * pow(up - 1, 2)  # (it overshoots a little, and settles)
		_flag(x, foot, Vector2(foot.x, foot.y - high * up), high, clampf(l.end - t, 0, 1), 0.75 if crowd else 1.0)
	x.alpha = 1


# One banner on the screen, from its foot to its top. The wind runs along the cloth, and its folds catch the light.
static func _flag(x: Pen, foot: Vector2, top: Vector2, high: float, alpha: float, cloth: float) -> void:
	var wide := high * 0.62
	var long := high * 0.46
	var run := Fray.clock() * 5.5
	x.alpha = alpha
	x.round_ends = true
	for b: Array in [["#2e1a0c", 0.052, 0.0], ["#8a5a2a", 0.034, 0.0], ["#e2b877", 0.014, -0.012]]:
		x.line = Pen.hue(b[0])
		x.wide = maxf(1, high * b[1])
		x.lines([foot + Vector2(high * b[2], 0), top + Vector2(high * b[2], -high * 0.05)])
	x.round_ends = false
	# Where the cloth is, so far along it and so far down.
	var at := func(q: float, down: float) -> Vector2:
		var lift := sin(run - q * 5.2) * 0.055 * minf(1, q * 2.2)
		return top + Vector2(wide * (q - 0.03 * sin(run - q * 5.2 + 1) * q), high * (lift + 0.05 * q) + long * (down + (0.5 - down) * 0.14 * q))
	x.alpha = alpha * cloth
	var hem: Array[Vector2] = []
	var folds := []
	for i in 13:
		var q := i / 12.0
		var lit := cos(run - q * 5.2) * minf(1, 0.25 + q * 1.6)
		hem.append(at.call(q, 0.0))
		folds.append([q, Pen.hue("#c22a34").lerp(Pen.hue("#ff7a5c") if lit > 0 else Pen.hue("#5e0f20"), absf(lit) * (0.5 if lit > 0 else 0.75))])
	hem.append(at.call(0.72, 0.5))
	for i in range(12, -1, -1):
		hem.append(at.call(i / 12.0, 1.0))
	x.soft = Pen.sloping(top, top + Vector2(wide, 0), folds)
	_shape(x, hem)
	x.soft = {}
	# Its golden hem, and a sun on it.
	x.wide = maxf(1.2, high * 0.026)
	x.line = Pen.hue("#ffd98a")
	x.lines(hem + [hem[0]] as Array[Vector2])
	x.ink = Pen.hue("#ffe3a0")
	var sun: Array[Vector2] = []
	for i in 16:
		var out := Vector2.from_angle(i * TAU / 16) * (0.2 if i % 2 else 0.36)
		sun.append(at.call(0.36 + out.x * long / wide, 0.5 + out.y))
	_shape(x, sun)
	x.ink = Pen.hue("#c22a34")
	var mid: Vector2 = at.call(0.36, 0.5)
	x.ring(mid.x, mid.y, long * 0.11)
	x.fill()
	# The spearhead.
	x.alpha = alpha
	var tip := top - Vector2(0, high * 0.05)
	for b: Array in [["#2e1a0c", 1.22], ["#ffe9a8", 1.0]]:
		x.ink = Pen.hue(b[0])
		var k: float = high * 0.1 * b[1]
		_shape(x, [tip + Vector2(0, -k * 1.5), tip + Vector2(k * 0.5, -k * 0.35), tip + Vector2(0, k * 0.35), tip + Vector2(-k * 0.5, -k * 0.35)])


static func _shape(x: Pen, round: Array) -> void:
	x.begin()
	x.move(round[0].x, round[0].y)
	for p: Vector2 in round.slice(1):
		x.to(p.x, p.y)
	x.shut()
	x.fill()
