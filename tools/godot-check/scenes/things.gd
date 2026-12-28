# The larger things of the goblin town's scenery (zones.gd, `things`), in the real game: none
# that looks solid reaches onto ground where a champion can stand; none lies on the road, by a chest or in a fire;
# planting them draws nothing from the game's dice; and each table names models that are there.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/things.gd
#     --resolution 640x360 --audio-driver Dummy --fixed-fps 60 -- size=640x360
extends "../ui/real/battles.gd"

const Ground := preload("res://rules/battle/delvewalk.gd")
const REACH := 8.0  # so far (a fifth of a metre) a root or a stone may stick out over open ground
const CHEST := 0.9  # what is higher than this over the ground is over their heads or their arms


func play() -> void:
	await ready_town(3)
	for zone: String in Zones.TABLE:
		for kind: Dictionary in Zones.TABLE[zone].things.kinds:
			ok("%s has its %s" % [zone, kind.model], ResourceLoader.exists("res://assets/made/shared/props/%s.glb" % kind.model))
	g.Taps.act(g, "enter")
	await rest(0.4)
	var R: RefCounted = g.F.R
	var view: Node = g.fights.view
	var things: Array = view.scenery.things
	var worst := 0.0
	var what := ""
	var near := []
	var count := {}
	for t: Dictionary in things:
		count[t.kind] = count.get(t.kind, 0) + 1
		var kind: Dictionary = Zones.TABLE.goblin_town.things.kinds.filter(func(k: Dictionary) -> bool: return k.model == t.kind)[0]
		var out := 0.0 if kind.get("soft") else over(R.map, t)
		if out > worst:
			worst = out
			what = "%s at %s" % [t.kind, t.at.round()]
		for o: Dictionary in R.map.chests + view.goblins.fires:
			if t.at.distance_to(Vector2(o.x, o.y)) < 22:
				near.append([t.kind, t.at.round()])
		for i in range(1, R.map.road.size()):
			var a := Vector2(R.map.road[i - 1].x, R.map.road[i - 1].y)
			var b := Vector2(R.map.road[i].x, R.map.road[i].y)
			if t.at.distance_to(Geometry2D.get_closest_point_to_segment(t.at, a, b)) < 27:
				near.append([t.kind, t.at.round()])
	ok("all five kinds: %s" % count, count.size() == 5)
	ok("nothing solid where they walk: %.0f over at the most %s" % [worst, what], worst <= REACH)
	ok("nothing on the road, by a chest or in a fire: %s" % [near], near.is_empty())
	# The speed test's switch: gone with it, and back again.
	var dots: Array[int] = []
	RenderingServer.render_loop_enabled = true
	for leave: bool in [false, true, false]:
		view.scenery.things_off = leave
		for i in 4:
			await RenderingServer.frame_post_draw
		var n := 0
		for group: RefCounted in view.goblins._groups:
			n += group.body.visible_instance_count if group.thin else 0
		dots.append(n)
	RenderingServer.render_loop_enabled = false
	ok("the switch leaves them out and brings them back: %s in view" % [dots], dots[0] > 0 and dots[1] == 0 and dots[2] == dots[0])
	Dice.seed_with("things")
	var first := Dice.rand()
	Dice.seed_with("things")
	view.scenery._things()
	ok("the game's dice lie as they lay", Dice.rand() == first)
	Dice.seed_with("")


# How far a thing's own corners, up to a champion's chest, reach over ground where one can stand.
func over(map: Dictionary, t: Dictionary) -> float:
	var worst := 0.0
	var mesh: Mesh = Models.parts("shared/props/%s.glb" % t.kind)[0][0]
	for v: Vector3 in mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX]:
		var spot: Vector3 = t.stands * v
		if spot.y < 0 or spot.y > CHEST:
			continue
		var p := Vector2(spot.x, spot.z) / Fray.S
		for ring: float in [0.0, 2.0, 4.0, 6.0, 8.0, 10.0, 14.0, 20.0, 30.0]:
			var out := false
			for i in 8:
				var q := p + Vector2.from_angle(i * TAU / 8) * ring
				if q.x < 20 or q.x > map.w - 20 or not Ground.d_walk(q.x, q.y):
					out = true
			if out:
				worst = maxf(worst, ring)
				break
	return worst
