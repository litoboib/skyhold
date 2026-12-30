# Going into a place again: what stands there is remembered from the last time (Scenery.kept), and it is to the last leaf what
# is worked out anew; also after a battle that was closed before its first picture. And how long each going in takes by this
# machine's processor (no phone; no picture is drawn): the first time, and the second. Also that all a battle or a room is painted
# with is made ready in town (Beforehand): after some fighting everywhere none is missing on its list. write=1: writes the list.
# (One deeper level, the halls, is ONLY OPENED TO LOOK at what it is painted with: everyone stands still, nobody fights and no
# moment of the rules goes by there. The owner allowed that, and no more, on 27 December 2026.)
#   xvfb-run -a -s "-screen 0 1000x720x24" godot --path godot -s ../tools/godot-check/scenes/enter.gd
#     --resolution 933x704 --audio-driver Dummy --fixed-fps 60 -- size=933x704 [write=1]
extends "../ui/real/battles.gd"

const Road := preload("res://rules/battle/road.gd")
const PLACES := ["Fields", "Wood", "goblin town"]


func enter(place: String) -> float:
	g.St.busy = false
	Road.on = place != "goblin town"
	S().road = {circles = [0.0, 1.0], version = 2.0}
	var from := Time.get_ticks_usec()
	if Road.on:
		Road.road_set_out(PLACES.find(place))
	else:
		g.fights.Raid.start_town(1)
	return (Time.get_ticks_usec() - from) / 1000.0


func leave() -> void:
	g.F.R.over = true
	g.fights.Raid.raid_close()
	g.St.busy = false
	await rest(0.5)


func ready_shaders() -> void:
	Beforehand._left = [null]
	Beforehand._kinds = false
	g.streets.town.add_child(Beforehand.new(g.streets.town))
	enter("Fields")
	await rest(1.0)
	ok("nothing is made ready beforehand while a battle is on", Beforehand._left == [null])
	await leave()
	ok("the town makes the battles' shaders ready", await until(func() -> bool: return Beforehand.done()) or asked.has("write"))
	for place: String in PLACES + ["defense", "woods", "frost"]:
		match place:
			"defense":
				S().breakQ = 1.0
				g.St.busy = false
				g.RaidDefense.maybe_defend()
			"woods", "frost":
				g.fights.Raid.start_town(1, {region = place, floor = 1.0})
			_:
				enter(place)
		await rest(0.3)
		ok("%s: they fight for a while" % place, g.fights.on())
		if g.fights.on():
			for u: RefCounted in g.F.R.units:  # (nobody falls)
				u.max *= 1000
				u.hp = u.max
			await game(20)
			await leave()
			S().erase("trip")
	deeper = true
	g.fights.Raid.start_dungeon(2.0)
	g.F.R.speed = 0.0
	await rest(0.3)
	await leave()
	deeper = false
	for room: String in ["lodge", "forge", "tower"]:
		g.rooms.enter(room)
		if g.rooms.on():
			await rest(0.3)
			g.rooms.leave()
			await rest(0.3)
			print("  (looked into the %s)" % room)
	var more := Paint.all().filter(func(k: String) -> bool: return not Beforehand.known.has(k))
	if asked.has("write"):
		var all: Array = JSON.parse_string(FileAccess.get_file_as_string(Beforehand.LIST))
		FileAccess.open(ProjectSettings.globalize_path(Beforehand.LIST), FileAccess.WRITE).store_string(JSON.stringify(all + more, "\t") + "\n")
	else:
		ok("and the streets, the battles and the rooms use no other: %s" % [more], more.is_empty())


# All that stands in the place, in numbers.
func standing() -> Dictionary:
	var scenery: Scenery = g.fights.view.scenery
	var out := {things = str(scenery.things).hash(), planks = str(scenery.planks).hash(), rocks = scenery._rocks.duplicate()}
	out.crowds = scenery._crowds.map(func(l: Scenery.Lot) -> Array: return l._ready.duplicate(true))
	out.groups = g.fights.view.goblins._groups.map(func(o: Object) -> Array: return [o.places.duplicate(), o.hues.duplicate(), o.balls.duplicate()])
	if scenery.closed:
		out.closed = [str(scenery.closed.out), scenery.closed.squares.duplicate(), scenery.closed.edges.duplicate(true)]
	return out


func clumps(all: Dictionary) -> int:
	return all.crowds[-1].reduce(func(n: int, square: Dictionary) -> int: return n + square.full.size() / 16, 0)


func play() -> void:
	Quality.adapts = false
	Quality._set = "high"
	await ready_town(3)
	Road.road_upgrade()
	await ready_shaders()
	for place: String in PLACES:
		Scenery._kept.clear()
		var first := enter(place)
		await rest(0.3)
		var fresh := standing()
		await leave()
		var second := enter(place)
		await rest(0.3)
		var again := standing()
		await leave()
		print("  %s: %.0f ms the first time, %.0f the second" % [place, first, second])
		ok("%s stands there again as it was: %d clumps of grass" % [place, clumps(fresh)], clumps(fresh) > 100 and again == fresh)
		Scenery._kept.clear()
		enter(place)
		g.F.R.over = true
		g.fights.Raid.raid_close()
		g.St.busy = false
		await rest(0.5)
		enter(place)
		await rest(0.3)
		ok("%s too, after a battle closed before its first picture" % place, standing() == fresh)
		await leave()
