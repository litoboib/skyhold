## One person or champion: their body (a model of their own, or the usual one dressed by dress.gd), what they
## hold, how they move, and the shadow they throw. Whoever shows them says where they are and what they do.
class_name Figure
extends Node3D

const TALL := 1.3 / 1.8  ## the usual bodies are 1.8 m tall; champions stand 1.3 here
const ROLES := {tank = 0x5b7fb8, healer = 0x3fa86a, damage = 0xc4553c, enhancer = 0xd9a43a, sabotager = 0x8a5bb8}
const HAIR := [0x3b2a1e, 0x5e3d22, 0x1f1a17, 0xa87d43, 0x7a3318, 0x8a8478]
const BUILDS := [Vector3.ONE, Vector3(0.84, 1.07, 0.88), Vector3(1.16, 0.89, 1.14), Vector3(1.25, 1.04, 1.17)]
const HANDS := {main = "RightHand", off = "LeftHand"}
## How things point on a champion who faces us: a blade ahead and a little up, its edge down; a shield's face to the left.
const AHEAD := Basis(Vector3(-1, 0, 0), Vector3(0, 0.34, 0.94), Vector3(0, 0.94, -0.34))
const SIDE := Basis(Vector3(0, 0, -1), Vector3(0, 1, 0), Vector3(1, 0, 0))
## What bends as they flinch (whichever of these a body has), and how far, in radians.
const BACK := [[["mixamorig_Spine", "mixamorig:Spine", "spine_01", "Spine"], 0.42], [["mixamorig_Spine2", "mixamorig:Spine2", "spine_03", "UpperChest"], 0.36], [["mixamorig_Head", "mixamorig:Head", "Head"], -0.55]]
const STEADY := ["idle", "walk", "run"]
const STRIDES := ["walk", "run"]

## The models a class or a role wears (MODELS in js/champions.js; T3ROLE in js/town3drig.js).
const CLASS_MODELS := {Mage = ["battlemage", "battlemage-petite"]}
const ROLE_MODELS := {tank = "tank-meshy", healer = "healer-meshy"}
## A model's own clip for a move the others have none for (the second of a tank's three swings: TankSwings).
const MORE_CLIPS := {"tank-meshy": {shove = "Shield_Push_Left"}}

var mixed := 0.15  ## seconds to go over from one move to another
var fights := false  ## in a battle: can light up and fade, and put down what they hold (say so before setup())
var _held: Array[MeshInstance3D] = []  # what they hold that is made here
var _cover: Variant = null  # how a shield lies in the hand that holds it (a Basis; null: they have none)
var _in_hand: Array[Array] = []  # and what comes from the kit: shape, bone, how it lies there, picture
var _ends := {}  # the far end of it, by hand, in that hand's measure (of what the kit has: added when first asked for)
var _measured := {}
var _away := false
var yaw := 0.0
var shaded := false  ## whether shadows fall on them
var grounded := false  ## a model from elsewhere, whose moves may wander off
var bones: Skeleton3D
var body: Node3D
var _player: AnimationPlayer
var _clips := {}
var _now := ""
var _copies: Array = []
var _full: Mesh
static var _armed := {}
var _solid: Array[MeshInstance3D] = []
var _over := Vector4.ONE  # what tint() and gleam() said last, and to how many paints
var _gleam := Vector3.ZERO
var _dyed := [0, 0]
var _paints: Array[ShaderMaterial] = []
var _whats := {}  # what each part's paint is to be made of
var _faded := {}  # the same paints, see-through (made when first needed)
var _worn: Array[Array] = []  # who wears which paint, and what that is made of
var _wields: Variant = null  # how the weapon lies in its hand (wield())
var _back: Array[Array] = []  # the bones of BACK: [which, how far]
var _bent := {}  # those bent just now: how they lay before, and since
var _bow := ""  # the hand that holds a bow
var _pose := ""
var _posed := 0.0
var _rest: Transform3D
var _sits := false
var _head := -2  # which bone is their head (-1: none; -2: not looked for)
var _braced := 0.0  # so much lower they stand now, on their guard (brace())
var _step_at := _next_step()  # where in a step, or a breath, this one begins (0 to 1)
var _big := 1.0  # how many times as tall as a champion (setup_own)
static var _faces := {}
static var _kit := {}
static var _stand := {}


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
	_finish(true)
	_ready_to_move(0)


## A monster with a model of its own, so many times as tall as a champion. rig: its size and moves (Models.rigs()).
## arms: what it holds (OwnArms.of()).
func setup_own(kind: String, rig: Dictionary, size: float, arms := [], crowd := false) -> void:
	fights = true
	_big = size
	_own({arms = arms, crowd = crowd}, kind, rig)
	body.scale = Vector3.ONE * size
	_ready_to_move(randf() * 2)


## One of the monsters, by its look in the rules' tables: which body, its skin or dye, its size.
func setup_monster(look: Dictionary, size: float) -> void:
	fights = true
	var kind: String = look.body
	_load(Models.at(kind))
	for what in _player.get_animation_list():
		_clips[String(what)] = what
	var dye: Array = look.get("tint") if look.get("tint") else [1, 1, 1]
	for m in _solid:
		if kind.begins_with("q-"):
			_wear(m, {picture = (m.mesh.surface_get_material(0) as BaseMaterial3D).albedo_texture, tint = Vector4(dye[0], dye[1], dye[2], 1)})
			continue
		var what := {picture = load(Models.MADE + "shared/monsters/skin-%s.png" % look.skin), crisp = true, skin = true, dye = Vector3(dye[0], dye[1], dye[2]), bone = float(look.get("bone", 0))}
		if look.get("ghost"):
			what.merge({ghost = true, tint = Vector4(1, 1, 1, 0.78), glow = Paint.light(Color.hex(0x1a2a55ff))})
		_wear(m, what)
	body.scale = Vector3.ONE * size
	_finish(not look.get("ghost"))
	_ready_to_move(randf() * 2)


func length(what: String) -> float:
	return _player.get_animation(_clips[what]).length


func _ready_to_move(from: float) -> void:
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
	_load(Models.at(kind))
	for what: String in rig.clips:
		if rig.clips[what]:
			_clips[what] = rig.clips[what]
	for what: String in MORE_CLIPS.get(kind, {}):
		if _player.has_animation(MORE_CLIPS[kind][what]):
			_clips[what] = MORE_CLIPS[kind][what]
	var scene := body.get_child(0) as Node3D
	scene.scale = Vector3.ONE * float(rig.s)
	scene.position = -Vector3(rig.cx, rig.y0, rig.cz) * float(rig.s)
	for m in _solid:
		_wear(m, {picture = (m.mesh.surface_get_material(0) as BaseMaterial3D).albedo_texture})
	var skin := _solid[0].skin
	if c.get("crowd") and _solid.size() == 1:
		_copies = CrowdMesh.load_for(kind, _solid[0].mesh)
	var hands := {main = _hand(HANDS.main), off = _hand(HANDS.off)}
	for a: Dictionary in c.get("arms", []):
		_in_hand.append([a.mesh, hands[a.hand], lies(a), a.picture])
	var right := bones.find_bone(hands.main)
	if right < 0 or not c.get("eq"):
		_finish(true)
		return
	# (how large the hand's own measure is next to the usual figure's)
	var k := TALL / (_reach(bones) * bones.get_bone_global_rest(right).basis.get_scale().x)
	var hold := Basis(Vector3.BACK, PI / 2)
	var dress := Dress.new(c, skin, k, hold)
	dress.band = fights
	dress.hold("main", hands.main)
	dress.hold("off", hands.off)
	_ends = dress.ends
	_models(c, dress, hands, k, _stands(kind))
	_hold(_suit(dress.out, skin))
	_arm(c, "main", hands.main, k, hold, 1.0)
	_arm(c, "off", hands.off, k, hold, 0.75)
	_finish(true)


# What the bone of a hand is called (mixamorig:RightHand, however the ":" was written down).
func _hand(which: String) -> String:
	for i in bones.get_bone_count():
		if bones.get_bone_name(i).begins_with("mixamorig") and bones.get_bone_name(i).ends_with(which):
			return bones.get_bone_name(i)
	# (the usual bodies)
	var usual: String = {RightHand = "hand_r", LeftHand = "hand_l"}[which]
	return usual if bones.find_bone(usual) >= 0 else ""


## How something of OwnArms.of() lies in the hand that holds it, as large as it is to be.
func lies(a: Dictionary) -> Transform3D:
	var hand := bones.find_bone(_hand(HANDS[a.hand]))
	var s: float = 1 / (_reach(bones) * bones.get_bone_global_rest(hand).basis.get_scale().x * _big)
	return Transform3D(Basis.from_scale(Vector3.ONE * s), Vector3(0, 0.07 * s, 0)) * (a.at as Transform3D)


## A place that goes with a hand (main or off), for something held only now and then.
func in_hand(which: String) -> Node3D:
	var at := BoneAttachment3D.new()
	bones.add_child(at)
	at.bone_name = _hand(HANDS[which])
	var holder := Node3D.new()
	at.add_child(holder)
	return holder


## This paint lights up and darkens with the rest of them.
func wears(paint: ShaderMaterial) -> void:
	_paints.append(paint)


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
	_load(Models.at(kind))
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
	dress.band = fights
	dress.hold("main", "hand_r")
	dress.hold("off", "hand_l")
	_ends = dress.ends
	_models(c, dress, {main = "hand_r", off = "hand_l"})
	if fights:
		_hold(_suit(dress.out, skin))
		dress = Dress.new(c, skin)
	dress.wear()
	_suit(dress.out, skin)
	# (the pieces of the kit lie in the hand a little otherwise than those made here)
	_arm(c, "main", "hand_r", 1, Basis(Vector3.RIGHT, 1.22), 1)
	if Dress.item(c, "main").contains("bow"):
		_bow = "off" if Dress.own(c, "main") else "main"
		if _bow == "main":
			_wields = Basis(Vector3.RIGHT, PI / 2 - 0.84)  # (as dress.gd makes it)
	_arm(c, "off", "hand_l", 1, Basis(Vector3.RIGHT, PI / 2), 1)
	body.scale = Vector3.ONE * TALL * float({tank = 1.12, sabotager = 0.9}.get(c.role, 1.0))
	_finish(true)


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


func _hold(m: MeshInstance3D) -> void:
	if m:
		_held.append(m)


func _wear(m: MeshInstance3D, what: Dictionary) -> void:
	_whats[m] = what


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
		for p in Models.parts(Models.at("held")):
			var called: String = p[4]
			(_kit.get_or_add(called.substr(0, called.rfind("-")), []) as Array).append(p)
	return _kit.get(what, [])


# A sword, an axe or a shield of the kit, in the hand.
func _arm(c: Dictionary, slot: String, bone: String, k: float, hold: Basis, shield: float) -> void:
	var key := Dress.item(c, slot)
	if not Dress.HELD.has(key) or Dress.own(c, slot) or (slot == "main" and key in ["shield", "buckler"]):
		return
	var guard := key in ["shield", "buckler"]
	var turn := Basis(Vector3.BACK, PI / 2) if guard else hold
	if guard:
		_cover = turn
	var s: float = Dress.HELD[key][1] * k * (shield if guard else 1.0)
	for p: Array in _pieces(Dress.HELD[key][0]):
		var at := Transform3D(turn * Basis.from_scale(Vector3.ONE * s), (Vector3(0.05, 0.05, 0) if guard else Vector3(-0.03, 0.09, 0)) * k)
		_in_hand.append([p[0], bone, at * (p[1] as Transform3D), p[2]])


# All they wear that has a model of its own (wearModels in js/wornmodels.js). stands: how a body of their own holds its
# hands while it stands. On the usual body the arm runs along the hand's y and the thumb along its z; a body of its own
# may turn its hands any way: there each thing is held as it looks right while they stand.
func _models(c: Dictionary, dress: Dress, hands: Dictionary, k := 1.0, stands := {}) -> void:
	for slot: String in ["main", "off", "head", "shoulder", "necklace"]:
		var how := Dress.own(c, slot)
		if how.is_empty() or (slot == "head" and Dress.choice(c, "hideHead")):
			continue
		var held: bool = how.on in ["hand", "bow", "arm"]
		var which := "main" if slot == "main" and how.on != "bow" else "off"
		var bone: String = hands[which] if held else _part(how.on)
		var turn := Basis.IDENTITY
		var spot := Vector3.ZERO
		var big := k
		if how.on == "arm":
			turn = Basis(Vector3.BACK, PI / 2)
			spot = Vector3(0.05, 0.05, 0.09)  # (in front of the hand)
			if stands:
				turn = stands[which] * SIDE
				spot = stands[which] * Vector3(0.09, 0, 0) + Vector3(0, 0.05, 0)
				big *= 0.75
			_cover = turn
		elif held:
			turn = stands[which] * AHEAD.orthonormalized() if stands else Basis(Vector3.RIGHT, 1.22 if slot == "main" else PI / 2)
			spot = Vector3(-0.03, 0.09, 0)
		var at := Transform3D(turn * Basis.from_scale(Vector3.ONE * big), spot * k)
		var lies := at * Transform3D(Basis(Vector3.UP, how.get("turn", 0.0) * PI / 2), Vector3.ZERO)
		for p: Array in OwnArms.model(how, false) + OwnArms.thread(how):
			_in_hand.append([p[0], bone, lies * (p[1] as Transform3D), p[2], held])
		if slot == "main" and fights:
			dress.band_at(bone, at)


# The bone a worn thing goes with, on the usual body or one of their own.
func _part(on: String) -> String:
	for called: String in {head = ["Head", "mixamorig:Head", "mixamorig_Head", "mixamorigHead"], shoulders = ["spine_03", "mixamorig:Spine2", "mixamorig_Spine2", "mixamorigSpine2"], neck = ["neck_01", "mixamorig:Neck", "mixamorig_Neck", "mixamorigNeck"]}[on]:
		if bones.find_bone(called) >= 0:
			return called
	return ""


# How a body of their own holds its hands while it stands, facing us, undone (rigStand in js/town3drig.js).
func _stands(kind: String) -> Dictionary:
	if not _stand.has(kind):
		_player.play(_clips.idle)
		_player.seek(0.6, true)
		_stand[kind] = {main = hand_at("main").basis.orthonormalized().inverse(), off = hand_at("off").basis.orthonormalized().inverse()}
		_player.stop()
		bones.reset_bone_poses()
	return _stand[kind]


# Everything is there: each part gets its paint. All that the bones move becomes one mesh, which also throws the
# shadow: so the limbs are worked out once for a picture, and all of them is one thing to draw.
func _finish(casts: bool) -> void:
	if shaded:
		# (what shadows fall on cannot be drawn into the very picture those are read from)
		for m in _solid:
			m.layers = Paint.MAIN
			_paint(m, _whats[m])
			var s := MeshInstance3D.new()
			s.mesh = m.mesh
			s.skin = m.skin
			s.layers = Paint.SHADE
			s.material_override = Paint.shade()
			m.get_parent().add_child(s)
			s.skeleton = s.get_path_to(bones)
		return
	var first := _solid[0]
	if _copies and _in_hand:
		# Each packed goblin kind has a fixed loadout. Share its geometry,
		# while every fighter still has its own skeleton and paints.
		if not _armed.has(first.mesh):
			_armed[first.mesh] = []
			_arm_copies(first)
		_copies = _armed[first.mesh]
	if _solid.size() > 1 or _in_hand:
		_join(first)
	var what: Dictionary = _whats[first]
	what.casts = casts
	first.layers = Paint.MAIN | Paint.SHADE if casts and not _copies else Paint.MAIN
	_paint(first, what)
	if _copies:
		_full = first.mesh
		first.mesh = _copies[1]
		if casts:
			var s := MeshInstance3D.new()
			s.mesh = _copies[0]
			s.skin = first.skin
			s.transform = first.transform
			s.layers = Paint.SHADE
			s.material_override = first.material_override  # (it falls apart with the body)
			first.get_parent().add_child(s)
			s.skeleton = s.get_path_to(bones)
	_whats.clear()


func has_light_body() -> bool:
	return not _copies.is_empty()


## The body of fewer triangles, or the full one. (The shadow is always a light one.)
func wear_light_body(on: bool) -> void:
	_solid[0].mesh = _copies[1] if on else _full


func _arm_copies(first: MeshInstance3D) -> void:
	for mesh: Mesh in _copies:
		var j := Joined.new()
		j.add(mesh, Transform3D.IDENTITY, _whats[first].picture, Vector4.ONE, false)
		_add_hands(first, j)
		_armed[first.mesh].append(j.mesh())


# (No shadow falls on a champion: they must stand out wherever they are.)
func _paint(m: MeshInstance3D, what: Dictionary) -> void:
	what.open = not shaded
	if fights and not what.get("glow"):
		what.glow = Vector3.ONE * 1e-6
	var paint := Paint.make(what)
	m.material_override = paint
	_paints.append(paint)
	if fights:
		_worn.append([m, paint, what])


func _join(first: MeshInstance3D) -> void:
	var j := Joined.new()
	for m in _solid:
		# (Each part is stored in a measure of its own, which its skin undoes: all go into the first one's.)
		var fit := first.skin.get_bind_pose(0).affine_inverse() * m.skin.get_bind_pose(0)
		j.add(m.mesh, fit, _whats[m].get("picture"), _whats[m].get("tint", Vector4.ONE), m in _held)
	_add_hands(first, j)
	first.mesh = j.mesh()
	for m in _solid:
		if m != first:
			m.queue_free()
	_solid = [first]
	_held.clear()
	_whats[first] = {joined = j.pictures}


func _add_hands(first: MeshInstance3D, j: Joined) -> void:
	for h in _in_hand:
		var bone := bones.find_bone(h[1])
		for i in first.skin.get_bind_count():
			if first.skin.get_bind_bone(i) == bone or first.skin.get_bind_name(i) == h[1]:
				j.add(h[0], first.skin.get_bind_pose(i).affine_inverse() * (h[2] as Transform3D), h[3], Vector4.ONE, h.size() < 5 or h[4], i)
				break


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


## Puts away what they hold, or takes it up again.
func put_away(what: bool) -> void:
	if what == _away:
		return
	_away = what
	for p in _paints:
		p.set_shader_parameter("bare", 1.0 if what else 0.0)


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
				_faded[paint].set_shader_parameter("bare", 1.0 if _away else 0.0)
			paint = _faded[paint]
			var t: Vector4 = w[2].get("tint", Vector4.ONE)
			paint.set_shader_parameter("tint", Vector4(t.x, t.y, t.z, t.w * much))
		if w[0].material_override != paint:
			w[0].material_override = paint


## What the clip of this move is called ("": they have none).
func clip_of(what: String) -> String:
	return _clips.get(what, "")


## Whether they know this move.
func knows(what: String) -> bool:
	return _clips.has(what)


## Whether the move they are at has come to its end.
func done() -> bool:
	return not _player.is_playing()


# (As far from the last few as can be.)
static var _steps := 0.0


static func _next_step() -> float:
	_steps = fposmod(_steps + 0.618, 1)
	return _steps


## idle, walk, run, attack, shoot, heal or death. speed: how fast it goes.
func pace(what: String, again := false, speed := 1.0) -> void:
	if what == _now and not again:
		_player.speed_scale = speed
		return
	# (Each begins to stand or to walk at a moment of their own, or a whole party would go in step. Whoever breaks into a
	# run, or slows to a walk, goes on with the same foot.)
	var going := _step_at
	if _now in STRIDES and what in STRIDES and _player.current_animation_length:
		going = _player.current_animation_position / _player.current_animation_length
	_now = what
	var clip: String = _clips.get(what, _clips.get("shoot" if what == "heal" else "idle", _clips.idle))
	_player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR if what in STEADY else Animation.LOOP_NONE
	if again:
		_player.stop(true)
	_player.speed_scale = speed
	_player.play(clip, mixed)
	if what in STEADY and not again:
		_player.seek(going * _player.current_animation_length)


## At this moment of the move they are at, once the next move(late) is done.
func hold(at: float, late := 0.0) -> void:
	_player.seek(clampf(at - late * _player.speed_scale, 0, _player.current_animation_length))


## The move they are at stands at this moment of it, whatever its pace.
func stay(at: float) -> void:
	if _player.current_animation:
		_player.seek(clampf(at, 0, _player.current_animation_length), true)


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


## How they sit on the ground, one way or another: where their left foot and their right one are, and which way the knee
## goes (to their left, up, ahead; in metres, for one who stands 1.3 high).
const SITS := [
	[[[-0.1, 0.07, 0.25], [1, 0.25, 0.45]], [[0.1, 0.05, 0.31], [-1, 0.25, 0.45]]],
	[[[0.13, 0.05, 0.37], [0.2, 1, 0.3]], [[0.06, 0.05, 0.22], [-1, 0.25, 0.5]]],
	[[[0.1, 0.05, 0.4], [0.15, 1, 0.3]], [[-0.13, 0.05, 0.34], [-0.25, 1, 0.3]]],
]
## And how they lie asleep: on their back with a knee up, curled up on one side, or on the other. (As if they stood.)
const LIES := [
	[[[0.12, 0.27, -0.06], [0.2, 0, 1]], [[-0.13, 0.05, -0.03], [-0.3, 0, 1]]],
	[[[0.05, 0.33, -0.02], [0.05, 0, 1]], [[-0.06, 0.22, -0.12], [-0.05, 0, 1]]],
	[[[0.06, 0.22, -0.12], [0.05, 0, 1]], [[-0.05, 0.33, -0.02], [-0.05, 0, 1]]],
]
const FEET := [["LeftFoot", "mixamorig_LeftFoot", "mixamorig:LeftFoot", "foot_l", "L_Foot"], ["RightFoot", "mixamorig_RightFoot", "mixamorig:RightFoot", "foot_r", "R_Foot"]]
const SEAT := 0.12  ## how high the hips are, sitting


## Sits down on the ground (k: how far, 0 to 1; how: which of SITS), over whatever they do. Call it after move().
func sit(k: float, how := 0) -> void:
	if not k:
		if _sits:
			body.position.y = _rest.origin.y
			_sits = false
		return
	_sits = true
	body.position.y = _rest.origin.y
	if _foot(0) < 0:
		return
	body.position.y -= maxf(0, hips().y - SEAT * tall()) * k
	_legs(SITS[how], k)


## Stands on their guard: feet apart and knees bent (k: how far; left: where their left foot goes, to the left and ahead;
## the right one goes just as far the other way), over whatever they do. Call it after move().
func brace(k: float, left := Vector2.ZERO) -> void:
	if _braced:
		body.position.y += _braced
		_braced = 0.0
	if k <= 0 or _sits or _foot(0) < 0:
		return
	_braced = 0.06 * tall() * k
	body.position.y -= _braced
	for side: int in [0, 1]:
		var way := left if side == 0 else -left
		_limb(_foot(side), Vector3(way.x, 0.075, way.y) * tall(), Vector3(way.x * 1.8, 0.1, 1), k)


## Where their hips are, in this node's measure.
func hips() -> Vector3:
	var foot := _foot(0)
	return _from_bones() * bones.get_bone_global_pose(bones.get_bone_parent(bones.get_bone_parent(foot))).origin if foot >= 0 else Vector3.ZERO


## Where their head is, in this node's measure (Vector3.INF: this body has none by that name).
func head() -> Vector3:
	if _head == -2:
		_head = -1
		for i in bones.get_bone_count():
			if _head < 0 and bones.get_bone_name(i).to_lower().ends_with("head"):
				_head = i
	return _from_bones() * bones.get_bone_global_pose(_head).origin if _head >= 0 else Vector3.INF


## Where the front of their feet is, in this node's measure.
func toes() -> Array[Vector3]:
	var out: Array[Vector3] = []
	for side in 2:
		var foot := _foot(side)
		if foot >= 0:
			var on := bones.get_bone_children(foot)
			out.append(_from_bones() * bones.get_bone_global_pose(on[0] if on else foot).origin)
	return out


## Asleep: their legs as one of LIES has them (k: how far). What lays them down is the fighter's own.
func curl(k: float, how: int) -> void:
	if k > 0 and _foot(0) >= 0:
		_legs(LIES[how], k)


func _legs(pose: Array, k: float) -> void:
	for side in 2:
		var spot: Array = pose[side][0]
		var knee: Array = pose[side][1]
		_limb(_foot(side), Vector3(spot[0], spot[1], spot[2]) * tall(), Vector3(knee[0], knee[1], knee[2]), k)


func _foot(side: int) -> int:
	for called: String in FEET[side]:
		var i := bones.find_bone(called)
		if i >= 0:
			return i
	return -1


## Where a hand (main or off) is, in this node's measure.
func hand_at(which: String) -> Transform3D:
	return _from_bones() * bones.get_bone_global_pose(bones.find_bone(_hand(HANDS[which]))).orthonormalized()


## The far end of what a hand (main or off) holds, in this node's measure: the head of a staff, the point of a sword.
## The hand itself, if what it holds has no model of its own.
func end_of(which: String) -> Vector3:
	var bone := _hand(HANDS[which])
	if not _measured.has(which):
		_measured[which] = true
		for held: Array in _in_hand:
			if held[1] == bone:
				ends_at(which, held[0], held[2])
	if not _ends.has(which):
		_ends[which] = Vector3.ZERO
	return _from_bones() * (bones.get_bone_global_pose(bones.find_bone(bone)) * (_ends[which] as Vector3))


## A hand holds this, which lies in it so: its far end counts for end_of().
func ends_at(which: String, mesh: Mesh, how: Transform3D) -> void:
	var box := mesh.get_aabb()
	for axis in 3:
		for side: float in [-0.5, 0.5]:
			var p := box.get_center()
			p[axis] += box.size[axis] * side
			p = how * p
			if p.length() > (_ends.get(which, Vector3.ZERO) as Vector3).length():
				_ends[which] = p


## Stretches the arm of a hand to this spot (in this node's measure), its elbow out and down. k: how far, 0 to 1.
## Over whatever they do: call it after move().
func reach(which: String, spot: Vector3, k: float) -> void:
	if k <= 0:
		return
	_limb(bones.find_bone(_hand(HANDS[which])), spot, Vector3(0.6 if which == "off" else -0.6, -1, -0.2), k)


# An arm or a leg stretched so that its end (a hand, a foot) is at this spot, its elbow or knee toward `side`.
func _limb(hand: int, spot: Vector3, side: Vector3, k: float) -> void:
	var fore := bones.get_bone_parent(hand)
	var upper := bones.get_bone_parent(fore)
	var from := bones.get_bone_global_pose(upper).origin
	var elbow := bones.get_bone_global_pose(fore).origin
	var a := from.distance_to(elbow)
	var b := elbow.distance_to(bones.get_bone_global_pose(hand).origin)
	var into := _from_bones().affine_inverse()
	var way := into * spot - from
	var far := clampf(way.length(), absf(a - b) * 1.01, (a + b) * 0.99)
	way = way.normalized()
	var out := into.basis * side
	out = (out - way * out.dot(way)).normalized()
	var along := (a * a + far * far - b * b) / (2 * far)
	_swing(upper, fore, from + way * along + out * sqrt(maxf(0, a * a - along * along)), k)
	_swing(fore, hand, from + way * far, k)


## How tall they stand, next to a champion of the usual body.
func tall() -> float:
	return body.scale.y / TALL if not grounded else 1.0


## How high they stand, in metres.
func tall_now() -> float:
	return 1.3 * (_big if grounded else tall())


## Which hand holds a bow: main, off, or "" (they have none).
func bow_hand() -> String:
	return _bow


## A bow held out at a spot, shot along `way`, and the other hand at its string (all in this node's measure).
func draw_bow(spot: Vector3, way: Vector3, string: Vector3, k: float) -> void:
	var up := way.cross(Vector3.RIGHT).normalized()
	if up.y < 0:
		up = -up
	if _bow == "off":
		reach("off", Vector3(-spot.x, spot.y, spot.z), k)
		reach("main", Vector3(-string.x, string.y, string.z), k)
		return
	wield(spot, up, way.cross(up), k)
	reach("off", string, k)


## The arm with the weapon stretched to a spot, and the weapon pointed along `way`, its flat side to `flat` (all in this
## node's measure). k: how far, 0 to 1. Over whatever they do: call it after move().
func wield(spot: Vector3, way: Vector3, flat: Vector3, k: float) -> void:
	var called := _hand(HANDS.main)
	if k <= 0 or not called:
		return
	reach("main", spot, k)
	if not _wields:
		_wields = Basis(Vector3.RIGHT, PI / 2) if called == "hand_r" else Basis(Vector3.BACK, PI / 2)
		for h in _in_hand:
			if h[1] == called:
				_wields = (h[2] as Transform3D).basis.orthonormalized()
	var across := way.cross(flat).normalized()
	var turn := Basis(across, way, across.cross(way)) * (_wields as Basis).inverse()
	var hand := bones.find_bone(called)
	var to := _from_bones().basis.orthonormalized().inverse() * turn
	var up := bones.get_bone_global_pose(bones.get_bone_parent(hand)).basis.get_rotation_quaternion()
	bones.set_bone_pose_rotation(hand, bones.get_bone_pose_rotation(hand).slerp(up.inverse() * to.get_rotation_quaternion(), k))


## The shield, if they have one, turned upright with its face along `way` (in this node's measure). k: how far, 0 to 1.
## After reach().
func cover(way: Vector3, k: float) -> void:
	var called := _hand(HANDS.off)
	if k <= 0 or _cover == null or not called:
		return
	var right := Vector3.UP.cross(way).normalized()
	var turn := Basis(right, way.cross(right), way) * (_cover as Basis).inverse()
	var hand := bones.find_bone(called)
	var to := _from_bones().basis.orthonormalized().inverse() * turn
	var up := bones.get_bone_global_pose(bones.get_bone_parent(hand)).basis.get_rotation_quaternion()
	bones.set_bone_pose_rotation(hand, bones.get_bone_pose_rotation(hand).slerp(up.inverse() * to.get_rotation_quaternion(), k))


## A shape of one colour: 1 black, 2 white, 0 themself again (scenes/battle/sweep.gd).
func ink(how: int) -> void:
	for p in _paints:
		p.set_shader_parameter("over", Vector4(0, 0, 0, 1) if how else _over)
		p.set_shader_parameter("glow", (Vector3.ONE * 60 if how == 2 else Vector3.ZERO) if how else _gleam)


## Flinches at a blow that goes this way (in this node's measure, level): the back gives, the head goes the other way. k:
## how far, 0 to 1. Over whatever they do: call it after move(), and once more with 0 when it is over.
func flinch(way: Vector3, k: float) -> void:
	# (Nobody may have moved since: what is still bent goes back first.)
	for i: int in _bent:
		if bones.get_bone_pose_rotation(i).is_equal_approx(_bent[i][1]):
			bones.set_bone_pose_rotation(i, _bent[i][0])
	_bent.clear()
	if not k:
		return
	if _back.is_empty():
		for part: Array in BACK:
			for i in bones.get_bone_count():
				if bones.get_bone_name(i) in part[0]:
					_back.append([i, part[1]])
	var axis := _from_bones().basis.orthonormalized().inverse() * Vector3.UP.cross(way).normalized()
	for part in _back:
		var i: int = part[0]
		var was := bones.get_bone_pose_rotation(i)
		var its := (bones.get_bone_global_pose(i).basis.orthonormalized().inverse() * axis).normalized()
		bones.set_bone_pose_rotation(i, was * Quaternion(its, part[1] * k))
		_bent[i] = [was, bones.get_bone_pose_rotation(i)]


# Turns a bone so that the next one lies toward this spot (in the skeleton's measure).
func _swing(bone: int, next: int, spot: Vector3, k: float) -> void:
	var lies := bones.get_bone_global_pose(bone)
	var by := Quaternion((bones.get_bone_global_pose(next).origin - lies.origin).normalized(), (spot - lies.origin).normalized())
	var up := bones.get_bone_global_pose(bones.get_bone_parent(bone)).basis.get_rotation_quaternion()
	var to := up.inverse() * by * lies.basis.get_rotation_quaternion()
	bones.set_bone_pose_rotation(bone, bones.get_bone_pose_rotation(bone).slerp(to, k))


# From the skeleton's measure to this node's.
func _from_bones() -> Transform3D:
	var at := Transform3D.IDENTITY
	var node: Node3D = bones
	while node != self:
		at = node.transform * at
		node = node.get_parent()
	return at


# Bends a joint forward, whichever way its bone lies.
func _bend(bone: String, by: float) -> void:
	var i := bones.find_bone(bone)
	if i < 0:
		return
	var lies := bones.get_bone_global_pose(i).basis.orthonormalized()
	var axis := (lies.inverse() * Vector3.RIGHT).normalized()
	bones.set_bone_pose_rotation(i, bones.get_bone_pose_rotation(i) * Quaternion(axis, by))
