# Whether the party shows behind walls, houses, hedges and trees: what stands before the leader opens (HOLE in
# scenes/paint/thing.gdshaderinc). At spots with something close in front, how much of each champion is seen, against the
# same picture without whatever can open. And what stands beside them stays whole.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/hides.gd --resolution 844x390
#     --audio-driver Dummy --fixed-fps 60 --rendering-driver opengl3 -- size=844x390 [at=goblins,fields,wood,halls] [shots=<folder>]
# halls: ONLY FOR LOOKING at how a deeper level is drawn. It is opened, everyone stands still, nobody fights and no moment of
# it passes. (Allowed by the owner on 26 December 2026; tests, balance and soak runs stay on level 1.)
extends "../ui/real/battles.gd"

const Delve := preload("res://rules/battle/delvewalk.gd")
const Raid := preload("res://rules/battle/raid.gd")
const Road := preload("res://rules/battle/road.gd")
const SPOTS := 12  # behind something
const TRIED := 70
const LEADER := 0.8  # so much of them is seen at the worst spot (the hole's rim and their shadow take a little)
const OTHERS := 0.95  # and of the two others together, over all spots

const TORN := 0.005  # and beside a hedge that hides nobody, no more of the picture opens than this

var tops := []  # what can open, of the battle now shown


func play() -> void:
	Quality.adapts = false
	Quality._set = "high"
	await ready_town(3)
	for place: String in str(asked.get("at", "goblins,fields,wood,halls")).split(","):
		seed(7)
		if place in ["fields", "wood"]:
			Road.on = true
			Road.road_upgrade()
			S().road = {circles = [0.0, 1.0], version = 2.0}
			ok("%s: the party sets out" % place, Road.road_set_out(1) if place == "wood" else Road.road_set_out())
		else:
			Road.on = false
			deeper = place == "halls"
			Raid.start_dungeon(1.0 if place == "goblins" else 2.0)
		await rest(0.4)
		await look(place)
		g.St.busy = false
		Raid.raid_close()
		g.St.busy = false  # (a battle that is only left, and not ended, says the party is still out)
		await rest(0.4)


func look(place: String) -> void:
	var R: RefCounted = g.F.R
	var view: Node = g.fights.view
	R.speed = 0.0
	R.gobs.clear()
	g.stage.visible = false
	tops = view.find_children("*", "GeometryInstance3D", true, false).filter(func(n: GeometryInstance3D) -> bool:
		return n.material_override is ShaderMaterial and "#define HOLE" in n.material_override.shader.code)
	var spots := []
	for y in range(75, int(R.rows * R.cell) - 75, 25):
		for x in range(75, int(R.cols * R.cell) - 75, 25):
			if Delve.d_walk(x, y, true) and not Delve.d_walk(x, y + 40, true):
				spots.append(Vector2(x, y))
	spots.shuffle()
	var road := place in ["fields", "wood"]  # (there next to nothing tall stands before open ground: closed.gd)
	if road:
		spots = spots.slice(0, 40)
		for t: Dictionary in view.scenery.closed.out:  # (and close behind a goblin lookout, where one can stand there)
			if t.kind in ["goblin-lookout", "warning-line", "harvest-cart"]:
				for off in range(30, 100, 10):
					if Delve.d_walk(t.at.x, t.at.y - off, true):
						spots.push_front(t.at - Vector2(0, off))
						print("      behind the lookout at ", t.at, ": ", spots[0])
						break
		spots.push_front(Vector2(1950, 2250) if place == "fields" else Vector2(1350, 1950))  # (hedges on both sides, a hedge)
	var least := 1.0
	var torn := 1.0
	var where := Vector2.ZERO
	var others := []
	var hidden := 0
	var shut := []  # where the leader is behind something that cannot open
	# (Behind the warchief's hall, at the goblin town's north edge: the whole party once stood hidden there.)
	if place == "goblins":
		var th: Dictionary = Fray.R.map.camps[-1]
		for off in range(200, 300, 10):
			if Delve.d_walk(th.x, th.y - off, true):
				spots.push_front(Vector2(th.x, th.y - off))
				print("      behind the hall: ", spots[0])
				break
	for p: Vector2 in spots.slice(0, TRIED):
		if hidden == SPOTS:
			break
		await stand(R, view, p)
		for i in 3:
			var got: Array = await seen(R, view, i)
			if not got:
				# (With all that can open taken away next to nothing of them shows: what hides them cannot open.)
				if i == 0:
					shut.append(p)
				continue
			if asked.has("all"):
				print("      ", place, p, got)
			if i == 0 and (got[0] < least or not where):
				least = got[0]
				where = p
			if i == 0 and road and p == spots[0]:
				torn = await opened(view)
			if i == 0 and got[1] > 0.7:
				break  # (nothing much before them here)
			hidden += int(i == 0)
			if i:
				others.append(got[0])
			if asked.has("log"):
				print("      %s %s %d: %.2f seen, %.2f if nothing opened" % [place, p, i, got[0], got[1]])
		if asked.has("shots") :
			(await picture()).save_png("%s/%s-%d-%d.png" % [asked.shots, place, p.x, p.y])
	var all: float = others.reduce(func(a: float, b: float) -> float: return a + b, 0.0) / maxi(1, others.size())
	ok("%s: %d things can open; the leader stands behind them at %d spots" % [place, tops.size(), hidden], tops.size() > 0 and (hidden >= SPOTS / 2 or road))
	ok("%s: the leader shows: %.2f of them at the least, at %s" % [place, least, where], least >= LEADER)
	ok("%s: nothing that cannot open stands before the leader %s" % [place, shut], shut.is_empty())
	if others:
		ok("%s: the others show: %.2f of them" % [place, all], all >= OTHERS)
	if road:
		ok("%s: what stands beside them stays whole: %.2f%% of the picture opens beside the hedge at %s" % [place, torn * 100, spots[0]], torn < TORN)
	g.stage.visible = true


# The leader at p, the others as near as they can stand.
func stand(R: RefCounted, view: Node, p: Vector2) -> void:
	var taken := [Vector2.ZERO]
	for i in 3:
		for off: Vector2 in ([Vector2.ZERO] if i == 0 else [Vector2(-34, 14), Vector2(34, 14), Vector2(-34, -20), Vector2(34, -20), Vector2(0, -44)]):
			if i == 0 or off not in taken and Delve.d_walk(p.x + off.x, p.y + off.y, true):
				taken.append(off)
				R.units[i].x = p.x + off.x
				R.units[i].y = p.y + off.y
				break
	R.fog.seen.fill(1)
	R.fog.vis.fill(1)
	R.fog.t += 1.0
	view.look = Vector3.INF
	for i in 6:
		await process_frame


# How much of champion i is seen, and how much if nothing opened: the dots that change without them.
func seen(R: RefCounted, view: Node, i: int) -> Array:
	var u: RefCounted = R.units[i]
	var mine: Array = view.fighters.get_children().filter(func(f: Node) -> bool:
		return f is Fighter and not f.monster and Vector2(f.position.x, f.position.z).distance_to(Vector2(u.x, u.y) * Fray.S) < 0.1)
	if not mine:
		return []
	g.process_mode = Node.PROCESS_MODE_DISABLED
	var body: Node3D = mine[0]
	var open: int = await dots(view, u, body)
	RenderingServer.global_shader_parameter_set(&"party_z", Vector4.ONE * 1e6)
	var shut: int = await dots(view, u, body)
	RenderingServer.global_shader_parameter_set(&"party_z", places())
	for n: GeometryInstance3D in tops:
		n.layers = 0
	var whole: int = await dots(view, u, body)
	for n: GeometryInstance3D in tops:
		n.layers = Paint.MAIN
	g.process_mode = Node.PROCESS_MODE_INHERIT
	return [minf(1.0, float(open) / whole), minf(1.0, float(shut) / whole)] if whole > 60 else []


func dots(view: Node, u: RefCounted, body: Node3D) -> int:
	var a: Image = await picture()
	body.visible = false
	var b: Image = await picture()
	body.visible = true
	var by := Vector2(a.get_size()) / root.get_visible_rect().size
	var foot: Vector2 = view.screen(u.x, 0.15, u.y) * by
	var head: Vector2 = view.screen(u.x, 1.35, u.y) * by
	var n := 0
	for y in range(maxi(0, int(head.y)), mini(a.get_height(), int(foot.y))):
		for x in range(maxi(0, int(foot.x - (foot.y - head.y) * 0.25)), mini(a.get_width(), int(foot.x + (foot.y - head.y) * 0.25))):
			var c := a.get_pixel(x, y) - b.get_pixel(x, y)
			n += int(absf(c.r) + absf(c.g) + absf(c.b) > 0.06)
	return n


# How much of the picture opens for them where they stand now.
func opened(view: Node) -> float:
	g.process_mode = Node.PROCESS_MODE_DISABLED
	view.scenery.visible = false  # (the grass sways on by itself)
	var a: Image = await picture()
	RenderingServer.global_shader_parameter_set(&"party_z", Vector4.ONE * 1e6)
	var b: Image = await picture()
	RenderingServer.global_shader_parameter_set(&"party_z", places())
	view.scenery.visible = true
	g.process_mode = Node.PROCESS_MODE_INHERIT
	var n := 0
	for y in range(0, a.get_height(), 2):
		for x in range(0, a.get_width(), 2):
			var c := a.get_pixel(x, y) - b.get_pixel(x, y)
			n += int(absf(c.r) + absf(c.g) + absf(c.b) > 0.06)
	return n * 4.0 / (a.get_width() * a.get_height())


func places() -> Vector4:
	var zs := Vector4.ONE * 1e6
	for k in 3:
		zs[k] = g.F.R.units[k].y * Fray.S
	return zs


func picture() -> Image:
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	return root.get_texture().get_image()
