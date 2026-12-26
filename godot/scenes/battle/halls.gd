## The stone halls of the deeper levels (js/delve3dhalls.js): a floor on every cell that can be walked, a wall on
## every solid one beside it with faces only where they can be seen, pillars and broken stone.
class_name HallsView
extends Node3D

const CELL := 30.0
const HIGH := 1.2  ## how high the walls stand (D3WALL)
const BLOCK := 10  ## so many cells a side are one piece, left out while it is off the screen

var _battle: BattleView
var _m: Dictionary
var _pillars := {}


func _init(of: BattleView) -> void:
	_battle = of
	_m = Fray.R.map
	for p: Dictionary in _m.pillars:
		_pillars[Vector2i(floori(p.x / CELL), floori(p.y / CELL))] = true
	var floors := of.stone("cobblestoneAlternative", 0x8a8278, {fogged = true})
	var walls := of.stone("cobblestone", 0x9a8e80, {fogged = true, hole = true})
	var dark := Shapes.hue(0x2b2622)
	var tops := Paint.make({fogged = true, hole = true, tint = Vector4(dark.r, dark.g, dark.b, 1)})
	for r in range(0, int(_m.rows), BLOCK):
		for c in range(0, int(_m.cols), BLOCK):
			_block(c, r, floors, walls, tops)
	_stones()


func step(_look: Vector3) -> void:
	pass


func _open(c: int, r: int) -> bool:
	return c >= 0 and r >= 0 and c < _m.cols and r < _m.rows and (int(_m.grid[r * int(_m.cols) + c]) != 0 or _pillars.has(Vector2i(c, r)))


func _wall(c: int, r: int) -> bool:
	if c < 0 or r < 0 or c >= _m.cols or r >= _m.rows or _open(c, r):
		return false
	for y in range(-1, 2):
		for x in range(-1, 2):
			if _open(c + x, r + y):
				return true
	return false


func _block(from_c: int, from_r: int, floors: Material, walls: Material, tops: Material) -> void:
	var ground := SurfaceTool.new()
	var wall := SurfaceTool.new()
	var top := SurfaceTool.new()
	var some := [0, 0, 0]
	for s: SurfaceTool in [ground, wall, top]:
		s.begin(Mesh.PRIMITIVE_TRIANGLES)
	var size := CELL * Fray.S
	for r in range(from_r, mini(from_r + BLOCK, int(_m.rows))):
		for c in range(from_c, mini(from_c + BLOCK, int(_m.cols))):
			var a := Vector3(c, 0, r) * size
			var b := a + Vector3(size, 0, size)
			if _open(c, r):
				some[0] += 1
				_quad(ground, Vector3(a.x, 0, a.z), Vector3(b.x, 0, a.z), Vector3(b.x, 0, b.z), Vector3(a.x, 0, b.z), Vector3.UP, func(p: Vector3) -> Vector2: return Vector2(p.x, -p.z) / 1.5)
			elif _wall(c, r):
				some[2] += 1
				_quad(top, Vector3(a.x, HIGH, a.z), Vector3(b.x, HIGH, a.z), Vector3(b.x, HIGH, b.z), Vector3(a.x, HIGH, b.z), Vector3.UP, func(_p: Vector3) -> Vector2: return Vector2.ZERO)
				# A face toward each side that is not wall. (The stone runs on from cell to cell.)
				for side: Array in [[0, 1, a.x, b.z, b.x, b.z], [0, -1, b.x, a.z, a.x, a.z], [1, 0, b.x, b.z, b.x, a.z], [-1, 0, a.x, a.z, a.x, b.z]]:
					if _wall(c + side[0], r + side[1]):
						continue
					some[1] += 1
					var l := Vector3(side[2], 0, side[3])
					var e := Vector3(side[4], 0, side[5])
					var along: bool = side[0] == 0
					_quad(wall, l + Vector3.UP * HIGH, e + Vector3.UP * HIGH, e, l, Vector3(side[0], 0, side[1]), func(p: Vector3) -> Vector2: return Vector2(p.x if along else p.z, -p.y) / 1.2)
	var node := Node3D.new()
	add_child(node)
	var box := AABB()
	for part: Array in [[ground, floors, false], [wall, walls, true], [top, tops, true]]:
		if not some[[ground, wall, top].find(part[0])]:
			continue
		var mesh: ArrayMesh = part[0].commit()
		_battle.thing(mesh, part[1], node, Transform3D.IDENTITY, part[2])
		box = mesh.get_aabb().merge(box) if box.size else mesh.get_aabb()
	if box.size:
		_battle.apart(node, box)


# Four corners, clockwise as they are seen.
static func _quad(s: SurfaceTool, a: Vector3, b: Vector3, c: Vector3, d: Vector3, way: Vector3, uv: Callable) -> void:
	for p: Vector3 in [a, b, c, a, c, d]:
		s.set_normal(way)
		s.set_uv(uv.call(p))
		s.add_vertex(p)


# Steps up to the portal in the entrance hall, the pillars, and broken stone on the floors.
func _stones() -> void:
	var b := Batch.new()
	var en: Dictionary = _m.rooms[0]
	b.add("stairs-stone", (en.x + en.w / 2.0) * Fray.S, 0, (en.y + en.h) * Fray.S - 1.1, 2, Vector3(2.4, 1.5, 1.5))
	for p: Dictionary in _m.pillars:
		b.add("column", p.x * Fray.S, 0, p.y * Fray.S, 0, Vector3(3.4, 1.35, 3.4))
	for i in range(0, _m.rubble.size(), 3):
		var r: Dictionary = _m.rubble[i]
		b.add("bricks", r.x * Fray.S, 0, r.y * Fray.S, i % 4, Vector3.ONE * (0.35 + r.s * 0.06))
	for p in b.done({fogged = true}):
		_battle.thing(p[0], p[1], self)
