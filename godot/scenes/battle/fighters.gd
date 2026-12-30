## Everyone in a battle (d3Figures in js/delve3dfig.js): a figure for each champion, for each monster once the party
## sees it, and for whoever fights beside them; and the rings under the champions.
class_name Fighters
extends Node3D

## The nearest goblins to the party that have the full body, if they are this near; the others the light one. Whoever has
## it keeps it a little longer, so that two do not swap to and fro.
const FULL := {most = 3, near = 100.0, more = 1, further = 20.0}
const READY := 400.0  ## monsters this near are built before they can be seen, one in each picture

var _battle: BattleView
var _all := {}  # by Fray.id
var _rings := MultiMesh.new()
var _circle := MultiMeshInstance3D.new()
var _first := true
var _wait := 0
var on_guard := false  ## some monster is after the party
var won := INF  ## so long ago (s) the party took a place from the monsters, with none of them after it now
## So many pictures more in which the champions are drawn with the paints of see-through figures and of the healer's
## stream, all but as usual: a phone stands still a moment for a paint it meets for the first time.
var _opening := 2


func _init(of: BattleView) -> void:
	_battle = of
	_rings.transform_format = MultiMesh.TRANSFORM_3D
	_rings.use_colors = true
	_rings.mesh = _hoop()
	_rings.custom_aabb = AABB(Vector3.ONE * -500, Vector3.ONE * 1000)
	_circle.multimesh = _rings
	_circle.layers = Paint.MAIN
	_circle.material_override = Paint.make({corners = true, plain = true, through = true, both = true, order = 1, tint = Vector4(1, 1, 1, 0.85)})
	add_child(_circle)


func _get_or_make(o: Dictionary, monster: bool) -> Fighter:
	var id := Fray.id(o)
	if not _all.has(id):
		Paint.night = true
		Paint.melts = monster
		var f := Fighter.new(_battle, o, monster)
		Paint.night = false
		Paint.melts = false
		add_child(f)
		_all[id] = f
	return _all[id]


## The figure of champion or monster o, if there is one.
func body(o: Dictionary) -> Fighter:
	return _all.get(Fray.id(o))


## Toward the left hand of champion u and a little ahead, as they stand there now (in the rules' angles).
func left_of(u: Dictionary) -> float:
	var f: Fighter = _all.get(Fray.id(u))
	return (PI / 2 - f._figure.rotation.y if f and f._figure else Fray.num(u, "face")) - PI * 0.3


## Where the far end of what this champion holds is now (Vector3.INF: they are not there to be seen).
func tip(who: Dictionary) -> Vector3:
	var f: Fighter = _all.get(Fray.id(who))
	return f._figure.global_transform * f._figure.end_of("main") if f and f._figure else Vector3.INF


# Whether a figure, or its shadow, may be on the screen: the light stands 7 high, so the further off, the longer
# the shadow.
func _seen(at: Vector3, light: Vector3, big := 1.0) -> bool:
	var far := 3.0 if _battle.field else Vector2(at.x - light.x, at.z - light.z).length()
	return _battle.sees(Vector3(at.x, 0.6 * big, at.z), (1.6 + 0.35 * far) * big)


func step(dt: float, gone: float) -> void:
	won = INF
	for k: Dictionary in Fray.list(Fray.R.map, "camps"):
		won = minf(won, 4 - Fray.num(k, "cheer")) if Fray.yes(k.get("freed")) and Fray.num(k, "cheer") > 0 else won
	on_guard = Fray.moves and Fray.R.gobs.any(func(o: Dictionary) -> bool: return not o.dead and Fray.yes(o.get("aggro")))
	if won < 3 and on_guard:
		won = INF
	var R := Fray.R
	var keep := {}
	var lead: Dictionary = R.lead if R.get("lead") else R.units[0]
	var light := Vector3(lead.x * Fray.S - 2.5, 7, lead.y * Fray.S + 3.5)
	var aim: Variant = R.get("pv")
	var heals: bool = aim != null and aim.get("ring") != null and Fray.yes(aim.ring.get("heal"))
	for u: Dictionary in R.units:
		var f := _get_or_make(u, false)
		keep[Fray.id(u)] = true
		if not _wait:
			f.dressed()
		f.step(dt, gone)
		f.flow(dt, _opening > 0)
		f.visible = _seen(f.position, light)
		f.fade(0.35 if Fray.num(u, "hid") > 0 else (0.45 if heals and not Fray.apart(u, aim.u) < aim.ring.r else (0.999 if _opening else 1.0)))
	_opening = maxi(0, _opening - 1)
	if _first:
		_ready_soon(lead, keep)
	for g in Fray.lit:
		var f: Fighter = _all.get(g.get("vid"))
		if not f:
			f = _get_or_make(g, true)
			_first = false
		keep[Fray.id(g)] = true
		f.step(dt, gone)
		f.show_it(not g.get("risen") and not f.is_gone() and _seen(f.position, light, 1.6 if g.get("boss") else 1.0))
	# Now and then: who is out of sight but still there, and who may soon be seen.
	_wait = (_wait + 1) % 4
	if _first or not _wait:
		_bodies()
	if not _wait:
		for g: Dictionary in R.gobs:
			if g.has("vid") and not keep.has(g.vid) and _all.has(g.vid) and not g.get("breach"):
				_all[g.vid].visible = false
				keep[g.vid] = true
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
		if keep.has(id):
			continue
		if _all[id].monster and _wait:
			_all[id].visible = false
			continue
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
	if _first and list.any(func(g: Dictionary) -> bool: return CrowdMesh.has(Fray.look_of(g).get("pack", ""))):
		_ready_kinds()


# The warchief may call a kind that is not here yet: every light body is worked out before the first picture, once
# for as long as the game is open.
static func _ready_kinds() -> void:
	while ready_kind():
		pass


## Works out the next of them. False: all are.
static func ready_kind() -> bool:
	for kind: Dictionary in Fray.looks().kinds.values():
		var pack: String = kind.get("look", {}).get("pack", "")
		if not CrowdMesh.has(pack) or CrowdMesh.ready(pack) or not Models.rigs().has(pack):
			continue
		var f := Figure.new()
		f.setup_own(pack, Models.rigs()[pack], 1, OwnArms.of(pack).filter(func(a: Dictionary) -> bool: return a.horn == null), true)
		f.free()
		return CrowdMesh.ready(pack)
	return false


# Who of the goblins in sight has the full body.
func _bodies() -> void:
	var near: Array[Array] = []
	for f: Fighter in _all.values():
		if not f.monster or not f.has_light_body():
			continue
		var far := INF
		for u: Dictionary in Fray.R.units if f.visible else []:
			if not u.dead:
				far = minf(far, Fray.apart(f.o, u))
		if far <= FULL.near + (0.0 if f.light_body else FULL.further):
			near.append([far, f])
		elif not f.light_body:
			f.wear_light_body(true)
	near.sort_custom(func(a: Array, b: Array) -> bool: return a[0] < b[0])
	for i in near.size():
		var f: Fighter = near[i][1]
		var on: bool = i < FULL.most or (not f.light_body and i < FULL.most + FULL.more)
		if on == f.light_body:
			f.wear_light_body(not on)


# The rings on the ground. Where two cross, the nearer lies on top.
func _ring() -> void:
	var on: Array[Fighter] = []
	for f: Fighter in _all.values():
		if f.ringed and f.visible and not f.o.get("guard"):
			on.append(f)
	on.sort_custom(func(a: Fighter, b: Fighter) -> bool: return a.position.z < b.position.z)
	if _rings.instance_count < on.size():
		_rings.instance_count = on.size() + 4
	_rings.visible_instance_count = on.size()
	_circle.visible = not on.is_empty()
	for i in on.size():
		_rings.set_instance_transform(i, Transform3D(Basis.IDENTITY, on[i].position + Vector3(0, 0.025, 0)))
		_rings.set_instance_color(i, on[i].ring_hue.srgb_to_linear())


# One ring on the ground.
static func _hoop() -> ArrayMesh:
	var spots := PackedVector3Array()
	var hues := PackedColorArray()
	var index := PackedInt32Array()
	for i in 25:
		var v := Vector3(cos(TAU * i / 24), 0, sin(TAU * i / 24))
		var n := spots.size()
		spots.append_array([v * 0.27, v * 0.34])
		hues.append_array([Color.WHITE, Color.WHITE])
		if i:
			index.append_array([n, n - 1, n - 2, n, n + 1, n - 1])
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = spots
	a[Mesh.ARRAY_COLOR] = hues
	a[Mesh.ARRAY_INDEX] = index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	return out
