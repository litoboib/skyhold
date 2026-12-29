## The travel circles and the ways in and out on the road to the goblin town (js/raidground.js): an open circle glows and
## turns, a shut one is faint; the ways in and out are golden arrows. Worn stones lie under them (ground.gdshader).
class_name RoadMarks

const Road := preload("res://rules/battle/road.gd")
const F := preload("res://rules/battle/fight.gd")
const BLUE := "#83fff3"
const GOLD := "#ffe69f"


static func draw(x: Pen, m: Dictionary, time: float) -> void:
	var stop := int(F.R.road.i) if F.R and F.R.road else -1
	_circle(x, m.circle, stop >= 0 and Road.road_open(stop), time)
	_arrow(x, m.entrance, -1, time)
	if m.get("finalCircle"):
		_circle(x, m.exit, stop >= 0 and Road.road_open(stop + 1), time)
	else:
		_arrow(x, m.exit, 1, time)


static func _circle(x: Pen, p: Dictionary, open: bool, time: float) -> void:
	if not Fray.in_sight(p):
		return
	var turn := time * 0.35 if open and Fray.moves else 0.0
	var beat := 0.5 + 0.5 * sin(time * 1.8) if open and Fray.moves else 0.5
	var hue := Pen.hue(BLUE)
	x.save()
	if open:
		x.soft = Pen.sunny(p.x, p.y, 62, [[0.0, Color(hue, 0.34 + 0.12 * beat)], [0.62, Color(hue, 0.16)], [1.0, Color(hue, 0.0)]])
		x.ring(p.x, p.y, 62)
		x.fill()
		x.soft = {}
	x.line = Color(hue, 0.95 if open else 0.34)
	x.wide = 3.5 if open else 2.5
	x.ring(p.x, p.y, 43)
	x.stroke()
	x.wide = 2.0
	x.ring(p.x, p.y, 33)
	x.stroke()
	# Signs between the two rings, and a star inside.
	for i in 8:
		var way := Vector2.from_angle(turn + i * TAU / 8)
		x.begin()
		x.move(p.x + way.x * 34, p.y + way.y * 34)
		x.to(p.x + way.x * 42, p.y + way.y * 42)
		x.stroke()
	for half in 2:
		x.begin()
		for i in 4:
			var at := Vector2(p.x, p.y) + Vector2.from_angle(-turn * 0.6 + half * PI / 4 + i * PI / 2) * (31.0 if half == 0 else 22.0)
			if i == 0:
				x.move(at.x, at.y)
			else:
				x.to(at.x, at.y)
		x.shut()
		x.stroke()
	x.restore()


# up: 1 for a way on (north), -1 for the way back.
static func _arrow(x: Pen, p: Dictionary, up: int, time: float) -> void:
	if not Fray.in_sight(p):
		return
	x.save()
	x.line = Color(Pen.hue(GOLD), 0.8)
	x.wide = 3.0
	x.ring(p.x, p.y, 43)
	x.stroke()
	x.round_ends = true
	x.round_joints = true
	x.wide = 5.0
	for i in 2:
		# (two chevrons, one after the other, brighter in turn)
		var lit := 0.5 + 0.45 * sin(time * 3 - i * 1.2) if Fray.moves else 0.85
		x.line = Color(Pen.hue(GOLD), lit)
		var y: float = p.y + (9 - i * 16) * up
		x.begin()
		x.move(p.x - 18, y + 8 * up)
		x.to(p.x, y - 8 * up)
		x.to(p.x + 18, y + 8 * up)
		x.stroke()
	x.restore()
