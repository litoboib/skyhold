## The smith at the anvil and the merchant at the cart, by day (js/square3dtrades.js; their shapes: trades.glb).
class_name Trades
extends Node3D

var town: Town
var _time := 0.0
var _who := {}


func _init(of: Town) -> void:
	town = of
	for part in Models.parts(town.model("trades")):
		var called := String(part[4]).split("-")[0].split("_")
		var limbs: Dictionary = _who.get_or_add(called[0], {})
		var m := town.thing(part[0], Models.paint(part, town.data.notes.trades[part[4]]), Transform3D.IDENTITY, false, null)
		limbs[called[1]] = m
	for kind: String in _who:
		var l: Dictionary = _who[kind]
		var at: Array = town.data.trades[kind]
		(l.root as Node3D).transform = Transform3D(Basis(Vector3.UP, at[3]), Vector3(at[0], at[1], at[2]))
		add_child(l.root)
		(l.root as Node3D).add_child(l.body)
		(l.body as Node3D).position = Vector3(0, 0.86, 0)
		for side: String in ["left", "right"]:
			(l.body as Node3D).add_child(l[side])
			(l[side] as Node3D).position = Vector3(-0.235 if side == "left" else 0.235, 0.48, 0)


func step(dt: float) -> void:
	_time += dt
	for kind: String in _who:
		var l: Dictionary = _who[kind]
		var root := l.root as Node3D
		root.visible = town.phase == "day" and town.sees(root.position + Vector3.UP * 0.9, 1.75)
		if not root.visible:
			continue
		if kind == "smith":
			var lift := (1 - cos(_time * 5)) * 0.5
			(l.right as Node3D).rotation.x = -1.42 * lift
			(l.body as Node3D).rotation.x = 0.012 * (1 - lift)
		else:
			var lift := (1 - cos(_time * 1.85)) * 0.5
			(l.body as Node3D).rotation.y = -0.6 * lift
			(l.left as Node3D).rotation.x = -0.57 - 0.51 * lift
			(l.right as Node3D).rotation.x = -0.57 - 0.51 * lift
