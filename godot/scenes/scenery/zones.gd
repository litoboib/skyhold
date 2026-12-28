## How the open ground of each place where we fight looks: one table for each. To dress another place, write its table
## here and name it in of(). ground.gdshader paints what `ground` says, scenery.gd plants what `grass` and `stones` say.
## Lengths are the level's own (40 to a metre); colours as a page writes them.
class_name Zones

const GRASS := "stonebridge/props/grass.glb"  ## the town's own clump: its plain kind, white, takes any colour

const TABLE := {
	goblin_town = {
		ground = {
			earth = ["#4a3a2b", "#2f261e", "#6a5438"],  # the common, the burnt and the dusty
			turf = "#4d4a2c",  # what shows between the clumps
			road = "#67594a",
			cobble = "#7f705e",
			gap = "#372d25",
			wide = 27.0,  # from the middle of the road to its edge
			ragged = 13.0,  # so far in and out the edges run
			plaza = 92.0,
			puddle = "#434a50",
			puddles = 15,  # in the whole place
		},
		grass = {
			colors = ["#a87428", "#926222", "#7f5f20", "#665a22", "#8a4a1c", "#b5863a", "#6a4220"],
			bend = 0.05,  # how far the wind moves a tip, in metres
			# Where it grows: along what, from how far off it to how far, how many to each 40 along it, how large (1: some 45
			# cm high) at its foot and at its far side, and what share of the way has none (it grows in stretches).
			rows = [
				{along = "houses", from = 1, to = 22, many = 11.0, size = [0.95, 0.45], bare = 0.22},
				{along = "sides", from = -26, to = 34, many = 12.0, size = [1.1, 0.5], bare = 0.2},
				{along = "walls", from = 0, to = 26, many = 9.0, size = [0.95, 0.5], bare = 0.2},
				{along = "road", from = 6, to = 24, many = 5.0, size = [0.62, 0.45], bare = 0.55},
				{along = "camps", from = 8, to = 26, many = 5.0, size = [0.62, 0.45], bare = 0.55},
				{along = "stones", from = 0, to = 13, many = 9.0, size = [0.8, 0.5], bare = 0.0},
				{along = "patches", from = 0, to = 1, many = 11.0, size = [0.58, 0.42], bare = 0.45},
			],
			clear = {road = 31.0, camps = 97.0, houses = 1.0, solid = 4.0, chests = 22.0, fires = 15.0, puddles = 0.95},
		},
		stones = {
			# Large ones, half sunk, only where nobody walks past them: against the houses and along the sides.
			large = {model = "shared/props/mossy-stone.glb", many = 95, size = [0.12, 0.27], color = "#b9a892"},
			small = {many = 380, size = [0.035, 0.085], colors = ["#5f564b", "#4c453d", "#6e6353"]},
			clear = {road = 0.0, camps = 0.0, houses = 2.0, solid = 6.0, chests = 24.0, fires = 12.0, puddles = 0.7},
		},
	},
}


## The table of the place being fought in, or an empty one: it then looks as it always has.
static func here() -> Dictionary:
	return TABLE.goblin_town if GoblinProps.here() else {}
