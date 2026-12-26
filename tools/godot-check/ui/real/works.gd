# What the streets show of the hour, the weather, and what the town did: rain, late lights, a festival on its day, a vigil,
# who lives in the quarter, and a ruin with no light.   -- size=844x390 [shots=<folder>]
extends "battles.gd"

const Weather := preload("res://rules/town/weather.gd")
const Places := preload("res://rules/town/townplaces.gd")
const TownClock := preload("res://rules/town/clock.gd")
const H := 3600000.0


# On to the next hour that is as asked for, and the streets drawn anew.
func hour_when(is_so: Callable) -> bool:
	for i in 24 * 60:
		if is_so.call(Weather.wx_now()):
			await look()
			return true
		Clock.set_world(Clock.world_now() + H)
	return false


func look() -> void:
	g.streets.look_round()
	await rest(0.2)


func play() -> void:
	await ready_town(3)
	var st: Node = g.streets
	var town: Node = st.town
	var works: Node = town.works
	S().clearedAt = 1e15  # (no goblins meanwhile)
	st.stand(st.START)
	st.make_room(false)
	ok("a clear day", await hour_when(func(w: Dictionary) -> bool: return w.k == "clear" and w.phase == "day") and town.weather == "clear" and town.phase == "day")
	await shot("clear")
	for k: String in ["rain", "snow", "storm", "fog"]:
		if Weather.D.WX.has(k):
			var found := await hour_when(func(w: Dictionary) -> bool: return w.k == k and w.phase == "day")
			if found:
				ok("%s shows in the streets" % k, town.weather == k)
				await shot(k)
	ok("at 21 most windows are lit", await hour_when(func(w: Dictionary) -> bool: return w.h >= 21 and w.h < 22) and town.phase == "night" and not town.late)
	ok("at 23 they sleep", await hour_when(func(w: Dictionary) -> bool: return w.h >= 23) and town.late)
	# The journal: what was built, and a festival on its day.
	await hour_when(func(w: Dictionary) -> bool: return w.phase == "day" and w.h < 10 and w.k == "clear")
	var bare: int = corners(works._square)
	S().journal = {rep = 0.0, news = [], decor = ["garden", "banner"], honors = []}
	await look()
	var built := corners(works._square)
	ok("a garden and a banner on the square", built > bare)
	S().journal.festival = TownClock.day_id()
	S().journal.vigilUntil = Clock.world_now() + H
	await look()
	ok("the festival's bunting, and candles", corners(works._square) > built and "festival" in works.built and "vigil" in works.built)
	await shot("a festival")
	Clock.set_world(Clock.world_now() + 24 * H)
	await look()
	ok("gone the day after", corners(works._square) == built)
	# The quarter.
	S().quarter = {day = TownClock.day_id(), homes = [{day = 1.0, who = [S().champs[0].name]}, null, {day = 1.0, who = [S().champs[1].name, S().champs[2].name]}, null, null, null]}
	await look()
	ok("one and two at home in the quarter (%s)" % works.fronts, works.fronts == "102000")
	# Ruins.
	await hour_when(func(w: Dictionary) -> bool: return w.h >= 21 and w.h < 22)
	var inn: String = Places.place_spots(S().plots).lodge.model
	ok("a light at the inn by night", works.lit_place(inn, 0.0) and "door-" + inn in works._shown[2])
	S().lodge.hp = 0.0
	await look()
	ok("none when it lies in ruins", not works.lit_place(inn, 0.0) and not "door-" + inn in works._shown[2])
	await shot("a ruin by night")


static func corners(m: MeshInstance3D) -> int:
	return m.mesh.surface_get_array_len(0) if m.mesh else 0
