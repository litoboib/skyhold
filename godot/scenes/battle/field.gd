## Where the town is defended (js/delve3dfield.js), by day: the field between the broken portal and the town's wall,
## the road down to the gate, the houses behind the wall.
class_name FieldView
extends RuinedTown

var at: Vector3  ## the broken portal
var fires := []  ## the braziers at the gate and along the wall: they burn through the whole fight
var _pool: ShaderMaterial
var _swirl: Node3D


func _init(of: BattleView) -> void:
	_battle = of
	_m = Fray.R.map
	at = Vector3(_m.portal.x, 0, _m.portal.y) * Fray.S
	_ground(GroundPaint.picture(of, _m, func(_x: Pen) -> void: pass))
	# The same grass beyond the field's edge, under the same light.
	var heath := Shapes.hue(0x3b4430)
	_heath(Paint.make({open = true, tint = Vector4(heath.r, heath.g, heath.b, 1)}))
	_town()
	_portal()
	var i := 0
	for o: float in [-1.2, 1.2, -6, 6]:
		fires.append({x = _m.gate.x + o * 40, y = _m.gate.y - 34, p = i * 1.7, camp = -1})
		i += 1


func step(look: Vector3) -> void:
	super(look)
	var t: float = Fray.R.t
	_pool.set_shader_parameter("over", Vector4(1, 1, 1, 0.55 + (0.5 + sin(t * 3) * 0.5) * 0.35))
	_swirl.rotation.y = t * 0.8


func _town() -> void:
	var b := Batch.new()
	var wide: float = _m.w * Fray.S
	var gate := Vector2(_m.gate.x, _m.gate.y) * Fray.S
	var x := 0.5
	while x < wide:
		if absf(x - gate.x) > 1.6:
			b.add("wall-fortified", x, 0, gate.y, 2, Vector3(1, 0.9, 0.6))
		x += 1
	for side: float in [-1.6, 1.6]:
		b.add("column", gate.x + side, 0, gate.y, 0, Vector3.ONE * 1.3)
	for h: Dictionary in _m.town:
		var n := maxi(1, roundi(h.w / 36.0))
		var bw: float = h.w * Fray.S / n
		var bd: float = h.h * Fray.S / 2
		for i in n:
			for z in 2:
				var hx: float = h.x * Fray.S + (i - (n - 1) / 2.0) * bw
				var hz: float = h.y * Fray.S + (z - 0.5) * bd
				b.add(("wall-door" if i == floori(n / 2.0) else "wall-window") if z else "wall", hx, 0, hz, 2 if z else 0, Vector3(bw, 1.1, bd))
				b.add("roof-high-side", hx, 1.1, hz, 1 if z else 3, Vector3(bw, 1, bd), "#9b4a3a" if h.c < 0.5 else "#5c6a8a")
	# Trees along the edges of the field, clear of the road and the portal.
	var rnd := Fray.dice(77)
	for i in 26:
		var left: bool = rnd.call() < 0.5
		var in_by: float = 0.6 + rnd.call() * 3.2
		var tx := in_by if left else wide - in_by
		var tz: float = 2 + rnd.call() * (gate.y - 4)
		if Vector2(tx - at.x, tz - at.z).length() < 4.5:
			continue
		var turn := int(rnd.call() * 4)
		b.add("tree-large", tx, 0, tz, turn, Vector3.ONE * (0.8 + rnd.call() * 0.5))
	for i in range(0, _m.rubble.size(), 3):
		var r: Dictionary = _m.rubble[i]
		b.add("bricks", r.x * Fray.S, 0, r.y * Fray.S, i % 4, Vector3.ONE * (0.25 + r.s * 0.04))
	_stand(b, {fogged = true})


# The broken portal: a ring of shattered columns round a pool of violet light.
func _portal() -> void:
	var b := Batch.new()
	for i in 7:
		var a := i / 7.0 * TAU
		b.add("column-damaged" if i % 2 else "column", at.x + cos(a) * 2.75, 0, at.z + sin(a) * 1.75, i % 4, Vector3(1, 0.7 + (i % 3) * 0.25, 1))
	_stand(b, {fogged = true}, true)
	var flat := func(points: int, inner: float, outer: float, hue: Color, size: Vector2, high: float, paint: Dictionary) -> MeshInstance3D:
		var s := SurfaceTool.new()
		s.begin(Mesh.PRIMITIVE_TRIANGLES)
		for i in points:
			var p := Vector2.from_angle(i * TAU / points)
			var q := Vector2.from_angle((i + 1) * TAU / points)
			for v: Vector2 in [p * inner, p * outer, q * outer, p * inner, q * outer, q * inner]:
				s.set_normal(Vector3.UP)
				s.add_vertex(Vector3(v.x * size.x, 0, v.y * size.y))
		paint.merge({tint = Vector4(hue.r, hue.g, hue.b, hue.a)})
		return _battle.thing(s.commit(), Paint.make(paint), self, Transform3D(Basis.IDENTITY, at + Vector3(0, high, 0)), false)
	flat.call(40, 0.0, 1.0, Shapes.hue(0x2a2622), Vector2(2.75, 1.75), 0.01, {})
	_pool = (flat.call(40, 0.0, 1.0, Shapes.hue(0xa860ff), Vector2(2.2, 1.4), 0.02, {add = true, plain = true}) as MeshInstance3D).material_override
	_swirl = flat.call(5, 0.35, 0.9, Color(Shapes.hue(0xe0b0ff), 0.5), Vector2.ONE, 0.03, {add = true, plain = true})
