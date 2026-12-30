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
		var foot: Vector2 = scr.call(l.x, 0, l.y)
		var high: float = foot.y - scr.call(l.x, 1.9, l.y).y
		var y := foot.y - high * (minf(1, (t - l.from) / 0.2) if Fray.moves else 1.0)
		var wide := high * 0.52
		var long := high * 0.55
		var wave := func(q: float) -> float: return sin(Fray.clock() * 5 - q * 4) * high * 0.035 * q
		x.alpha = clampf(l.end - t, 0, 1)
		x.round_ends = true
		for b: Array in [["#1a0f06", 0.075], ["#d9a55c", 0.045]]:
			x.line = Pen.hue(b[0])
			x.wide = maxf(1.5, high * b[1])
			x.lines([foot, Vector2(foot.x, y - high * 0.06)])
		x.round_ends = false
		# The cloth: red with a gold edge, cut to two points, lifting in the wind.
		x.begin()
		x.move(foot.x, y)
		for i in range(1, 7):
			x.to(foot.x + wide * i / 6, y + wave.call(i / 6.0))
		x.to(foot.x + wide * 0.74, y + long / 2 + wave.call(0.7))
		for i in range(6, -1, -1):
			x.to(foot.x + wide * i / 6, y + long + wave.call(i / 6.0))
		x.shut()
		# (In a crowd one sees through it: a red circle may be behind.)
		x.alpha *= 0.5 if crowd else 1.0
		x.ink = Pen.hue("#b3262e")
		x.fill()
		x.line = Pen.hue("#ffd98a")
		x.wide = maxf(1.2, high * 0.028)
		x.stroke()
		x.ink = Pen.hue("#ffe9a8")
		x.ring(foot.x + wide * 0.36, y + long / 2 + wave.call(0.4), long * 0.17)
		x.fill()
		x.ring(foot.x, y - high * 0.07, maxf(2, high * 0.045))
		x.fill()
	x.alpha = 1
