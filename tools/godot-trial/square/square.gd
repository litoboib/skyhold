# TRIAL, not part of the game (tools/godot-trial/README.md): Stonebridge's Great Square drawn by Godot, with
# one champion walking by thumb. Models, places, heights and what blocks the way are the game's own
# (build.js writes them to town.json); the ground is plain, and nobody else is in town.
extends Node3D

const SPEED := 4.5
const EYE := 0.9  # radians the camera looks down (about 52 degrees)
const STICK := 60.0

var town: Dictionary
var heights: PackedFloat32Array
var free := PackedByteArray()
var side := 0
var cell := 0.0
var reach := 0.0
var at := Vector2(0, 11)
var look := Vector3(0, 0, 11)
var hero: Node3D
var player: AnimationPlayer
var camera := Camera3D.new()
var sun := DirectionalLight3D.new()
var label := Label.new()
var thumb := -1
var thumb_from := Vector2.ZERO
var push := Vector2.ZERO
var times: Array[float] = []
var told := 0.0
var knob := Panel.new()


func _ready() -> void:
	town = JSON.parse_string(FileAccess.get_file_as_string("res://town.json"))
	side = int(town.side)
	cell = town.cell
	reach = town.reach
	heights = PackedFloat32Array(town.heights)
	for ch: String in town.free:
		free.append(int(ch))
	light()
	ground()
	for kind: String in town.placed:
		place(kind, town.placed[kind])
	hero = (load("res://models/hero.glb") as PackedScene).instantiate()
	add_child(hero)
	hero.scale = Vector3.ONE * float(town.hero.scale)
	for part: MeshInstance3D in hero.find_children("*", "MeshInstance3D", true, false):
		matt(part.mesh)
	player = hero.find_children("*", "AnimationPlayer", true, false)[0]
	for clip in player.get_animation_list():
		player.get_animation(clip).loop_mode = Animation.LOOP_LINEAR
	camera.fov = 38
	camera.near = 0.5
	camera.far = 120
	add_child(camera)
	screen()


func light() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("798a98")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("cbd5ea")
	env.ambient_light_energy = 0.9
	env.tonemap_mode = Environment.TONE_MAPPER_FILMIC
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_DEPTH
	env.fog_light_color = Color("798a98")
	env.fog_depth_begin = 24
	env.fog_depth_end = 62
	var world := WorldEnvironment.new()
	world.environment = env
	add_child(world)
	sun.light_color = Color("ffe0b3")
	sun.light_energy = 1.1
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL
	sun.directional_shadow_max_distance = 40
	add_child(sun)
	sun.look_at_from_position(Vector3(-9, 22, 12), Vector3.ZERO)


## The ground as one sheet at the town's own heights, with a plain pattern of stones.
func ground() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for r in side:
		for c in side:
			var x := c * cell - reach
			var z := r * cell - reach
			st.set_uv(Vector2(x, z))
			st.add_vertex(Vector3(x, heights[r * side + c], z))
	for r in side - 1:
		for c in side - 1:
			var i := r * side + c
			for k: int in [i, i + 1, i + side, i + 1, i + side + 1, i + side]:
				st.add_index(k)
	st.generate_normals()
	var stones := Shader.new()
	stones.code = """
shader_type spatial;
render_mode diffuse_lambert, specular_disabled;
varying vec2 at;
float die(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
void vertex() { at = VERTEX.xz; }
void fragment() {
	vec2 p = at * vec2(2.2, 2.9);
	p.x += 0.5 * mod(floor(p.y), 2.0);
	vec2 f = abs(fract(p) - 0.5);
	float gap = smoothstep(0.38, 0.48, max(f.x, f.y));
	float far = clamp(length(fwidth(p)) * 1.2, 0.0, 1.0);
	float tone = mix(0.86 + 0.2 * die(floor(p)), 0.93, far);
	vec3 stone = length(at) < 20.0 ? vec3(0.25, 0.24, 0.225) : vec3(0.19, 0.18, 0.17);
	ALBEDO = stone * tone * mix(1.0, 0.62, gap * (1.0 - far));
}
"""
	var paint := ShaderMaterial.new()
	paint.shader = stones
	var sheet := MeshInstance3D.new()
	sheet.mesh = st.commit()
	sheet.material_override = paint
	sheet.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(sheet)


## One kind of model in all its places, drawn as many copies at once. Lamps and trees stand in many
## places far apart, so each kind is cut into quarters of the town that can be left out when unseen.
func place(kind: String, spots: Array) -> void:
	var model := (load("res://models/%s.glb" % kind) as PackedScene).instantiate() as Node3D
	var parts: Array[Array] = []
	gather(model, Transform3D.IDENTITY, parts)
	var quarters := {}
	for m: Array in spots:
		var t := Transform3D(
			Vector3(m[0], m[1], m[2]), Vector3(m[3], m[4], m[5]), Vector3(m[6], m[7], m[8]), Vector3(m[9], m[10], m[11])
		)
		var q := Vector2i(floori(t.origin.x / 20), floori(t.origin.z / 20))
		quarters.get_or_add(q, []).append(t)
	for list: Array in quarters.values():
		for part in parts:
			var many := MultiMesh.new()
			many.transform_format = MultiMesh.TRANSFORM_3D
			many.mesh = part[0]
			many.instance_count = list.size()
			for i in list.size():
				many.set_instance_transform(i, list[i] * part[1])
			var node := MultiMeshInstance3D.new()
			node.multimesh = many
			add_child(node)
	model.free()


func gather(node: Node3D, up: Transform3D, parts: Array[Array]) -> void:
	var here := up * node.transform
	if node is MeshInstance3D:
		matt(node.mesh)
		parts.append([node.mesh, here])
	for child in node.get_children():
		if child is Node3D:
			gather(child, here, parts)


## The game draws its models without shine (three.js's plain light); metal with nothing to mirror is black.
func matt(mesh: Mesh) -> void:
	for i in mesh.get_surface_count():
		var paint := mesh.surface_get_material(i) as BaseMaterial3D
		if paint:
			paint.metallic = 0
			paint.metallic_specular = 0
			paint.roughness = 1


func screen() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	label.position = Vector2(14, 10)
	label.add_theme_font_size_override("font_size", 15)
	label.add_theme_color_override("font_outline_color", Color.BLACK)
	label.add_theme_constant_override("outline_size", 5)
	layer.add_child(label)
	var ring := StyleBoxFlat.new()
	ring.bg_color = Color(1, 1, 1, 0.12)
	ring.border_color = Color(1, 1, 1, 0.4)
	ring.set_border_width_all(2)
	ring.set_corner_radius_all(int(STICK))
	knob.add_theme_stylebox_override("panel", ring)
	knob.size = Vector2.ONE * STICK * 2
	knob.mouse_filter = Control.MOUSE_FILTER_IGNORE
	knob.visible = false
	layer.add_child(knob)
	var box := HBoxContainer.new()
	layer.add_child(box)
	box.set_anchors_and_offsets_preset(Control.PRESET_TOP_RIGHT, Control.PRESET_MODE_MINSIZE, 12)
	box.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	for what: Array in [["Shadows", flip_shadows], ["Sharpness", flip_sharp]]:
		var b := Button.new()
		b.text = what[0]
		b.custom_minimum_size = Vector2(96, 44)
		b.focus_mode = Control.FOCUS_NONE
		b.pressed.connect(what[1])
		box.add_child(b)


func flip_shadows() -> void:
	sun.shadow_enabled = not sun.shadow_enabled
	times.clear()


func flip_sharp() -> void:
	var v := get_viewport()
	v.scaling_3d_scale = 0.6 if v.scaling_3d_scale > 0.9 else 1.0
	times.clear()


func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		if e.pressed and thumb < 0:
			thumb = e.index
			thumb_from = e.position
			knob.position = e.position - Vector2.ONE * STICK
			knob.visible = true
		elif not e.pressed and e.index == thumb:
			thumb = -1
			push = Vector2.ZERO
			knob.visible = false
	elif e is InputEventScreenDrag and e.index == thumb:
		push = ((e.position - thumb_from) / STICK).limit_length(1)


func spot(x: float, z: float) -> int:
	return clampi(roundi((z + reach) / cell), 0, side - 1) * side + clampi(roundi((x + reach) / cell), 0, side - 1)


func can_step(to: Vector2) -> bool:
	return free[spot(to.x, to.y)] == 1 and absf(height(to) - height(at)) < 0.35


func height(p: Vector2) -> float:
	var c := clampf((p.x + reach) / cell, 0, side - 1.001)
	var r := clampf((p.y + reach) / cell, 0, side - 1.001)
	var i := int(r) * side + int(c)
	return lerpf(
		lerpf(heights[i], heights[i + 1], c - int(c)), lerpf(heights[i + side], heights[i + side + 1], c - int(c)), r - int(r)
	)


func _process(dt: float) -> void:
	var way := push
	var keys := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if keys:
		way = keys
	var moving := way.length() > 0.15
	if moving:
		var by := way * SPEED * minf(dt, 0.1)
		if can_step(at + by):
			at += by
		elif can_step(at + Vector2(by.x, 0)):
			at.x += by.x
		elif can_step(at + Vector2(0, by.y)):
			at.y += by.y
		hero.rotation.y = lerp_angle(hero.rotation.y, atan2(way.x, way.y), minf(1, dt * 12))
	var clip: String = town.hero.run if moving else town.hero.idle
	if player.current_animation != clip:
		player.play(clip, 0.2)
	hero.position = Vector3(at.x, height(at) + float(town.hero.lift), at.y)
	look = look.lerp(Vector3(at.x, height(at), at.y), minf(1, dt * 5))
	var far: float = town.far
	camera.look_at_from_position(look + Vector3(0, sin(EYE), cos(EYE)) * far, look)
	count(dt)


## What the trial is for: how many pictures a second, and how long the slowest took.
func count(dt: float) -> void:
	times.append(dt)
	if times.size() > 240:
		times.pop_front()
	told -= dt
	if told > 0 or times.size() < 30:
		return
	told = 0.5
	var sorted := times.duplicate()
	sorted.sort()
	var sum: float = times.reduce(func(a: float, b: float) -> float: return a + b, 0.0)
	label.text = (
		"%d pictures a second\nslowest 1 in 20: %d ms\n%d thousand triangles, %d draws\nshadows %s, sharpness %d%%"
		% [
			roundi(times.size() / sum),
			roundi(sorted[int(sorted.size() * 0.95)] * 1000),
			roundi(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME) / 1000),
			Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME),
			"on" if sun.shadow_enabled else "off",
			roundi(get_viewport().scaling_3d_scale * 100),
		]
	)
