# How the two areas of the road to the goblin town look (scenes/scenery/closed.gd, zones.gd): every closed square that meets
# open ground is covered, and none behind it is bare; nothing that looks solid stands on open ground, the road least of all;
# nothing tall hides open ground behind it; the goblins' lookouts are solid, stand by a band and hide nobody; no goblin stands in a puddle; a travel circle is faint while shut and bright once open; a sleeper has its
# "Zzz"; and no view asks more of the phone than the goblin town's busiest.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/road.gd
#     --resolution 640x360 --audio-driver Dummy --fixed-fps 60 -- size=640x360 [area=1] [lush=0.4] [shots=<folder>]  (area 1: the Wood; area=greywatch: Greywatch Rise, an area on trial;
#     lush: how many bushes stand, Closed.lush)
extends "../ui/real/battles.gd"

const Road := preload("res://rules/battle/road.gd")
const REACH := 14.0  # so far (a third of a metre) a bush or a stone may lean out over open ground, up to a chest's height
const CHEST := 0.9
const BY := 330.0  # so near a lookout stands a goblin of its band
const FARM := 450.0  # and so far from the farmhouse it stays: there is no time to spare
const BARE := 34.0  # so far from the next thing no spot of a closed square may be
const DRAWS := 52  # the goblin town at High, 844x390 (28 December 2026)
const CORNERS := 120719  # (30 December 2026: 107,265 at 844x390, crowds with nobody in view no longer counted)


func play() -> void:
	Quality.adapts = false
	Quality._set = "high"
	Closed.lush = float(asked.get("lush", 1.0))
	await ready_town(3)
	Road.on = true
	Road.road_upgrade()
	S().road = {circles = [], version = 2.0}
	var area: String = asked.get("area", "0")
	if area == "1":
		S().road.circles = [0.0, 1.0]
		ok("the party sets out from the circle in the Wood", Road.road_set_out(1))
	elif area != "0":
		# (An area on trial, ROAD_TRIALS in js/roadtable.js: it joins nothing, and is set out for by its name.)
		ok("the party sets out for %s" % area, Road.road_try(area) and Road.trial() == area)
	else:
		ok("the party sets out from the gate", Road.road_set_out())
	await rest(0.4)
	await look(Road.road_name(0) if Road.trial() else ["Fields", "Wood"][int(g.F.R.road.i)])


func look(name: String) -> void:
	var R: RefCounted = g.F.R
	var view: Node = g.fights.view
	var shut: Closed = view.scenery.closed
	R.speed = 0.0
	var bare := []
	for at: Vector2i in shut.squares:
		if shut.squares[at] == "beyond":
			continue
		var deep := shut._deep(at)
		if deep > Closed.DEEPEST:
			continue
		var mid := (Vector2(at) + Vector2.ONE / 2) * Closed.SQUARE
		for i in 9:
			var p := mid + Vector2(i % 3 - 1, i / 3 - 1) * Closed.SQUARE / 3
			if deep == 1 and not shut.covered(p, BARE) or deep > 1 and i == 4 and not shut.covered(p, Closed.SQUARE / 2):
				bare.append([shut.squares[at], p.round()])
	ok("%s: closed ground is covered: %d bare %s" % [name, bare.size(), bare.slice(0, 5)], bare.is_empty())
	# What reaches over open ground, corner by corner.
	var over := {}  # by model: the worst of it
	var meshes := {}
	for t: Dictionary in shut.out:
		if not meshes.has(t.kind):
			var seen: PackedVector3Array = Models.parts(Models.at(t.kind))[0][0].surface_get_arrays(0)[Mesh.ARRAY_VERTEX]
			meshes[t.kind] = seen
		for i in range(0, meshes[t.kind].size(), 3):
			var spot: Vector3 = t.stands * meshes[t.kind][i]
			if spot.y > 0 and spot.y < CHEST:
				var p := Vector2(spot.x, spot.z) / Fray.S
				var far := out_by(shut, p)
				if far > REACH and far > over.get(t.kind, [0])[0]:
					over[t.kind] = [far, t.at.round()]
	ok("%s: nothing solid over open ground: %s" % [name, over], over.is_empty())
	var kinds := {}
	for k: Dictionary in Zones.here().things.kinds:
		kinds[k.model] = k
	var hard := []
	for t: Dictionary in view.scenery.things:
		if not kinds[t.kind].get("soft") and shut.open(t.at):
			hard.append([t.kind, t.at.round()])
	ok("%s: what lies on open ground is soft: %s" % [name, hard], hard.is_empty())
	var tall := []
	for t: Dictionary in shut.out:
		if not t.thin and t.tall > shut.room(t.at, t.foot * 0.5) + 0.01:
			tall.append([t.kind, t.at.round(), t.tall])
	ok("%s: nothing tall hides open ground: %s" % [name, tall.slice(0, 4)], tall.is_empty())
	var watch := shut.out.filter(func(t: Dictionary) -> bool: return t.kind in ["goblin-lookout", "warning-line", "harvest-cart"])
	var wrong := []
	for t: Dictionary in watch:
		var wide: float = t.foot / 0.8
		var low := Array(Models.parts(Models.at(t.kind))[0][0].surface_get_arrays(0)[Mesh.ARRAY_VERTEX]).map(func(v: Vector3) -> Vector3: return t.stands * v)
		if low.any(func(v: Vector3) -> bool: return v.y < CHEST and not view.scenery.shut(Vector2(v.x, v.z) / Fray.S, Vector2.ZERO, 0.0)):
			wrong.append(["one can walk into it", t.at])
		if t.kind == "goblin-lookout" and not R.gobs.any(func(o: RefCounted) -> bool: return Vector2(o.hx, o.hy).distance_to(t.at) < BY):
			wrong.append(["no band near", t.at])
		for b: Dictionary in R.map.blocks:
			if t.kind == "goblin-lookout" and shut._kind(b) == "farm" and Vector2(b.x, b.y).distance_to(t.at) < FARM:
				wrong.append(["by the farmhouse", t.at])
		# (The camera looks down at 45 degrees: it hides as much ground behind it as it is tall.)
		var behind := Rect2(t.at.x - wide - 10, t.at.y - t.tall / Fray.S, wide * 2 + 20, t.tall / Fray.S)
		for o: Dictionary in R.map.camps.reduce(func(all: Array, k: Dictionary) -> Array: return all + Fray.list(k, "seats"), []) + Fray.list(R.map, "chests"):
			for spot: Variant in [o, o.get("patrol")]:
				if spot and behind.has_point(Vector2(spot.x, spot.y)):
					wrong.append(["hides what stands behind it", t.at])
	ok("%s: %d things by the goblins' hand, solid, lookouts by their band, hiding nobody: %s" % [name, watch.size(), wrong], wrong.is_empty() and watch.size() in range(2, 5))
	# The boards over puddles: on a puddle by the road, and lower than the rings and warnings on the floor.
	var part: Array = Models.parts(Models.at("puddle-planks"))[0]
	var boards: Array = view.scenery.planks
	var off := boards.filter(func(b: Dictionary) -> bool:
		var top: float = (b.stands * (part[0] as Mesh).get_aabb()).end.y
		var wet: bool = view.scenery._pools.any(func(w: Vector4) -> bool: return w.z > 20 and b.at.distance_to(Vector2(w.x, w.y)) < 1)
		return top >= view.marks.position.y or not wet or not shut.open(b.at))
	# (As many as the area's table says, zones.gd `planks`: two in the Fields and in the Wood, none on a dry ridge.)
	var planks: int = Zones.here().get("planks", []).size()
	ok("%s: boards lie flat over %d large puddles, %d by its table: %s" % [name, boards.size(), planks, off], off.is_empty() and boards.size() == planks and planks == (0 if Road.trial() else 2))
	var wet := []
	for gob: RefCounted in R.gobs:
		for w: Vector4 in view.scenery._pools:
			if ((Vector2(gob.hx, gob.hy) - Vector2(w.x, w.y)) / Vector2(1, 0.62)).length() < w.z + 8:
				wet.append(Vector2(gob.hx, gob.hy).round())
	ok("%s: none of %d goblins stands in one of %d puddles: %s" % [name, R.gobs.size(), view.scenery._pools.size(), wet], wet.is_empty())
	# The circle, first shut and then open.
	g.stage.visible = false
	var m: Dictionary = R.map
	var stop := int(R.road.i)
	S().road.circles = S().road.circles.filter(func(i: float) -> bool: return i != stop)
	await stand(R, view, Vector2(m.circle.x, m.circle.y + 90))
	var faint := blue(await picture(name + "-shut"), view, m.circle)
	S().road.circles.append(float(stop))
	var bright := blue(await picture(name + "-open"), view, m.circle)
	ok("%s: an open circle shines: %.2f shut, %.2f open" % [name, faint, bright], bright > faint + 0.1)
	# A sleeper, and the same goblin awake.
	var who: Dictionary = Fray.R.gobs[0]
	await stand(R, view, Vector2(who.x, who.y + 60))
	who.denSleeper = false
	var awake := await picture(name + "-awake")
	who.denSleeper = true
	var asleep := await picture(name + "-asleep")
	ok("%s: a sleeper says so" % name, awake.compute_image_metrics(asleep, false).max > 60)
	who.denSleeper = false
	# Views all over the area.
	var most := [0, 0, "", ""]
	for p: Vector2 in spots(shut, m) + watch.map(func(t: Dictionary) -> Vector2: return beside(R, t.at)):
		await stand(R, view, p)
		await picture("%s-%d-%d" % [name, p.x, p.y])
		var now := [Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)]
		if now[1] > most[1]:
			most[1] = now[1]
			most[2] = str(p)
		if now[0] > most[0]:
			most[0] = now[0]
			most[3] = str(p)
	ok("%s: at most %d draws (%d allowed), at %s" % [name, most[0], DRAWS, most[3]], most[0] <= DRAWS)
	ok("%s: at most %d triangles (%d allowed), at %s" % [name, most[1], CORNERS, most[2]], most[1] <= CORNERS)
	g.stage.visible = true


# Where the goblin nearest to p has its place.
func beside(R: RefCounted, p: Vector2) -> Vector2:
	var all: Array = R.gobs.map(func(o: RefCounted) -> Vector2: return Vector2(o.hx, o.hy))
	return all.reduce(func(best: Vector2, at: Vector2) -> Vector2: return at if at.distance_to(p) < best.distance_to(p) else best)


# Open spots, a good way from each other.
func spots(shut: Closed, m: Dictionary) -> Array[Vector2]:
	var out: Array[Vector2] = []
	for y in range(150, int(m.h), 300):
		var best := []
		for x in range(50, int(m.w), 100):
			if shut.open(Vector2(x, y)):
				best.append(Vector2(x, y))
		for k in mini(2, best.size()):
			out.append(best[(best.size() - 1) * k])
	return out


# How far p lies out over open ground (0: over closed ground).
func out_by(shut: Closed, p: Vector2) -> float:
	for ring: float in [0.0, 4.0, 8.0, 12.0, 16.0, 24.0, 32.0, 48.0]:
		for i in 8:
			if not shut.open(p + Vector2.from_angle(i * TAU / 8) * ring):
				return ring
	return 48.0


func stand(R: RefCounted, view: Node, p: Vector2) -> void:
	for i in R.units.size():
		R.units[i].x = p.x + [0, -30, 40][i]
		R.units[i].y = p.y + [0, 40, 40][i]
	R.fog.seen.fill(1)
	R.fog.vis.fill(1)
	R.fog.t = 1e9
	view.look = Vector3.INF
	for i in 4:
		await process_frame


func picture(name: String) -> Image:
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	var pic := root.get_texture().get_image()
	if asked.has("shots"):
		pic.save_png("%s/%s.png" % [asked.shots, name.replace(" ", "-")])
	return pic


# How blue the circle's ground is.
func blue(pic: Image, view: Node, c: Dictionary) -> float:
	var sum := 0.0
	var scale := Vector2(pic.get_size()) / root.get_visible_rect().size
	for i in 24:
		var a := i * TAU / 24
		var p: Vector2 = view.screen(c.x + cos(a) * 43, 0, c.y + sin(a) * 43) * scale
		var dot := pic.get_pixelv(p.clamp(Vector2.ZERO, Vector2(pic.get_size()) - Vector2.ONE))
		sum += (dot.b - dot.r) / 24
	return sum
