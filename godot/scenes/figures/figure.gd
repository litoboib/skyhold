## One person or champion: their body (a model of their own, or the usual one dressed by dress.gd), what they
## hold, how they move, and the shadow they throw. Whoever shows them says where they are and what they do.
class_name Figure
extends Node3D

const TALL := 1.3 / 1.8  ## the usual bodies are 1.8 m tall; champions stand 1.3 here
const ROLES := {tank = 0x5b7fb8, healer = 0x3fa86a, damage = 0xc4553c, enhancer = 0xd9a43a, sabotager = 0x8a5bb8}
const HAIR := [0x3b2a1e, 0x5e3d22, 0x1f1a17, 0xa87d43, 0x7a3318, 0x8a8478]
const BUILDS := [Vector3.ONE, Vector3(0.84, 1.07, 0.88), Vector3(1.16, 0.89, 1.14), Vector3(1.25, 1.04, 1.17)]
const STEADY := ["idle", "walk", "run"]

## The models a class or a role wears (MODELS in js/champions.js; T3ROLE in js/town3drig.js).
const CLASS_MODELS := {Mage = ["battlemage", "battlemage-petite"]}
const ROLE_MODELS := {tank = "tank-meshy", healer = "healer-meshy"}

var mixed := 0.15  ## seconds to go over from one move to another
var fights := false  ## in a battle: can light up and fade, and put down what they hold (say so before setup())
var held: Array[Node3D] = []  ## what they hold
var _in_hand: Array[Array] = []  # each piece of it: its shape, which bone, and how it lies there
var yaw := 0.0
var shaded := false  ## whether shadows fall on them
var grounded := false  ## a model from elsewhere, whose moves may wander off
var bones: Skeleton3D
var body: Node3D
var _player: AnimationPlayer
var _clips := {}
var _now := ""
var _solid: Array[MeshInstance3D] = []
var _over := Vector4.ONE  # what tint() and gleam() said last, and to how many paints
var _gleam := Vector3.ZERO
var _dyed := [0, 0]
var _paints: Array[ShaderMaterial] = []
var _faded := {}  # the same paints, see-through (made when first needed)
var _worn: Array[Array] = []  # who wears which paint, and what that is made of
var _pose := ""
var _posed := 0.0
var _rest: Transform3D
var _sits := false
static var _shadows := {}  # what each figure looks like to the sun, one mesh for all of it
static var _faces := {}
static var _kit := {}


## A number from a name, as the game makes it, so that the same champion always gets the same body and hair.
static func hash_of(called: String) -> int:
	var h := 0
	for i in called.length():
		h = (h * 31 + called.unicode_at(i)) & 0xffffffff
	return h


## The model champion c has to themself, or "" (rigOf in js/town3drig.js): their own, their class's or their role's,
## unless they were made to look otherwise.
static func own_model(c: Dictionary) -> String:
	if c.get("plain"):
		return ""
	var look: Variant = c.get("look")
	for part: String in look if look else {}:
		if part != "build" and look[part]:
			return ""
	if c.get("model"):
		return c.model
	var kind: Array = CLASS_MODELS.get(c.get("cls") if c.get("cls") else "", [])
	return kind[(hash_of(String(c.name)) >> 3) % kind.size()] if kind else ROLE_MODELS.get(c.role, "")


## c: who (name, role, cls, hero, col, model, look, eq, as in a save). rigs: the sizes of the models champions
## have of their own (town.json).
func setup(c: Dictionary, rigs := {}) -> void:
	var own := own_model(c)
	if own and rigs.has(own):
		_own(c, own, rigs[own])
	else:
		_usual(c)
	body.scale *= BUILDS[Dress.choice(c, "build")]
	_ready_to_move(float(hash_of(String(c.get("name", ""))) % 97) / 32)


## Someone with a whole model of their own and nothing to put on: clips says which of its moves are which.
func setup_model(path: String, clips: Dictionary, size: float, up: float, bright: float) -> void:
	_load(path)
	shaded = true
	grounded = true
	_clips = clips
	body.scale = Vector3.ONE * size
	body.position.y = up
	for m in _solid:
		var picture := (m.mesh.surface_get_material(0) as BaseMaterial3D).albedo_texture
		_wear(m, {picture = picture, tint = Vector4(bright, bright, bright, 1)})
	_shadow(path)
	_ready_to_move(0)


## One of the monsters, by its look in the rules' tables: which body, its skin or dye, its size.
func setup_monster(look: Dictionary, size: float) -> void:
	fights = true
	var kind: String = look.body
	_load("bodies/%s.glb" % kind)
	for what in _player.get_animation_list():
		_clips[String(what)] = what
	var dye: Array = look.get("tint") if look.get("tint") else [1, 1, 1]
	for m in _solid:
		if kind.begins_with("q-"):
			_wear(m, {picture = (m.mesh.surface_get_material(0) as BaseMaterial3D).albedo_texture, tint = Vector4(dye[0], dye[1], dye[2], 1)})
			continue
		var what := {picture = load(Models.MADE + "battle/skin-%s.png" % look.skin), crisp = true, skin = true, dye = Vector3(dye[0], dye[1], dye[2]), bone = float(look.get("bone", 0))}
		if look.get("ghost"):
			what.merge({ghost = true, tint = Vector4(1, 1, 1, 0.78), glow = Paint.light(Color.hex(0x1a2a55ff))})
		_wear(m, what)
	body.scale = Vector3.ONE * size
	if not look.get("ghost"):
		_shadow(kind)
	_ready_to_move(randf() * 2)


func length(what: String) -> float:
	return _player.get_animation(_clips[what]).length


func _ready_to_move(from: float) -> void:
	for m in _solid:
		m.layers = Paint.MAIN
	if grounded:
		for clip: String in _clips.values():
			_in_place(_player.get_animation(clip))
	_player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	_rest = body.transform
	pace("idle")
	_player.advance(from)


func _load(path: String) -> void:
	body = Node3D.new()
	add_child(body)
	var scene := (load(Models.MADE + path) as PackedScene).instantiate() as Node3D
	body.add_child(scene)
	bones = scene.find_children("*", "Skeleton3D", true, false)[0]
	_player = scene.find_children("*", "AnimationPlayer", true, false)[0]
	for m: MeshInstance3D in scene.find_children("*", "MeshInstance3D", true, false):
		_solid.append(m)


func _own(c: Dictionary, kind: String, rig: Dictionary) -> void:
	grounded = true
	_load("models/%s.glb" % kind)
	for what: String in rig.clips:
		if rig.clips[what]:
			_clips[what] = rig.clips[what]
	var scene := body.get_child(0) as Node3D
	scene.scale = Vector3.ONE * float(rig.s)
	scene.position = -Vector3(rig.cx, rig.y0, rig.cz) * float(rig.s)
	for m in _solid:
		_wear(m, {picture = (m.mesh.surface_get_material(0) as BaseMaterial3D).albedo_texture})
	var skin := _solid[0].skin
	var hands := {main = _hand("RightHand"), off = _hand("LeftHand")}
	var right := bones.find_bone(hands.main)
	if right < 0 or not c.get("eq"):
		_shadow(kind)
		return
	# (how large the hand's own measure is next to the usual figure's)
	var k := TALL / (_reach(bones) * bones.get_bone_global_rest(right).basis.get_scale().x)
	var hold := Basis(Vector3.BACK, PI / 2)
	var dress := Dress.new(c, skin, k, hold)
	dress.hold("main", hands.main)
	dress.hold("off", hands.off)
	held.append(_suit(dress.out, skin))
	_arm(c, "main", hands.main, k, hold, 1.0)
	_arm(c, "off", hands.off, k, hold, 0.75)
	_shadow("")


# What the bone of a hand is called (mixamorig:RightHand, however the ":" was written down).
func _hand(which: String) -> String:
	for i in bones.get_bone_count():
		if bones.get_bone_name(i).begins_with("mixamorig") and bones.get_bone_name(i).ends_with(which):
			return bones.get_bone_name(i)
	return ""


# How large something in this node's measure shows in the body's.
func _reach(node: Node3D) -> float:
	var k := 1.0
	while node != body:
		k *= node.scale.x
		node = node.get_parent()
	return k


func _usual(c: Dictionary) -> void:
	var h := hash_of(String(c.get("name", "")))
	var healer: bool = c.role == "healer"
	var frame := Dress.choice(c, "frame")
	var kind: String = (
		["", "q-male-peasant", "q-female-peasant"][frame] if frame else ("q-female-peasant" if healer or h & 1 else "q-male-peasant")
	)
	_load("bodies/%s.glb" % kind)
	for what in _player.get_animation_list():
		_clips[String(what)] = what
	var cloth: Vector3 = Paint.light(Color(c.col) if c.get("hero") and c.get("col") else Color.hex(ROLES[c.role] << 8 | 255), 1.9)
	if healer and not frame:
		cloth = Paint.light(Color("fff6db"), 3)
	var hair := Paint.light(Color("ffdf8c") if healer and not frame else Color.hex(HAIR[(h >> 1) % 6] << 8 | 255), 1.5)
	var cut := Dress.choice(c, "cut")
	for m: MeshInstance3D in _solid.duplicate():
		var tint := Vector3.ONE
		var of := String(m.name)
		if of.contains("Shirt"):
			tint = Paint.light(Color.hex(Dress.hue(c, "dye") << 8 | 255), 2.5) if Dress.hue(c, "dye") else cloth
		elif of.contains("Hair"):
			tint = Paint.light(Color.hex(Dress.hue(c, "hair") << 8 | 255), 1.4) if Dress.hue(c, "hair") else hair
			if cut:
				_solid.erase(m)
				m.queue_free()
				continue
		elif of.contains("Superhero"):
			if Dress.choice(c, "face"):
				m.mesh = _with_face(m, Dress.choice(c, "face"))
			if Dress.hue(c, "skin"):
				tint = Paint.light(Color.hex(Dress.hue(c, "skin") << 8 | 255))
		var picture := (m.mesh.surface_get_material(0) as BaseMaterial3D).albedo_texture
		_wear(m, {picture = picture, tint = Vector4(tint.x, tint.y, tint.z, 1)})
	var skin := _solid[0].skin
	var dress := Dress.new(c, skin)
	dress.hold("main", "hand_r")
	dress.hold("off", "hand_l")
	if fights:
		held.append(_suit(dress.out, skin))
		dress = Dress.new(c, skin)
	dress.wear()
	_suit(dress.out, skin)
	# (the pieces of the kit lie in the hand a little otherwise than those made here)
	_arm(c, "main", "hand_r", 1, Basis(Vector3.RIGHT, 1.22), 1)
	_arm(c, "off", "hand_l", 1, Basis(Vector3.RIGHT, PI / 2), 1)
	body.scale = Vector3.ONE * TALL * float({tank = 1.12, sabotager = 0.9}.get(c.role, 1.0))
	_shadow("")


# The same body with another jaw: 1 round, 2 angular, 3 broad (reshape in js/atelier.js).
static func _with_face(m: MeshInstance3D, face: int) -> Mesh:
	var key := [m.mesh, face]
	if _faces.has(key):
		return _faces[key]
	var out := ArrayMesh.new()
	for s in m.mesh.get_surface_count():
		var a := m.mesh.surface_get_arrays(s)
		var spots: PackedVector3Array = a[Mesh.ARRAY_VERTEX]
		var which: PackedInt32Array = a[Mesh.ARRAY_BONES]
		var how: PackedFloat32Array = a[Mesh.ARRAY_WEIGHTS]
		var each := which.size() / spots.size()
		for i in spots.size():
			if m.skin.get_bind_name(which[i * each]) != "Head" or how[i * each] <= 0.5:
				continue
			var local := m.skin.get_bind_pose(which[i * each])
			var v := local * spots[i]
			var jaw := clampf((0.12 - v.y) / 0.13, 0, 1)
			v.x *= 1 + [0.2, -0.16, 0.32][face - 1] * jaw
			v.y += [0.019, -0.018, 0.0][face - 1] * jaw
			v.z += [0.0, 0.008, 0.006][face - 1] * jaw
			spots[i] = local.affine_inverse() * v
		a[Mesh.ARRAY_VERTEX] = spots
		out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
		out.surface_set_material(s, m.mesh.surface_get_material(s))
	_faces[key] = out
	return out


# (No shadow falls on a champion: they must stand out wherever they are.)
func _wear(m: MeshInstance3D, what: Dictionary) -> void:
	what.open = not shaded
	if fights and not what.get("glow"):
		what.glow = Vector3.ONE * 1e-6
	var paint := Paint.make(what)
	m.material_override = paint
	_paints.append(paint)
	if fights:
		_worn.append([m, paint, what])


# What they wear, as one more mesh moved by the same bones.
func _suit(shapes: Shapes, skin: Skin) -> MeshInstance3D:
	if not shapes.size():
		return null
	var m := MeshInstance3D.new()
	m.mesh = shapes.mesh()
	m.skin = skin
	_solid[0].get_parent().add_child(m)
	m.skeleton = m.get_path_to(bones)
	_wear(m, {corners = true})
	_solid.append(m)
	return m


static func _pieces(what: String) -> Array:
	if _kit.is_empty():
		for p in Models.parts("town/kit.glb"):
			var called: String = p[4]
			(_kit.get_or_add(called.substr(0, called.rfind("-")), []) as Array).append(p)
	return _kit.get(what, [])


# A sword, an axe or a shield of the kit, in the hand.
func _arm(c: Dictionary, slot: String, bone: String, k: float, hold: Basis, shield: float) -> void:
	var key := Dress.item(c, slot)
	if not Dress.HELD.has(key) or (slot == "main" and key in ["shield", "buckler"]):
		return
	var guard := key in ["shield", "buckler"]
	var turn := Basis(Vector3.BACK, PI / 2) if guard else hold
	var s: float = Dress.HELD[key][1] * k * (shield if guard else 1.0)
	var hand := BoneAttachment3D.new()
	bones.add_child(hand)
	hand.bone_name = bone
	for p: Array in _pieces(Dress.HELD[key][0]):
		var at := Transform3D(turn * Basis.from_scale(Vector3.ONE * s), (Vector3(0.05, 0.05, 0) if guard else Vector3(-0.03, 0.09, 0)) * k)
		var m := MeshInstance3D.new()
		m.mesh = p[0]
		m.transform = at * (p[1] as Transform3D)
		m.layers = Paint.MAIN
		hand.add_child(m)
		_wear(m, {picture = p[2]})
		_in_hand.append([p[0], bone, m.transform])
	held.append(hand)


# Their shadow: everything the bones move, in one go. (The same for all who have the same model.)
func _shadow(same: String) -> void:
	var mesh: ArrayMesh = _shadows.get(same)
	if not mesh:
		var spots := PackedVector3Array()
		var which := PackedInt32Array()
		var how := PackedFloat32Array()
		var index := PackedInt32Array()
		for m in _solid:
			# (Each part is stored in a measure of its own, which its skin undoes: all go into the first one's.)
			var fit := _solid[0].skin.get_bind_pose(0).affine_inverse() * m.skin.get_bind_pose(0)
			for s in m.mesh.get_surface_count():
				var a := m.mesh.surface_get_arrays(s)
				var from := spots.size()
				spots.append_array(fit * (a[Mesh.ARRAY_VERTEX] as PackedVector3Array))
				which.append_array(a[Mesh.ARRAY_BONES])
				how.append_array(a[Mesh.ARRAY_WEIGHTS])
				for i: int in a[Mesh.ARRAY_INDEX]:
					index.append(from + i)
		for h in _in_hand:
			_shade_in_hand(h, spots, which, how, index)
		var all := []
		all.resize(Mesh.ARRAY_MAX)
		all[Mesh.ARRAY_VERTEX] = spots
		all[Mesh.ARRAY_BONES] = which
		all[Mesh.ARRAY_WEIGHTS] = how
		all[Mesh.ARRAY_INDEX] = index
		mesh = ArrayMesh.new()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, all)
		if same:
			_shadows[same] = mesh
	var s := MeshInstance3D.new()
	s.mesh = mesh
	s.skin = _solid[0].skin
	s.layers = Paint.SHADE
	s.material_override = Paint.shade()
	_solid[0].get_parent().add_child(s)
	s.skeleton = s.get_path_to(bones)


# What lies in a hand throws its shadow with the rest: as if it hung on that one bone.
func _shade_in_hand(h: Array, spots: PackedVector3Array, which: PackedInt32Array, how: PackedFloat32Array, index: PackedInt32Array) -> void:
	var skin := _solid[0].skin
	var bone := bones.find_bone(h[1])
	var bind := -1
	for i in skin.get_bind_count():
		if skin.get_bind_bone(i) == bone or skin.get_bind_name(i) == h[1]:
			bind = i
	if bind < 0:
		return
	var at := skin.get_bind_pose(bind).affine_inverse() * (h[2] as Transform3D)
	var each := roundi(float(which.size()) / spots.size())
	for s in (h[0] as Mesh).get_surface_count():
		var a := (h[0] as Mesh).surface_get_arrays(s)
		var from := spots.size()
		var more: PackedVector3Array = at * (a[Mesh.ARRAY_VERTEX] as PackedVector3Array)
		spots.append_array(more)
		for i in more.size():
			for k in each:
				which.append(bind)
				how.append(0.0 if k else 1.0)
		for i: int in a[Mesh.ARRAY_INDEX]:
			index.append(from + i)


# Champions move under the game's control: the hips keep their height but not any drift over the ground.
static func _in_place(a: Animation) -> void:
	if a.has_meta("in_place"):
		return
	a.set_meta("in_place", true)
	for t in a.get_track_count():
		var of := String(a.track_get_path(t)).to_lower()
		if a.track_get_type(t) != Animation.TYPE_POSITION_3D or not ("hips" in of or "pelvis" in of or "root" in of):
			continue
		var first: Vector3 = a.track_get_key_value(t, 0)
		for k in a.track_get_key_count(t):
			var v: Vector3 = a.track_get_key_value(t, k)
			a.track_set_key_value(t, k, Vector3(first.x, v.y, first.z))


## A colour over all of them: struck, burning, fading away (times this).
func tint(by: Vector4) -> void:
	if by == _over and _dyed[0] == _paints.size():
		return
	_over = by
	_dyed[0] = _paints.size()
	for p in _paints:
		p.set_shader_parameter("over", by)


## Light of their own, on top of what falls on them: struck, chilled, casting.
func gleam(by: Vector3) -> void:
	if by == _gleam and _dyed[1] == _paints.size():
		return
	_gleam = by
	_dyed[1] = _paints.size()
	for p in _paints:
		p.set_shader_parameter("glow", by)


## How much of them can be seen (1: they are solid).
func fade(much: float) -> void:
	for w in _worn:
		var paint: ShaderMaterial = w[1]
		if much < 1:
			if not _faded.has(paint):
				var what: Dictionary = w[2].duplicate()
				what.ghost = true
				_faded[paint] = Paint.make(what)
				_paints.append(_faded[paint])
			paint = _faded[paint]
			var t: Vector4 = w[2].get("tint", Vector4.ONE)
			paint.set_shader_parameter("tint", Vector4(t.x, t.y, t.z, t.w * much))
		if w[0].material_override != paint:
			w[0].material_override = paint


## Whether they know this move.
func knows(what: String) -> bool:
	return _clips.has(what)


## Whether the move they are at has come to its end.
func done() -> bool:
	return not _player.is_playing()


## idle, walk, run, attack, shoot, heal or death. speed: how fast it goes.
func pace(what: String, again := false, speed := 1.0) -> void:
	if what == _now and not again:
		_player.speed_scale = speed
		return
	_now = what
	var clip: String = _clips.get(what, _clips.get("shoot" if what == "heal" else "idle", _clips.idle))
	_player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR if what in STEADY else Animation.LOOP_NONE
	if again:
		_player.stop(true)
	_player.speed_scale = speed
	_player.play(clip, mixed)


func face(to: float, dt: float) -> void:
	yaw = lerp_angle(yaw, to, minf(1, dt * 12))
	rotation.y = yaw


## Moves them on by dt. pose: what they are busy with (Work, Eat, Sit, Sleep, Talk or nothing), laid over how
## they stand (townMotion in js/town3dfig.js); t: the time in town.
func move(dt: float, pose := "", t := 0.0) -> void:
	_player.advance(dt)
	if pose != _pose:
		_pose = pose
		_posed = 0
		body.transform = _rest
	if not pose:
		return
	_posed += dt * 3.6
	var much := minf(1, _posed)
	var wave := sin(t * 3.6 + position.x)
	match pose:
		"Sleep":
			body.transform = _rest * Transform3D(Basis(Vector3.RIGHT, -1.54 * much), Vector3.ZERO)
			body.position.y += much * (0.21 + 0.012 * sin(t * 2))
		"Sit", "Eat":
			body.position.y = _rest.origin.y - 0.21 * much
			for side: String in ["l", "r"]:
				_bend("thigh_" + side, -1.22 * much)
				_bend("calf_" + side, 1.22 * much)
			_bend("spine_02", 0.14 * much)
			if pose == "Eat":
				_bend("upperarm_r", -0.55 * much)
				_bend("lowerarm_r", (-1.25 - 0.62 * wave) * much)
				_bend("Head", (0.12 + 0.1 * wave) * much)
		"Work":
			_bend("spine_01", (0.28 + 0.16 * wave) * much)
			_bend("upperarm_r", (-0.92 + 0.6 * wave) * much)
			_bend("lowerarm_r", (-0.45 + 0.26 * wave) * much)
		"Talk":
			_bend("Head", 0.11 * wave * much)


## Sits down on the ground (k: how far, 0 to 1), over whatever they do. Call it after move().
func sit(k: float) -> void:
	if not k:
		if _sits:
			body.position.y = _rest.origin.y
			_sits = false
		return
	_sits = true
	body.position.y = _rest.origin.y - 0.42 * k
	for side: String in ["l", "r"]:
		_bend("thigh_" + side, -1.75 * k)
		_bend("calf_" + side, 1.7 * k)
	_bend("spine_01", 0.2 * k)
	_bend("Head", 0.12 * k)


# Bends a joint forward, whichever way its bone lies.
func _bend(bone: String, by: float) -> void:
	var i := bones.find_bone(bone)
	if i < 0:
		return
	var lies := bones.get_bone_global_pose(i).basis.orthonormalized()
	var axis := (lies.inverse() * Vector3.RIGHT).normalized()
	bones.set_bone_pose_rotation(i, bones.get_bone_pose_rotation(i) * Quaternion(axis, by))
