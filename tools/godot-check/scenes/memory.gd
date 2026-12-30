# What the pictures weigh on the way through the road to the goblin town, the town itself and home again, twice: each place
# lets go of the last one's, the second round weighs what the first did, and the road is hardly heavier than the town.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/memory.gd
#     --resolution 844x390 --audio-driver Dummy --fixed-fps 60 -- size=844x390
extends "../ui/real/battles.gd"

const Road := preload("res://rules/battle/road.gd")
const State := preload("res://rules/core/state.gd")
const MORE := 5.0  # so many MB the road may weigh more than the goblin town
const SLACK := 2.0  # (small pictures fetched once and kept, as skills and wounds first show; a ground left behind is 12)


func weigh(name: String) -> float:
	for i in 6:
		await process_frame
	RenderingServer.render_loop_enabled = true
	# (Until it has stood still for a second by the clock: the loader's threads bring pictures in and let go of them in their
	# own time, and here the game's clock runs far ahead of them.)
	var mb := -1.0
	var still := Time.get_ticks_msec()
	var end := still + 15000
	var pictures := 0  # (and for so many pictures: on a busy machine one may take that second)
	while Time.get_ticks_msec() < end and (Time.get_ticks_msec() < still + 1000 or pictures < 8):
		await RenderingServer.frame_post_draw
		pictures += 1
		var now := Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576.0
		if absf(now - mb) > 0.05:
			if mb >= 0:
				print("  (%s: %.1f MB, then %.1f)" % [name, mb, now])
			mb = now
			pictures = 0
			still = Time.get_ticks_msec()
	RenderingServer.render_loop_enabled = false
	print("  %s: %.1f MB" % [name, mb])
	return mb


func shut_fight() -> void:
	g.F.R.over = true
	g.fights.Raid.raid_close()
	State.RUN.busy = false
	await rest(1.0)


func play() -> void:
	Quality.adapts = false
	Quality._set = "high"
	await ready_town(3)
	Road.on = true
	var rounds := []
	# (The letters of the numbers over a blow are made at the first blow and kept, some 3 MB: once for good, so before the
	# first weighing. Else it is luck in which round the goblin town's first fight breaks out.)
	S().road = {circles = [0.0, 1.0], version = 2.0}
	State.RUN.busy = false
	Road.road_set_out(0)
	await rest(0.4)
	for i in 12:
		var who: Object = g.F.R.units[0]
		g.F.R.txt.append({x = who.x, y = who.y, s = "%d Aa+-!" % (1234567890 + i), col = "#fff", t = 0.9, big = i % 2 == 1})
	await weigh("(the first numbers)")
	await shut_fight()
	for turn in 2:
		var was := {}
		for i in 2:
			S().road = {circles = [0.0, 1.0], version = 2.0}
			State.RUN.busy = false
			Road.road_set_out(i)
			await rest(0.4)
			was[["Fields", "Wood"][i]] = await weigh(["Fields", "Wood"][i])
		await shut_fight()
		g.fights.Raid.start_town(1)
		await rest(0.4)
		was.town = await weigh("goblin town")
		await shut_fight()
		was.home = await weigh("home")
		rounds.append(was)
	for k: String in rounds[0]:
		ok("%s weighs the same the second time: %.1f, %.1f MB" % [k, rounds[0][k], rounds[1][k]], rounds[1][k] < rounds[0][k] + SLACK)
	for k: String in ["Fields", "Wood"]:
		ok("%s is hardly heavier than the goblin town: %.1f more" % [k, rounds[1][k] - rounds[1].town], rounds[1][k] < rounds[1].town + MORE)
