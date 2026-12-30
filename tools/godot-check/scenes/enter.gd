# Going into a place again: what stands there is remembered from the last time (Scenery.kept), and it is to the last leaf what
# is worked out anew; also after a battle that was closed before its first picture. And how long each going in takes by this
# machine's processor (no phone; no picture is drawn): the first time, and the second.
#   xvfb-run -a -s "-screen 0 1000x720x24" godot --path godot -s ../tools/godot-check/scenes/enter.gd
#     --resolution 933x704 --audio-driver Dummy -- size=933x704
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
