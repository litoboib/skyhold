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
			var up := -1 if w == "fire" else 1
			for i in 3:
				var at: float = t * 1.25 + i / 3.0 + fmod(o.x, 1)
				var age := fmod(at, 1)
				x.alpha = 1 - age * age
				x.begin()
				_drop(x, mid.x + (Fray.scatter(floori(at) * 3 + i) - 0.5) * 20, mid.y + up * (age * age * 24 - 4), 2.1 - age * 0.7)
				x.fill()
			x.alpha = 1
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
		x.line = Pen.hue("#bfe9ff")
		x.wide = 1
		for i in 3:
			var age := fmod(t * 0.6 + i / 3.0, 1)
			var a := i * 2.1 + t * 0.5
			x.alpha = sin(age * PI) * 0.85
			x.begin()
			_flake(x, mid.x + cos(a) * 14, mid.y + 12 - age * 22, 2.6)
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
	x.ink = Pen.hue("#ffd98a")
	for i in 4:
		var at: float = Fray.R.t * 0.8 + i / 4.0 + fmod(u.x, 1)
		var age := fmod(at, 1)
		x.alpha = sin(age * PI) * 0.7
		x.fill_rect(mid.x + (Fray.scatter(floori(at) * 4 + i) - 0.5) * 30, mid.y + 18 - age * 34, 1.8, 3)
	x.alpha = 1


## While a skill of their own brings health back: a soft glow, green, or red for stolen life, with small crosses
## rising through it.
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
		x.ink = Pen.hue("#a8ffc4" if wind else "#ff9aa4")
		for i in 3:
			var at := t * 0.9 + i / 3.0
			var age := fmod(at, 1)
			var p := mid + Vector2((Fray.scatter(floori(at) * 3 + i) - 0.5) * 32, 16 - age * 34) * size
			var w := 1.6 * size
			x.alpha = sin(age * PI) * 0.85
			x.fill_rect(p.x - w * 1.5, p.y - w / 2, w * 3, w)
			x.fill_rect(p.x - w / 2, p.y - w * 1.5, w, w * 3)
	x.alpha = 1
