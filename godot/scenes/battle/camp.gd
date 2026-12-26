## The party's camp in the Mist while they sleep (drawCamp in js/delve3dframe.js): a canvas shelter and a small fire,
## which their lamp hangs over.
class_name Camp
extends Node3D

const HEARTH := 0.66  ## how far east of the camp's middle the fire burns

var _flames: Array[Node3D] = []
var _sparks: Array[Node3D] = []


func _init(of: BattleView) -> void:
	visible = false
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
	for i in 3:
		var hue: int = [0xff6c20, 0xffcd4b, 0xfff5b7][i]
		_flames.append(_burning(of, Shapes.cone(0.16 - i * 0.027, 0.56 - i * 0.09, 6), hue, Vector3(0.58 + i * 0.09, 0.35, i * 0.075)))
	for i in 6:
		_sparks.append(_burning(of, Shapes.ball(0.021, 4, 3), 0xffbe5a, Vector3.ZERO))


func _burning(of: BattleView, shape: Array, hex: int, at: Vector3) -> Node3D:
	var s := Shapes.new()
	s.add(shape, Shapes.hue(hex))
	return of.thing(s.mesh(), Paint.make({corners = true, plain = true}), self, Transform3D(Basis.IDENTITY, at), false)


## Shows the camp behind whoever leads, while they sleep. Its fire goes by the battle's clock.
func step() -> void:
	var R := Fray.R
	var mist: Variant = R.get("mist")
	visible = mist != null and Fray.num(mist, "sleepUntil") > 0 and not R.get("over")
	if not visible:
		return
	var lead: Dictionary = R.lead if R.get("lead") else R.units[0]
	var t: float = R.t
	position = Vector3(lead.x * Fray.S, 0, lead.y * Fray.S - 1.56)
	for i in 3:
		_flames[i].scale.y = 1 + 0.21 * sin(15 * t + i * 4)
		_flames[i].rotation.z = 0.2 * sin(9 * t + i)
	for i in 6:
		var age := fposmod(t * 1.2 + i / 6.0, 1)
		_sparks[i].position = Vector3(HEARTH + sin(i * 5 + age * 4) * 0.14 + 0.24 * age, 0.38 + age, cos(i * 2) * 0.13)
		_sparks[i].scale = Vector3.ONE * maxf(0.001, 1 - age)


## Where the party's lamp hangs while they sleep.
func lamp() -> Vector3:
	return position + Vector3(HEARTH, 0.82, 0)
