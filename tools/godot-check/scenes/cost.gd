# What a picture costs, place by place, and what each part of it takes: the speed test of a trial (ui/start/speed.gd) at
# chosen spots, in one go, without the buttons. Nobody fights and all stands still. A computer that draws without a graphics
# chip says which part is dear and whether a change helps, not how fast a phone is.
# Best run by cost.py, which counts dots. By itself, in milliseconds (they waver by a quarter):
#   LP_NUM_THREADS=0 xvfb-run -a -s "-screen 0 1000x720x24" godot --path godot -s ../tools/godot-check/scenes/cost.gd
#     --resolution 933x704 --audio-driver Dummy --rendering-driver opengl3 -- size=933x704
#     at=fields[,wood,goblins,street] [parts=1] [n=3] [spot=x;y]
extends "road.gd"

const Raid := preload("res://rules/battle/raid.gd")
const SPOTS := {
	fields = [[1950, 2250], [1262, 2350], [650, 700], [1650, 1350]],
	wood = [[950, 2850], [1150, 150], [1650, 1050], [750, 1450]],
	goblins = [[60, 1900], [60, 1120], [300, 400], [840, 1560]],
	street = [[0, 0]],
}


func play() -> void:
	Quality.adapts = false
	Quality._set = asked.get("q", "high")
	if asked.has("dots"):  # (smooth edges count each blank picture twice more)
		root.msaa_3d = Viewport.MSAA_DISABLED
	Engine.max_fps = 0
	await ready_town(3)
	for place: String in str(asked.get("at", "fields,wood,goblins,street")).split(","):
		var view: Node
		if place == "street":
			view = g.streets.town
			await rest(1)
			g.let_all_go()
			g.process_mode = Node.PROCESS_MODE_DISABLED
			await times(place, view, [0, 0])
			g.process_mode = Node.PROCESS_MODE_INHERIT
			continue
		if place == "goblins":
			Road.on = false
			g.Taps.act(g, "enter")
		else:
			Road.on = true
			Road.road_upgrade()
			S().road = {circles = [0.0, 1.0], version = 2.0}
			if place == "wood":
				Road.road_set_out(1)
			else:
				Road.road_set_out()
		await rest(0.4)
		var R: RefCounted = g.F.R
		view = g.fights.view
		R.speed = 0.0
		R.gobs.clear()
		for s: Array in ([Array(str(asked.spot).split_floats(";"))] if asked.has("spot") else SPOTS[place]):
			for i in R.units.size():
				R.units[i].x = s[0] + [0, -34, 34][i % 3]
				R.units[i].y = s[1] + [0, 14, 14][i % 3]
			R.fog.seen.fill(1)
			R.fog.vis.fill(1)
			R.fog.t += 1.0
			view.look = Vector3.INF
			await rest(0.3)
			g.process_mode = Node.PROCESS_MODE_DISABLED
			await times(place, view, s)
			g.process_mode = Node.PROCESS_MODE_INHERIT
		g.St.busy = false
		Raid.raid_close()
		g.St.busy = false
		await rest(0.4)


# How long the processor itself worked on one picture, in ms: on Linux, with one thread (LP_NUM_THREADS=0), whatever else
# the computer does meanwhile is not counted.
func took(n: int) -> float:
	RenderingServer.force_draw(false)
	var t := worked()
	for i in n:
		RenderingServer.force_draw(false)
	return (worked() - t) / n


static func worked() -> float:
	return FileAccess.open("/proc/self/schedstat", FileAccess.READ).get_line().get_slice(" ", 0).to_float() / 1e6


# With dots=1: how many dots are painted for each picture instead, shadow picture included, those painted over again counted
# each time. It is exact, and what most of a phone's time goes to; Mesa's HUD writes it into a file (cost.py reads it):
# three pictures of each part, and between them pictures of nothing.
func dots(what: String, view: Node) -> void:
	print("DOTS ", what)
	view.visible = false
	for i in 2:
		RenderingServer.force_draw()
	view.visible = true
	for i in 3:
		RenderingServer.force_draw()


func times(place: String, view: Node, s: Array) -> void:
	RenderingServer.render_loop_enabled = true
	g.stage.visible = false
	await process_frame
	await process_frame
	var by_dots := asked.has("dots")
	if by_dots:
		RenderingServer.render_loop_enabled = false
		dots("%s %s,everything" % [place, s], view)
	var n := int(asked.get("n", 3))
	var all := [0.0 if by_dots else took(n)]
	var line := "%d draws, %d triangles" % [Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)]
	if asked.has("parts"):
		var speed: CanvasLayer = load("res://ui/start/speed.gd").new(g)
		for part: Array in speed._town(view) if place == "street" else speed._battle(view):
			part[1].call(false)
			await process_frame
			var without := 0.0
			if by_dots:
				dots("%s %s,without %s" % [place, s, part[0]], view)
			else:
				without = took(n)
			part[1].call(true)
			await process_frame
			all.append(0.0 if by_dots else took(n))
			line += "\n      %-26s %6.1f" % [part[0], (all[-1] + all[-2]) / 2 - without]
		speed.free()
	elif not by_dots:
		all.append_array([took(n), took(n)])
	if by_dots:
		for i in 900:  # (until the last of it is on file)
			if i == 4:
				view.visible = false
			RenderingServer.force_draw()
		view.visible = true
	all.sort()
	if not by_dots:
		print("COST %s %s %.1f ms (%.1f to %.1f), %s" % [place, s, all[all.size() / 2], all[0], all[-1], line])
	g.stage.visible = true
