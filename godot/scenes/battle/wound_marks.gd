## What shows on someone while something works on them (js/woundmarks.js): blood, fire or poison on whoever loses
## health every second, frost on the chilled, gold sparks under an enhancer's skill and green ones while a champion's
## own skill heals them.
class_name WoundMarks

const Tables := preload("res://rules/core/tables.gd")

const DRIP := {blood = "#c0202a", fire = "#ff8a2c", poison = "#7fc23c"}


static func _ails(o: Dictionary, ids: Array) -> String:
	for a: Dictionary in Fray.list(o, "ails"):
		if a.id in ids:
			return a.id
	return ""


## Whether o is slowed by cold.
static func chilled(o: Dictionary) -> bool:
	if o.dead:
		return false
	if Fray.num(o, "slow") > 0:
		return true
	if o.get("c"):
		return _ails(o, ["chill"]) != ""
	var on: Variant = Fray.R.get("debuff")
	return on != null and Fray.num(on, "Slow") > 0


static func _wearing(o: Dictionary) -> String:
	var dots := Fray.list(o, "dots")
	if dots:
		var d: Dictionary = dots[-1]
		var from: Variant = d.get("from")
		var burns: bool = from != null and from.get("c") != null and from.c.get("el") == "fire"
		return "fire" if burns and not Tables.DPS_SKILLS.has(d.get("id", "")) else "blood"
	return {bleed = "blood", poison = "poison"}.get(_ails(o, ["bleed", "poison"]), "")


static func _drop(x: Pen, px: float, py: float, r: float) -> void:
	x.move(px, py - r * 2.2)
	x.to(px + r, py)
	x.arc(px, py, r, 0, PI)
	x.shut()


static func _flake(x: Pen, px: float, py: float, r: float) -> void:
	for i in 3:
		var a := i * PI / 3 + PI / 6
		x.move(px - cos(a) * r, py - sin(a) * r)
		x.to(px + cos(a) * r, py + sin(a) * r)


# A tongue of flame, its tip swaying.
static func _flame(x: Pen, p: Vector2, r: float, sway: float) -> void:
	x.move(p.x + sway * r, p.y - r * 2.6)
	x.to(p.x + r * 0.62, p.y - r * 0.9)
	x.to(p.x + r, p.y)
	x.arc(p.x, p.y, r, 0, PI)
	x.to(p.x - r * 0.5, p.y - r * 1.1)
	x.shut()


# A small gleam: four points, long up and down.
static func _gleam(x: Pen, p: Vector2, r: float) -> void:
	for i in 8:
		var way := Vector2.from_angle(i * PI / 4 - PI / 2) * (r * 0.26 if i % 2 else (r if i % 4 == 0 else r * 0.66))
		if i:
			x.to(p.x + way.x, p.y + way.y)
		else:
			x.move(p.x + way.x, p.y + way.y)
	x.shut()


static func _heart(x: Pen, p: Vector2, r: float) -> void:
	x.move(p.x, p.y + r * 1.25)
	x.to(p.x - r, p.y + r * 0.1)
	x.arc(p.x - r * 0.5, p.y - r * 0.2, r * 0.56, PI * 0.85, TAU)
	x.arc(p.x + r * 0.5, p.y - r * 0.2, r * 0.56, PI, PI * 2.15)
	x.shut()


static func _leaf(x: Pen, p: Vector2, r: float, turn: float) -> void:
	var way := Vector2.from_angle(turn)
	var side := way.orthogonal()
	var points := [way * 1.5, way * 0.4 + side * 0.72, way * -0.7 + side * 0.5, way * -1.4, way * -0.7 - side * 0.5, way * 0.4 - side * 0.72]
	for i in points.size():
		var at: Vector2 = p + points[i] * r
		if i:
			x.to(at.x, at.y)
		else:
			x.move(at.x, at.y)
	x.shut()


# What rises from whoever burns, is poisoned or bleeds.
static func _oozes(x: Pen, w: String, o: Dictionary, mid: Vector2) -> void:
	var t: float = Fray.R.t
	var n := 4 if w == "fire" else 3
	for i in n:
		var at: float = t * (1.5 if w == "fire" else 1.1) + float(i) / n + fmod(o.x, 1)
		var age := fmod(at, 1)
		var by := Fray.scatter(floori(at) * n + i) - 0.5
		var p := mid + Vector2(by * 26, 0)
		match w:
			"fire":
				p.y += 6 - age * 26
				var r := 4.6 * sin(PI * minf(1, 0.25 + age * 0.75))
				var sway := sin(t * 9 + i * 2) * 0.6
				x.alpha = 1 - age ** 3
				for b: Array in [["#ff7a24", 1.0], ["#ffe08a", 0.52]]:
					x.ink = Pen.hue(b[0])
					x.begin()
					_flame(x, p, r * b[1], sway)
					x.fill()
			"poison":
				# (Bubbles, that swell and burst.)
				p += Vector2(sin(t * 3 + i * 2) * 2.5, 8 - age * 26)
				var r := 2.2 + age * 2.6
				x.alpha = (1 - age) / 0.2 if age > 0.8 else 1.0
				x.ink = Pen.hue("rgba(150,226,84,.55)")
				x.line = Pen.hue("#d9ff9e")
				x.wide = 1.3
				x.ring(p.x, p.y, r + (3.0 * (age - 0.8) / 0.2 if age > 0.8 else 0.0))
				if age < 0.8:
					x.fill()
				x.stroke()
			_:
				x.alpha = 1 - age * age
				x.ink = Pen.hue("#e8344a")
				x.begin()
				_drop(x, p.x * 0.85 + mid.x * 0.15, mid.y + age * age * 24 - 4, 2.8 - age * 0.9)
				x.fill()
	x.alpha = 1


## A drop or a flake beside the health bar, and the drops and frost themselves. bar: the health bar's left end
## (Vector2.INF: none shows); mid: the middle of the body.
static func draw(x: Pen, o: Dictionary, bar: Vector2, mid: Vector2, crowd: bool) -> void:
	ClassMarks.body(x, o, bar, mid)
	var w := _wearing(o)
	# (In a crowd that is slowed all at once, their blue cast says it.)
	var cold: bool = chilled(o) and (o.get("c") or Fray.num(o, "slow") > 0 or not crowd)
	if not w and not cold:
		return
	var t: float = Fray.R.t
	var shows := bar != Vector2.INF
	var px := bar.x - 6 if shows else 0.0
	if w:
		x.ink = Pen.hue(DRIP[w])
		x.line = Pen.hue("rgba(10,6,6,.85)")
		x.wide = 1.5
		if shows:
			x.begin()
			_drop(x, px, bar.y + 3, 2.8)
			x.stroke()
			x.fill()
			px -= 9
		if Fray.moves:
			_oozes(x, w, o, mid)
	if not cold:
		return
	x.round_ends = true
	if shows:
		for b: Array in [["rgba(8,20,40,.85)", 3.6], ["#bfe9ff", 1.5]]:
			x.line = Pen.hue(b[0])
			x.wide = b[1]
			x.begin()
			_flake(x, px, bar.y + 1.5, 4.2)
			x.stroke()
	if Fray.moves:
		x.line = Pen.hue("#dff4ff")
		x.wide = 1.3
		for i in 3:
			var age := fmod(t * 0.6 + i / 3.0, 1)
			var a := i * 2.1 + t * 0.5
			x.alpha = sin(age * PI) * 0.85
			x.begin()
			_flake(x, mid.x + cos(a) * 16, mid.y + 12 - age * 24, 4.0)
			x.stroke()
		x.alpha = 1
	x.round_ends = false


## While an enhancer's skill works on the party: a few sparks of gold rising round each champion.
static func motes(x: Pen, u: Dictionary, mid: Vector2) -> void:
	if not Fray.moves:
		return
	var on: Variant = Fray.R.get("buff")
	if not on or not on.values().any(func(v: Variant) -> bool: return v != null and v > 0):
		return
	for i in 4:
		var at: float = Fray.R.t * 0.8 + i / 4.0 + fmod(u.x, 1)
		var age := fmod(at, 1)
		x.alpha = sin(age * PI)
		x.ink = Pen.hue("#fff3c4" if i % 2 else "#ffd061")
		x.begin()
		_gleam(x, mid + Vector2((Fray.scatter(floori(at) * 4 + i) - 0.5) * 34, 18 - age * 38), 3.2 + 2.2 * sin(age * PI))
		x.fill()
	x.alpha = 1


## While a skill of their own brings health back: a soft glow, green, or red for stolen life, with leaves
## or small hearts rising through it.
static func self_heal(x: Pen, u: Dictionary, mid: Vector2, size: float) -> void:
	var wind: Variant = u.get("wind")
	var by: Variant = wind if wind else u.get("leech")
	if u.dead or not by:
		return
	var t: float = Fray.R.t
	var hue := Pen.hue("#5af096" if wind else "#ff465a")
	var r := (24 + 3 * sin(t * 5) if Fray.moves else 24.0) * size
	x.alpha = minf(1, by.left / 0.5)
	x.soft = Pen.sunny(mid.x, mid.y, r, [[0.0, Color(hue, 0.34)], [0.6, Color(hue, 0.16)], [1.0, Color(hue, 0)]])
	x.fill_rect(mid.x - r, mid.y - r, r * 2, r * 2)
	x.soft = {}
	if Fray.moves:
		x.ink = Pen.hue("#c9ffb0" if wind else "#ff6f92")
		for i in 3:
			var at := t * 0.9 + i / 3.0
			var age := fmod(at, 1)
			var p := mid + Vector2((Fray.scatter(floori(at) * 3 + i) - 0.5) * 32, 16 - age * 34) * size
			x.alpha = sin(age * PI)
			x.begin()
			if wind:
				_leaf(x, p + Vector2(sin(t * 3 + i * 2) * 4, 0), 3 * size, t * 2.5 + i * 2)
			else:
				_heart(x, p, 3 * size)
			x.fill()
	x.alpha = 1
