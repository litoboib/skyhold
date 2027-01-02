# The goblin road on the screens (js/roadview.js): its map, which the South Gate and a walk open, and what a walk says
# along the top of a battle. The rules of it: rules/battle/road.gd.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const F := preload("res://rules/battle/fight.gd")
const Road := preload("res://rules/battle/road.gd")
const Places := preload("res://rules/town/townplaces.gd")


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


## Whether that gate of the town (its bearing) leads out onto the road.
static func leads(deg: float) -> bool:
	return Road.road_gate(deg)


## The gate the road begins at: its bearing.
static func gate() -> int:
	return int(Road.trail().gate)


## Whether the way into the goblin town is on foot, and not by the portal.
static func on_foot() -> bool:
	return leads(gate())


static func gate_name() -> String:
	return t("sbm.gate.%d" % gate())


## Where the gate stands in the town.
static func door() -> Vector2:
	var p := Places.at(gate(), 56)
	return Vector2(p[0], p[1])


## The road's map (pages/road.gd): from the gate it sets out, on the road it leads the party on.
static func chart() -> Dictionary:
	var walks := Road.on_road()
	var ready := walks or Road.road_ready()
	var stops := Road.road_stops().map(
		func(s: Dictionary) -> Dictionary:
			var known: bool = s.state != "unknown"
			var out := {i = s.i, name = s.name if known else t("field.road.unknown"), state = s.state, say = t("field.road." + ("travel" if s.jump else s.state)) if known else ""}
			if s.jump:
				out.jump = true
			return out
	)
	var fork: bool = walks and F.R.map.get("fork", false)
	# (The area's side path, if it has one: rules/battle/roadside.gd.)
	var side: String = F.R.map.zone.name if walks and F.R.map.has("zone") else ""
	var line := "guide"
	if side:
		line = "sideHint." + side
	elif fork:
		line = "fork"
	elif not ready:
		line = "need"
	elif not walks and stops.any(func(s: Dictionary) -> bool: return s.has("jump")):
		line = "jump"
	# (An area on trial joins nothing: it has no place on the road's map, only its own name and ways.)
	var trial := Road.trial()
	var words: Dictionary = F.R.map.get("words", {}) if walks else {}
	var go := [C.tap(t("field.road.set"), "set_out", {i = -1}, not ready)]
	if walks:
		go = [C.tap(t("field.road.walk"), "walk", {circle = true, east = false}), C.tap(t("field.road." + words.get("west", "west") if fork else "field.road.exit"), "walk", {circle = false, east = false})]
		if fork:
			go.append(C.tap(t("field.road." + words.get("east", "east")), "walk", {circle = false, east = true}))
		if side:
			go.append(C.tap(t("field.road.side." + side), "walk", {circle = false, east = false, side = true}))
	if trial:
		return {gate = "", title = t("field.road." + trial), stops = [], line = t("field.road." + line), go = go, plain = true}
	return {gate = gate_name(), title = t("field.road.path"), stops = stops, line = t("field.road." + line), go = go}


# ---------- over the battle ----------

## Along the top: where they are, and why the way home or on is shut now.
static func top() -> Array:
	var out := [{t = Road.road_name(int(F.R.road.i)), kind = "b"}]
	if not F.R.over and not Road.road_calm() and (Road.road_home_near() or Road.road_exit_near()):
		out.append({t = t("field.road.lock"), col = "ffd18d"})
	return out


## The buttons under it.
static func ways() -> Array:
	var out := [{k = "map", t = t("field.road.map")}]
	if Road.road_calm():
		if Road.road_home_near():
			out.append({k = "home", t = t("field.road.home")})
		if Road.road_exit_near():
			out.append({k = "next", t = t("field.road.go", {name = Road.road_name(int(F.R.road.i) + 1)}), look = "go"})
	return out
