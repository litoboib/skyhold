## Where a contract in the Mist leads (js/contractmarker.js): a swinging signal bell over the spot.
class_name MistMarks

const HUES := {rescue = "#8effcf", hunt = "#ff8866", relic = "#d6a1ff", defend = "#91d4ff", trade = "#ffce73"}


## What the party stands before and asks about, else the contract's goal once someone is near it.
static func target() -> Dictionary:
	var mist: Variant = Fray.R.get("mist")
	if not mist:
		return {}
	if mist.get("ask"):
		return mist.ask
	var c: Variant = mist.get("contract")
	if not c or c.get("done") or c.get("x") == null or c.get("y") == null:
		return {}
	for u: Dictionary in Fray.R.units:
		if not u.dead and Fray.apart(u, c) < 370:
			return c
	return {}


static func beacon(x: Pen, c: Dictionary, at: Vector2, height: float) -> void:
	var t: float = Fray.R.t
	var hue := Pen.hue(HUES.get(c.get("kind"), "#ffdf90"))
	var pulse := (1 + sin(t * 3)) / 2
	x.save()
	x.shift(at.x, at.y)
	x.soft = Pen.sloping(Vector2(0, -height), Vector2.ZERO, [[0.0, Color(hue, 0.14)], [1.0, Color(hue, 0.6)]])
	x.fill_rect(-2, -height, 4, height)
	x.soft = {}
	x.wide = 2
	x.line = hue
	x.begin()
	x.oval(0, 0, 13 + 4 * pulse, 6 + 2 * pulse)
	x.stroke()
	x.shift(0, -height - 3 * pulse)
	x.begin()
	for p: Vector2 in [Vector2(0, -15), Vector2(15, 0), Vector2(0, 15), Vector2(-15, 0)]:
		x.to(p.x, p.y)
	x.shut()
	x.ink = Pen.hue("#16141f")
	x.fill()
	x.stroke()
	x.ink = hue
	x.turn(0.14 * sin(t * 3))
	x.begin()
	x.move(-6, 3)
	x.to(-4, 0)
	x.curl(-4, -8, 4, -8, 4, 0)
	x.to(6, 3)
	x.fill()
	x.begin()
	x.arc(0, 5.5, 1.5)
	x.fill()
	x.restore()
