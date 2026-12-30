# What a view of the road costs with every goblin of the area awake round the party, at a hedge: the worst fight there can
# be. And that nobody sees a goblin change between its full and its light body (FULL in scenes/battle/fighters.gd).
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/pack.gd --resolution 844x390
#     --audio-driver Dummy --fixed-fps 60 --rendering-driver opengl3 -- size=844x390 [area=1] [shots=<folder>] [log=1] [ms=1]
#     [band=1: only the largest band of the area]
extends "road.gd"

const Delve := preload("res://rules/battle/delvewalk.gd")
const ALL := [70, 161311]  # everyone awake at once (30 December 2026: 69 and 157,851 at 844x390)
const BAND := [52, 122668]  # the largest band (45 and 121,165; at 840x640 41 and 101,945)
const HEDGES := [[Vector2(1950, 2250), Vector2(1950, 1050), Vector2(1650, 375)], [Vector2(1650, 1350), Vector2(1350, 1950), Vector2(750, 450)]]


func look(name: String) -> void:
	var R: RefCounted = g.F.R
	var view: Node = g.fights.view
	R.speed = 0.0
	g.stage.visible = false
	if asked.has("band"):
		var bands: Array = R.map.camps.map(func(k: Dictionary) -> Array: return R.gobs.filter(func(o: RefCounted) -> bool: return o.camp == k.i))
		bands.sort_custom(func(a: Array, b: Array) -> bool: return a.size() > b.size())
		R.gobs.assign(bands[0])
	for gob: RefCounted in R.gobs:
		gob.denSleeper = false
		gob.x = -500.0
	var alone := []
	for p: Vector2 in HEDGES[int(asked.get("area", "0"))]:
		await stand(R, view, p)
		await picture("%s-%d-%d-alone" % [name, p.x, p.y])
		alone.append(cost())
	var most := [0, 0]
	var at := 0
	for p: Vector2 in HEDGES[int(asked.get("area", "0"))]:
		var who: Array = R.gobs.duplicate()
		var taken: Array = [p, p + Vector2(-30, 40), p + Vector2(40, 40)]
		for i in 400:
			var s := p + Vector2.from_angle(i * 2.4) * (40 + i * 0.6)
			if who and Delve.d_walk(s.x, s.y) and taken.all(func(o: Vector2) -> bool: return o.distance_to(s) > 26):
				taken.append(s)
				who[0].x = s.x
				who[0].y = s.y
				who.pop_front()
		await stand(R, view, p)
		for i in 60:
			await process_frame
		await picture("%s-%d-%d-pack" % [name, p.x, p.y])
		var now := cost()
		print("      %s %s: %d draws, %d triangles; without goblins %d, %d" % [name, p, now[0], now[1], alone[at][0], alone[at][1]])
		at += 1
		for i in 2:
			most[i] = maxi(most[i], now[i])
		if asked.has("log"):
			await parts(view)
		if asked.has("ms"):
			var times := []
			for i in 15:
				var from := Time.get_ticks_usec()
				await picture("ms")
				times.append((Time.get_ticks_usec() - from) / 2000.0)
			times.sort()
			print("      MS %s %s %.1f" % [name, p, times[4]])
	var may: Array = BAND if asked.has("band") else ALL
	ok("%s: %d goblins awake at a hedge: at most %d draws (%d allowed)" % [name, R.gobs.size(), most[0], may[0]], most[0] <= may[0])
	ok("%s: at most %d triangles (%d allowed)" % [name, most[1], may[1]], most[1] <= may[1])
	# The same moment, everyone in the full body and everyone in the light one.
	g.process_mode = Node.PROCESS_MODE_DISABLED
	var two: Array[Image] = []
	for light: bool in [false, true]:
		for f: Node in view.fighters.get_children():
			if f is Fighter and f.monster and f.has_light_body():
				f.wear_light_body(light)
		two.append(await picture("%s-%s" % [name, "light" if light else "full"]))
	g.process_mode = Node.PROCESS_MODE_INHERIT
	var apart: float = two[0].compute_image_metrics(two[1], true).root_mean_squared
	ok("%s: a goblin that changes its body does not catch the eye: %.2f" % [name, apart], apart > 0 and apart < 4.0)


func cost() -> Array:
	return [int(Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)), int(Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME))]


# What each fighter in view is drawn with.
func parts(view: Node) -> void:
	for f: Node in view.fighters.get_children():
		if not f is Fighter or not f.visible:
			continue
		var out := []
		for m: Node in f.find_children("*", "MeshInstance3D", true, false):
			if m.is_visible_in_tree() and m.mesh:
				var n := 0
				for s in m.mesh.get_surface_count():
					n += m.mesh.surface_get_array_index_len(s) / 3
				out.append([n, "shadow" if m.layers == Paint.SHADE else "layer %d" % m.layers])
		print("        ", "goblin " if f.monster else "champion ", f.o.get("k"), " light" if f.monster and f.light_body else "", " ", out)
