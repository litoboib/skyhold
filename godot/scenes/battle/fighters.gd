## Everyone in a battle (d3Figures in js/delve3dfig.js): a figure for each champion, for each monster once the party
## sees it, and for whoever fights beside them; and the rings under the champions.
class_name Fighters
extends Node3D

const READY := 400.0  ## monsters this near are built before they can be seen, one in each picture

static var _rigs := {}
var _battle: Battle
var _all := {}  # by Fray.id
var _rings := ArrayMesh.new()
var _circle := MeshInstance3D.new()
var _first := true


static func rigs() -> Dictionary:
	if _rigs.is_empty():
		_rigs = JSON.parse_string(FileAccess.get_file_as_string(Models.MADE + "town/town.json")).rigs
	return _rigs


func _init(of: Battle) -> void:
	_battle = of
	_circle.mesh = _rings
	_circle.layers = Paint.MAIN
	_circle.material_override = Paint.make({corners = true, plain = true, through = true, both = true, order = 1, tint = Vector4(1, 1, 1, 0.85)})
	add_child(_circle)


func _get_or_make(o: Dictionary, monster: bool) -> Fighter:
	var id := Fray.id(o)
	if not _all.has(id):
		Paint.night = true
		var f := Fighter.new(_battle, o, monster)
		Paint.night = false
		add_child(f)
		_all[id] = f
	return _all[id]


# Whether a figure, or its shadow, may be on the screen: the light stands 7 high, so the further off, the longer
# the shadow.
func _seen(at: Vector3, light: Vector3, big := 1.0) -> bool:
	var far := 3.0 if _battle.field else Vector2(at.x - light.x, at.z - light.z).length()
	return _battle.sees(Vector3(at.x, 0.6 * big, at.z), (1.6 + 0.35 * far) * big)


func step(dt: float, gone: float) -> void:
	var R := Fray.R
	var keep := {}
	var lead: Dictionary = R.lead if R.get("lead") else R.units[0]
	var light := Vector3(lead.x * Fray.S - 2.5, 7, lead.y * Fray.S + 3.5)
	var aim: Variant = R.get("pv")
	var heals: bool = aim != null and aim.get("ring") != null and Fray.yes(aim.ring.get("heal"))
	for u: Dictionary in R.units:
		var f := _get_or_make(u, false)
		keep[Fray.id(u)] = true
		f.step(dt, gone)
		f.flow(dt)
		f.visible = _seen(f.position, light)
		f.fade(0.35 if Fray.num(u, "hid") > 0 else (0.45 if heals and not Fray.apart(u, aim.u) < aim.ring.r else 1.0))
	if _first:
		_ready_soon(lead, keep)
	for g: Dictionary in R.gobs:
		if g.get("breach"):
			continue
		var show: bool = R.t >= Fray.num(g, "spawnAt") and Fray.in_sight(g)
		var f: Fighter = _all.get(g.get("vid"))
		if not f and not show:
			continue
		if not f:
			f = _get_or_make(g, true)
			_first = false
		keep[Fray.id(g)] = true
		if show:
			f.step(dt, gone)
		f.visible = show and not g.get("risen") and not (g.dead and f.look.get("ghost")) and _seen(f.position, light, 1.6 if g.get("boss") else 1.0)
	if not _first:
		_ready_soon(lead, keep)
	_first = false
	for k: Dictionary in Fray.list(R, "clones"):
		var id := Fray.id(k)
		keep[id] = true
		var f: Fighter = _all.get(id)
		if not f:
			if k.get("guard"):
				f = _get_or_make(k, false)
			else:
				# A shadow clone, or one of the dead: a dark ghost of a champion.
				var like: Dictionary = k.duplicate()
				like.c = R.units[0].c
				like.vid = id
				f = _get_or_make(like, false)
				f.o = k
				f.ghostly(Color.hex(0xa8d49cff if k.get("minion") else 0x5a4a8aff))
		f.step(dt, gone)
		f.visible = _seen(f.position, light)
	for id: int in _all.keys():
		if not keep.has(id):
			_all[id].queue_free()
			_all.erase(id)
	_ring()


# A monster's figure takes a while to build: the nearest of every kind stands ready before the first picture, and
# the others are built before they can be seen, one at a time.
func _ready_soon(lead: Dictionary, keep: Dictionary) -> void:
	var first := {}
	var next := {}
	var how := READY
	for g: Dictionary in Fray.R.gobs:
		if g.dead or g.get("breach"):
			continue
		if g.has("vid") and _all.has(g.vid):
			keep[g.vid] = true
			continue
		var far := Fray.apart(g, lead)
		if _first:
			var kind := str([g.get("family"), g.get("k"), Fray.yes(g.get("boss"))])
			if not first.has(kind) or far < first[kind][1]:
				first[kind] = [g, far]
		elif far < how:
			how = far
			next = g
	var list: Array = first.values().map(func(a: Array) -> Dictionary: return a[0]) if _first else ([next] if next else [])
	for g: Dictionary in list:
		_get_or_make(g, true).visible = false
		keep[Fray.id(g)] = true


# The rings on the ground, in one mesh. Where two cross, the nearer lies on top.
func _ring() -> void:
	var on: Array[Fighter] = []
	for f: Fighter in _all.values():
		if f.ringed and f.visible and not f.o.get("guard"):
			on.append(f)
	on.sort_custom(func(a: Fighter, b: Fighter) -> bool: return a.position.z < b.position.z)
	_rings.clear_surfaces()
	_circle.visible = not on.is_empty()
	if on.is_empty():
		return
	var spots := PackedVector3Array()
	var hues := PackedColorArray()
	var index := PackedInt32Array()
	for f in on:
		var c := f.ring_hue.srgb_to_linear()
		for i in 25:
			var v := Vector3(cos(TAU * i / 24), 0, sin(TAU * i / 24))
			var n := spots.size()
			for r: float in [0.27, 0.34]:
				spots.append(f.position + v * r + Vector3(0, 0.025, 0))
				hues.append(c)
			if i:
				index.append_array([n, n - 1, n - 2, n, n + 1, n - 1])
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = spots
	a[Mesh.ARRAY_COLOR] = hues
	a[Mesh.ARRAY_INDEX] = index
	_rings.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
