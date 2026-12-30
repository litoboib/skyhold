# The cooking fires in the goblin town's yards, in the real game: the leader is set down all round each, 1 to 2.5 m away.
# Fire, pot and light must show from everywhere; the pot must hide no more of the leader than their feet; and a wall or a
# ruin in front of the leader still opens. How much is seen is counted in dots, with and without the thing. (The owner's
# phone, 28 December 2026: "the campfire disappears here".)
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/yardfire.gd
#     --resolution 640x360 --audio-driver Dummy --fixed-fps 60 -- size=640x360
extends "../ui/real/battles.gd"

const Delve := preload("res://rules/battle/delve.gd")
var view: Node
var moved := 0  # (dots that changed between two pictures of the same moment)


# whole: as if the leader stood far away, so that nothing opens before them.
func picture(whole := false) -> Image:
	RenderingServer.render_loop_enabled = true
	if whole:
		await RenderingServer.frame_pre_draw
		RenderingServer.global_shader_parameter_set(&"party_z", Vector4.ONE * 1e6)
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	if whole:
		RenderingServer.global_shader_parameter_set(&"party_z", Vector4(g.F.R.units[0].y * Fray.S, 1e6, 1e6, 1e6))
	var out := root.get_texture().get_image()
	out.convert(Image.FORMAT_RGB8)
	return out


# How many dots differ.
static func apart(a: Image, b: Image) -> int:
	var x := a.get_data()
	var y := b.get_data()
	var n := 0
	for i in range(0, x.size(), 3):
		n += int(absi(x[i] - y[i]) + absi(x[i + 1] - y[i + 1]) + absi(x[i + 2] - y[i + 2]) > 6)
	return n


# The leader alone, at a spot nobody has seen anything from yet.
func stand(at: Vector2) -> void:
	var R: RefCounted = g.F.R
	R.fog.seen.fill(0)
	R.fog.vis.fill(0)
	R.units[0].x = at.x
	R.units[0].y = at.y
	R.t += 1.0
	R.fog.t = -9.0
	Delve.delve_see()
	view.look = Vector3.INF
	for i in 9:
		await process_frame


# How much of one kind of prop is seen, of what there is of it (1: all; none in view: 1).
func share(mm: MultiMesh) -> float:
	var seen: Array[int] = []
	for whole: bool in [false, true]:
		var n := mm.visible_instance_count
		var with_it: Image = await picture(whole)
		mm.visible_instance_count = 0
		var without: Image = await picture(whole)
		mm.visible_instance_count = n
		seen.append(apart(with_it, without))
	return float(seen[0]) / seen[1] if seen[1] > 60 else 1.0


func play() -> void:
	Quality._set = "medium"
	await ready_town(3)
	g.Taps.act(g, "enter")
	await rest(0.4)
	var R: RefCounted = g.F.R
	view = g.fights.view
	view.set_process(false)
	for o: RefCounted in R.gobs:
		o.dead = true
	for i in [1, 2]:
		R.units[i].dead = true
	R.lead = R.units[0]
	R.speed = 0.0
	g.stage.visible = false
	var props: GoblinProps = view.goblins
	var homes := GoblinProps._homes(R.map.houses)
	var pots: MultiMesh = null
	for one in props._groups:
		if one.places.size() == homes.filter(func(h: Dictionary) -> bool: return h.kind == "yard").size() and one.places[0].origin.distance_to(Vector3(yard(homes, 0).x, 0, yard(homes, 0).y) * Fray.S) < 0.6:
			pots = one.body
	ok("there are pots", pots != null)
	var spots := 0
	var no_fire: Array[String] = []
	var no_light: Array[String] = []
	var no_pot: Array[String] = []
	for i in homes.size():
		if homes[i].kind != "yard":
			continue
		var f: Dictionary = props.fires[i * 2]
		for far: float in [1.0, 1.5, 2.0, 2.5]:
			for turn in 16:
				var at := Vector2(f.x, f.y) + Vector2.from_angle(TAU * turn / 16) * far / Fray.S
				if not Walk.d_walk(at.x, at.y):
					continue
				spots += 1
				await stand(at)
				var where := "%d from %d,%.1f" % [i, turn * 360 / 16, far]
				if not view.props._burning.any(func(o: Dictionary) -> bool: return o == f):
					no_fire.append(where)
				if not view.shown_lights.any(func(o: Dictionary) -> bool: return o == f):
					no_light.append(where)
				if turn % 2 == 0 and far in [1.5, 2.5] and await share(pots) < 0.95:
					no_pot.append(where)
	ok("the fire burns, seen from %d spots; not from %d: %s" % [spots, no_fire.size(), no_fire.slice(0, 4)], spots > 100 and no_fire.is_empty())
	ok("it gives light; not from %d: %s" % [no_light.size(), no_light.slice(0, 4)], no_light.is_empty())
	ok("its pot is seen; not from %d: %s" % [no_pot.size(), no_pot.slice(0, 4)], no_pot.is_empty())
	# Up-screen of everything low, as near as they can stand; and behind ruins, tents and the town's walls.
	var low := 1.0
	var tall := 1.0
	for i in homes.size():
		var h: Dictionary = R.map.houses[i]
		for k in 40:
			var at := Vector2(h.x, h.y - h.h * 0.3 - k * 3)
			if Walk.d_walk(at.x, at.y):
				await stand(at)
				var part: float = await clear()
				if homes[i].kind == "yard":
					low = minf(low, part)
				else:
					tall = minf(tall, part)
				break
	ok("nothing moves while they are counted: %d dots" % moved, moved == 0)
	ok("behind a yard %.1f%% of the leader is seen at the least" % (low * 100), low > 0.9)
	ok("behind ruins, tents and heaps %.1f%%" % (tall * 100), tall > 0.9)


func yard(homes: Array, nth_: int) -> Vector2:
	var out: Array = []
	for i in homes.size():
		if homes[i].kind == "yard":
			out.append(view.goblins.fires[i * 2])
	return Vector2(out[nth_].x, out[nth_].y)


# What share of the leader's own dots (body and weapon; not the ring, nor the shadow on the ground) is seen beside what
# stands before them. All four pictures are of one moment, and of one pose each time: a flame that flickers or grass
# that sways between two of them would count as the leader too.
func clear() -> float:
	var f: Node3D = view.fighters
	var who: Fighter = f.get_children().filter(func(n: Node) -> bool: return n is Fighter and not n.monster and n.visible)[0]
	await rest(0.5)  # (until the light and the camera have settled)
	g.process_mode = Node.PROCESS_MODE_DISABLED
	Engine.time_scale = 0.0
	f._circle.visible = false
	who._figure.pace("idle", true)
	who._figure.move(0.5)
	who._figure.rotation.y = 0
	view.light.shadows = false
	await picture()  # (the first after a while undrawn still settles)
	var with_all: Image = await picture()
	var again: Image = await picture()
	moved = maxi(moved, apart(with_all, again))
	who.visible = false
	var none: Image = await picture()
	view.goblins.visible = false
	var bare: Image = await picture()
	who.visible = true
	var alone: Image = await picture()
	view.goblins.visible = true
	view.light.shadows = true
	Engine.time_scale = 1.0
	g.process_mode = Node.PROCESS_MODE_INHERIT
	return float(apart(with_all, none)) / maxi(1, apart(alone, bare))
