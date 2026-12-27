# Graphics quality (godot/scenes/paint/quality.gd): what Auto does at which pace, the battery saver, and that a town
# already open changes with the level. After the bake and an import:
#   godot --headless --path godot -s ../tools/godot-check/scenes/quality.gd
extends SceneTree

var wrong := 0
var now := 100000.0


func is_so(what: String, yes: bool) -> void:
	if not yes:
		wrong += 1
		print("WRONG  ", what)


func pictures(many: int, ms: float, view := "town") -> void:
	for i in many:
		now += ms
		Quality._node._touched = now
		Quality._node.pace(now, view)


func fresh(level := "auto") -> void:
	Quality._steps = 0
	Quality.set_level(level)
	now = maxf(now, Quality._now()) + 1000
	Quality._node._until = 0
	Quality._node.pace(now, "")
	Quality._node._until = 0


# What is waited for after a view opens is told by the real clock: here it is over.
func opened(view := "town") -> void:
	now += 10
	Quality._node.pace(now, view)
	Quality._node._until = 0


func _init() -> void:
	await process_frame
	is_so("nothing is held back before it is asked for", Quality.level() == "" and Quality.shadow(2048) == 1024 and not Quality.sparse())
	Quality.set_level("auto")
	await process_frame
	await process_frame
	Quality._node.set_process(false)
	is_so("Auto is High on a computer", Quality.here() == "High")

	fresh()
	opened()
	pictures(20 + 400, 16)
	is_so("a quick device stays", Quality.here() == "High")
	Quality._node.rest()
	Quality._node._until = 0
	pictures(20 + 65, 50)
	is_so("a slow one steps down once", Quality.here() == "Medium")
	Quality._node._until = 0
	pictures(400, 16)
	is_so("and never up again", Quality.here() == "Medium")
	pictures(120, 50)
	is_so("then to Low", Quality.here() == "Low")
	pictures(400, 200)
	is_so("which is the last", Quality.here() == "Low" and Engine.max_fps == 30)

	fresh()
	opened()
	Quality._node._until = now + Quality.PACE.settle
	pictures(12, 240)
	is_so("the first three seconds do not count", Quality.here() == "High" and Quality._node._n == 0)
	fresh()
	opened()
	pictures(20 + 45, 16)
	pictures(1, 6000)
	pictures(44, 16)
	is_so("nor does one long wait", Quality.here() == "High")
	fresh()
	for i in 12:
		opened("battle" if i % 2 else "town")
		pictures(20 + 60, 45, "battle" if i % 2 else "town")
	is_so("each view that opens starts the count afresh", Quality.here() == "High")
	fresh("high")
	opened()
	pictures(400, 60)
	is_so("a level that was chosen stays", Quality.level() == "high")
	fresh()
	pictures(400, 60, "")
	is_so("nothing in 3D, nothing to count", Quality.here() == "High" and Engine.max_fps == 0)

	for view: String in ["town", "room", "battle"]:
		fresh()
		opened(view)
		now += Quality.IDLE.after + 10
		Quality._node.pace(now, view)
		is_so("a minute untouched: " + view, Engine.max_fps == (0 if view == "battle" else 20))
		Quality._node._held[0] = true
		Quality._node.pace(now + 16, view)
		is_so("a thumb on the stick is a touch: " + view, Engine.max_fps == 0)
		Quality._node._held.clear()

	var town := Town.new()
	root.add_child(town)
	town.follow(0, 9, 0)
	is_so("a town drawn behind the start screen does not count", Quality._node._seen == "")
	town.follow(0, 9, 0.02)
	is_so("one you stand in does", Quality._node._seen == "town")
	var grass := {}
	var stones := {}
	for l: Array in [["low", 0, 320, 1.0], ["medium", 1024, 800, 1.5], ["high", 2048, 800, 2.0]]:
		fresh(l[0])
		town.follow(0, 9, 0.02)
		is_so("shadows at " + l[0], town.light._dots == l[1])
		is_so("snow at " + l[0], town.fall._many.snow == l[2])
		is_so("sharpness at " + l[0], is_equal_approx(root.scaling_3d_scale, minf(1, l[3] / Quality.dots_a_point())))
		grass[l[0]] = town.grass._kinds.map(func(k: Dictionary) -> int: return k.many.instance_count).reduce(func(a: int, b: int) -> int: return a + b)
		var n := 0
		for x in range(-40, 41, 10):
			for z in range(-40, 41, 10):
				town.look = Vector3.INF
				town.follow(x, z, 0.02)
				town.follow(x, z, 0.02)
				n += town._crowds["mossy-stone"]._now.size()
		stones[l[0]] = n
	is_so("half the grass and stones at Low", grass.low < grass.high * 0.6 and grass.medium == grass.high and stones.low < stones.high * 0.7 and stones.medium == stones.high)
	town.light.shadows = false
	fresh("medium")
	is_so("a light that is put out stays out", town.light._dots == 0)
	town.light.shadows = true
	is_so("and comes back", town.light._dots == 1024)
	print("quality: ", "all right" if not wrong else "%d wrong" % wrong, "  ", grass, stones)
	quit(1 if wrong else 0)
