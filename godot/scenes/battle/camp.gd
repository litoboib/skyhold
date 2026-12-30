## The party's camp in the Mist while they sleep (drawCamp in js/delve3dframe.js): a canvas shelter and a small fire,
## which their lamp hangs over.
class_name Camp
extends Node3D

const HEARTH := 0.66  ## how far east of the camp's middle the fire burns

const LICK := 0.2  ## a new flame, so often (s)

var _of: BattleView
var _next := 0.0  # when the next flame leaps up (Fray.clock())


func _init(of: BattleView) -> void:
	visible = false
	_of = of
	var s := Shapes.new()
	var canvas := Shapes.hue(0x477871)
	var edge := Shapes.hue(0xe5ad65)
	var oak := Shapes.hue(0x573326)
	for side: float in [-1.0, 1.0]:
		s.add(Shapes.box(1.64, 0.07, 1.85), canvas, Shapes.put(-1 + side * 0.48, 0.66, -0.55, -side * 0.94))
		s.add(Shapes.box(1.69, 0.09, 0.07), edge, Shapes.put(-1 + side * 0.48, 0.66, 0.38, -side * 0.94))
		s.add(Shapes.box(0.6, 0.11, 0.1), oak, Transform3D(Basis(Vector3.UP, side * 0.78), Vector3(HEARTH, 0.12, 0)))
	s.add(Shapes.box(0.1, 0.1, 2.14), oak, Shapes.put(-1, 1.32, -0.55))
	s.add(Shapes.cone(0.83, 1.29, 4), Shapes.hue(0x231a20), Shapes.put(-1, 0.64, 0.05))
	for i in 10:
		var a := i * PI / 5
		s.add(Shapes.ball(0.103, 6, 4), Shapes.hue(0x685c55), Shapes.put(HEARTH + 0.36 * cos(a), 0.07, 0.36 * sin(a)))
	of.thing(s.mesh(), Paint.make({corners = true, open = true}), self, Transform3D.IDENTITY, false)


## Shows the camp behind whoever leads, while they sleep.
func step() -> void:
	var R := Fray.R
	var mist: Variant = R.get("mist")
	visible = mist != null and Fray.num(mist, "sleepUntil") > 0 and not R.get("over")
	if not visible:
		return
	var lead: Dictionary = R.lead if R.get("lead") else R.units[0]
	position = Vector3(lead.x * Fray.S, 0, lead.y * Fray.S - 1.56)
	# (Its flames are pictures of scenes/effects/, each there for a moment. They go by the clock, not by the battle's
	# time: that runs faster while everybody sleeps.)
	var now := Fray.clock()
	if now >= _next or now < _next - 1:
		_next = now + LICK
		_of.effects.play("g:campfire", "hit", Vector2(position.x + HEARTH, position.z) / Fray.S)


## Where the party's lamp hangs while they sleep.
func lamp() -> Vector3:
	return position + Vector3(HEARTH, 0.82, 0)
