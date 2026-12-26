## Builds one mesh out of many small painted shapes, laid out as three.js lays out its own (which is what
## today's game is made of): boxes, tubes, balls and rings, each with a colour, and a bone if it hangs on one.
class_name Shapes

var spots := PackedVector3Array()
var faces := PackedVector3Array()
var colors := PackedColorArray()
var uvs := PackedVector2Array()  ## where on their picture (only what box() makes knows)
var index := PackedInt32Array()
var bones := PackedInt32Array()
var weights := PackedFloat32Array()
var bone := -1  ## the bone that what is added hangs on, and where that is (bind)
var bind := Transform3D.IDENTITY
var flat := false  ## each side a plane of its own


## A colour as in the game's code (0xffcc00), as light.
static func hue(hex: int) -> Color:
	return Color.hex(hex << 8 | 255).srgb_to_linear()


func size() -> int:
	return spots.size()


## Adds a shape: [corners, which way each looks, three by three which make a side].
func add(shape: Array, color: Color, at := Transform3D.IDENTITY) -> void:
	var from := spots.size()
	var here := bind * at
	var turn := here.basis.inverse().transposed()
	var over := here.basis.determinant() < 0
	var p: PackedVector3Array = shape[0]
	var n: PackedVector3Array = shape[1]
	var t: PackedInt32Array = shape[2]
	if flat:
		for i in range(0, t.size(), 3):
			var a := here * p[t[i]]
			var b := here * p[t[i + 1]]
			var c := here * p[t[i + 2]]
			var look := (b - a).cross(c - a).normalized()
			for v: Vector3 in [a, c, b]:
				_corner(v, look, color)
			for k in 3:
				index.append(from + i + k)
		return
	for i in p.size():
		_corner(here * p[i], (turn * n[i]).normalized(), color)
	if shape.size() > 3:
		uvs.append_array(shape[3])
	# (Godot sees a side from where its corners run clockwise, three.js from where they do not)
	for i in range(0, t.size(), 3):
		index.append(from + t[i])
		index.append(from + t[i + (1 if over else 2)])
		index.append(from + t[i + (2 if over else 1)])


func _corner(at: Vector3, look: Vector3, color: Color) -> void:
	spots.append(at)
	faces.append(look)
	colors.append(color)
	if bone >= 0:
		bones.append_array([bone, 0, 0, 0])
		weights.append_array([1.0, 0.0, 0.0, 0.0])


func mesh() -> ArrayMesh:
	var out := ArrayMesh.new()
	if spots.is_empty():
		return out
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = spots
	a[Mesh.ARRAY_NORMAL] = faces
	a[Mesh.ARRAY_COLOR] = colors
	a[Mesh.ARRAY_INDEX] = index
	if uvs.size() == spots.size():
		a[Mesh.ARRAY_TEX_UV] = uvs
	if bones:
		a[Mesh.ARRAY_BONES] = bones
		a[Mesh.ARRAY_WEIGHTS] = weights
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	return out


## Turned round z by rz, then moved to (x, y, z).
static func put(x: float, y: float, z: float, rz := 0.0, scaled := Vector3.ONE) -> Transform3D:
	return Transform3D(Basis(Vector3.BACK, rz) * Basis.from_scale(scaled), Vector3(x, y, z))


static func box(w: float, h: float, d: float) -> Array:
	var p := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedInt32Array()
	var uv := PackedVector2Array()
	for axis in 3:
		for side: int in [1, -1]:
			var out := Vector3.ZERO
			out[axis] = side
			var u := Vector3.ZERO
			u[(axis + 1) % 3] = side
			var v := out.cross(u)
			var from := p.size()
			for c: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
				var at := out + u * c.x + v * c.y
				p.append(at * Vector3(w, h, d) / 2)
				n.append(out)
				var q := Vector2(-at.z * side, -at.y) if axis == 0 else (Vector2(at.x, at.z * side) if axis == 1 else Vector2(at.x * side, -at.y))
				uv.append((q + Vector2.ONE) / 2)
			t.append_array([from, from + 1, from + 2, from, from + 2, from + 3])
	return [p, n, t, uv]


## A tube with lids, or a cone when one end has no width.
static func tube(top: float, foot: float, h: float, sides: int) -> Array:
	var p := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedInt32Array()
	var uv := PackedVector2Array()
	var slope := (foot - top) / h
	for row in 2:
		for i in sides + 1:
			var a := TAU * i / sides
			var r := foot if row else top
			p.append(Vector3(r * sin(a), -h / 2 if row else h / 2, r * cos(a)))
			n.append(Vector3(sin(a), slope, cos(a)).normalized())
			uv.append(Vector2(float(i) / sides, row))
	for i in sides:
		var a := i
		var b := sides + 1 + i
		if top > 0:
			t.append_array([a, b, a + 1])
		if foot > 0:
			t.append_array([b, b + 1, a + 1])
	for side: int in [1, -1]:
		var r := top if side > 0 else foot
		if r <= 0:
			continue
		var mid := p.size()
		p.append(Vector3(0, h / 2 * side, 0))
		uv.append(Vector2(0.5, 0.5))
		n.append(Vector3(0, side, 0))
		for i in sides + 1:
			var a := TAU * i / sides
			p.append(Vector3(r * sin(a), h / 2 * side, r * cos(a)))
			uv.append(Vector2(cos(a), sin(a) * side) / 2 + Vector2(0.5, 0.5))
			n.append(Vector3(0, side, 0))
		for i in sides:
			t.append_array([mid + 1 + i, mid + 2 + i, mid] if side > 0 else [mid + 2 + i, mid + 1 + i, mid])
	return [p, n, t, uv]


static func cone(r: float, h: float, sides: int) -> Array:
	return tube(0, r, h, sides)


static func ball(r: float, around: int, down: int, to := PI) -> Array:
	var p := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedInt32Array()
	for j in down + 1:
		var b := to * j / down
		for i in around + 1:
			var a := TAU * i / around
			var v := Vector3(-cos(a) * sin(b), cos(b), sin(a) * sin(b))
			p.append(v * r)
			n.append(v)
	for j in down:
		for i in around:
			var a := j * (around + 1) + i + 1
			var b := a - 1
			var c := b + around + 1
			if j:
				t.append_array([a, b, c + 1])
			if j < down - 1 or to < PI:
				t.append_array([b, c, c + 1])
	return [p, n, t]


static func hoop(r: float, thick: float, sides: int, around: int, arc := TAU) -> Array:
	var p := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedInt32Array()
	for j in sides + 1:
		var v := TAU * j / sides
		for i in around + 1:
			var u := arc * i / around
			var mid := Vector3(cos(u), sin(u), 0)
			var out := mid * cos(v) + Vector3(0, 0, sin(v))
			p.append(mid * r + out * thick)
			n.append(out)
	for j in range(1, sides + 1):
		for i in range(1, around + 1):
			var a := (around + 1) * j + i - 1
			var b := (around + 1) * (j - 1) + i - 1
			t.append_array([a, b, a + 1, b, b + 1, a + 1])
	return [p, n, t]


## One mesh of the shapes of several ([mesh, where] each), for their shadow.
static func joined(parts: Array) -> ArrayMesh:
	var spots := PackedVector3Array()
	var index := PackedInt32Array()
	for p: Array in parts:
		for s in (p[0] as Mesh).get_surface_count():
			var a := (p[0] as Mesh).surface_get_arrays(s)
			var from := spots.size()
			spots.append_array((p[1] as Transform3D) * (a[Mesh.ARRAY_VERTEX] as PackedVector3Array))
			if a[Mesh.ARRAY_INDEX]:
				for i: int in a[Mesh.ARRAY_INDEX]:
					index.append(from + i)
			else:
				index.append_array(range(from, spots.size()))
	var all := []
	all.resize(Mesh.ARRAY_MAX)
	all[Mesh.ARRAY_VERTEX] = spots
	all[Mesh.ARRAY_INDEX] = index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, all)
	return out
