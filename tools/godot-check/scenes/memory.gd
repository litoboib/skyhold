# What the pictures weigh on the way through the road to the goblin town, the town itself and home again, twice: each place
# lets go of the last one's, the second round weighs what the first did, and the road is hardly heavier than the town.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/memory.gd
#     --resolution 844x390 --audio-driver Dummy --fixed-fps 60 -- size=844x390
extends "../ui/real/battles.gd"

const Road := preload("res://rules/battle/road.gd")
const State := preload("res://rules/core/state.gd")
const MORE := 5.0  # so many MB the road may weigh more than the goblin town
const SLACK := 0.5


func weigh(name: String) -> float:
	for i in 6:
		await process_frame
	RenderingServer.render_loop_enabled = true
	for i in 4:
		await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	var mb := Performance.get_monitor(Performance.RENDER_TEXTURE_MEM_USED) / 1048576.0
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
