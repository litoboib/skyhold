## How the open ground of each place where we fight looks: one table for each. To dress another place, write its table
## here and name it in of(). ground.gdshader paints what `ground` says, scenery.gd plants what `grass`, `stones` and
## `things` say.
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
		# The owner's models, made in metres beside a man of 1.8. sink: so deep in the ground that the disc of dirt under
		# each does not show, in those metres; foot: how much of its width stands on the
		# ground; high: how tall it is made, if not as it comes; tall: opens before the leader, as walls do, and throws a shadow; soft: may stand where feet can
		# go (all others keep wholly to closed ground); rows: along what, from how far off it to how far, and how many.
		things = {
			size = [0.8, 1.2],
			apart = 34.0,  # from middle to middle
			kinds = [
				{model = "burnt-tree", sink = 0.05, foot = 0.6, tall = true, rows = [{along = "sides", from = -24, to = -8, many = 13}]},
				{model = "broken-wall", sink = 0.03, tall = true, rows = [{along = "sides", from = -22, to = 2, many = 12}, {along = "ruins", from = -12, to = 4, many = 4}]},
				{model = "rubble-heap", sink = 0.05, foot = 0.85, rows = [{along = "ruins", from = -16, to = 4, many = 12}, {along = "sides", from = -26, to = -8, many = 8}]},
				{model = "cart-wheel", sink = 0.05, foot = 0.7, rows = [{along = "ruins", from = -16, to = 4, many = 6}, {along = "sides", from = -18, to = -8, many = 3}]},
				{model = "thorn-bush", sink = 0.03, soft = true, rows = [{along = "sides", from = -20, to = 6, many = 16}, {along = "houses", from = 0, to = 6, many = 10}, {along = "walls", from = 0, to = 8, many = 8}]},
			],
			clear = {road = 31.0, camps = 97.0, houses = -99.0, solid = 4.0, chests = 30.0, fires = 24.0, puddles = 1.0},
		},
	},
	# The road to the goblin town (js/roadtable.js), by day in late autumn. Only written down: nothing asks for these two
	# before the road's rules are here, and scenery.gd must then learn what "blocks" are (the closed squares of the
	# road's map: fences, thickets, ruins). A soft edge to the road: `ragged` is nearly as much as `wide`.
	furrow2 = {
		ground = {
			earth = ["#6e5a3c", "#5a4a32", "#86704a"],
			turf = "#7d7440",
			road = "#8a7657",
			cobble = "#8f8068",
			gap = "#5d4d38",
			wide = 40.0,
			ragged = 32.0,
			plaza = 92.0,
			puddle = "#7f8c92",
			puddles = 6,
		},
		grass = {
			colors = ["#b99a45", "#a98a3c", "#8f8440", "#7c7a3a", "#c2a552", "#9a6f35"],
			bend = 0.06,
			rows = [
				{along = "blocks", from = 1, to = 24, many = 11.0, size = [0.95, 0.45], bare = 0.2},
				{along = "sides", from = -26, to = 34, many = 12.0, size = [1.1, 0.5], bare = 0.2},
				{along = "road", from = 6, to = 40, many = 6.0, size = [0.5, 0.75], bare = 0.35},
			],
			clear = {road = 44.0, camps = 97.0, houses = 1.0, solid = 4.0, chests = 22.0, fires = 15.0, puddles = 0.95},
		},
		stones = {
			large = {model = "shared/props/mossy-stone.glb", many = 40, size = [0.12, 0.27], color = "#cfc3ad"},
			small = {many = 260, size = [0.035, 0.085], colors = ["#8d8271", "#776c5c", "#9c8d73"]},
			clear = {road = 0.0, camps = 0.0, houses = 2.0, solid = 6.0, chests = 24.0, fires = 12.0, puddles = 0.7},
		},
		things = {
			size = [0.8, 1.2],
			apart = 34.0,
			kinds = [
				{model = "wayside-shrine", sink = 0.05, tall = true, rows = [{along = "blocks", from = -30, to = -8, many = 1}]},
				{model = "wayside-grave", sink = 0.05, tall = true, rows = [{along = "blocks", from = -26, to = -6, many = 3}]},
				{model = "loose-stones", sink = 0.04, rows = [{along = "blocks", from = -24, to = -4, many = 14}]},
				{model = "bramble", sink = 0.13, soft = true, rows = [{along = "blocks", from = -14, to = 8, many = 18}]},
				# (Its blades are broad: thin among the grass, never alone.)
				{model = "dry-grass", sink = 0.1, soft = true, rows = [{along = "blocks", from = 0, to = 20, many = 14}]},
				{model = "trampled-grass", sink = 0.04, soft = true, rows = [{along = "road", from = 6, to = 26, many = 16}]},
				{model = "leaf-pile", sink = 0.04, soft = true, rows = [{along = "blocks", from = 2, to = 16, many = 8}]},
			],
			clear = {road = 44.0, camps = 97.0, houses = -99.0, solid = -99.0, chests = 30.0, fires = 24.0, puddles = 1.0},
		},
	},
	briarhook = {
		ground = {
			earth = ["#54452f", "#43382a", "#6b5636"],
			turf = "#5f5a34",
			road = "#766449",
			cobble = "#7d7160",
			gap = "#4a3e2e",
			wide = 36.0,
			ragged = 30.0,
			plaza = 92.0,
			puddle = "#6d7a80",
			puddles = 9,
		},
		grass = {
			colors = ["#8a7a3a", "#75702f", "#9a6a2c", "#66662f", "#a5522a"],
			bend = 0.04,
			rows = [
				{along = "blocks", from = 1, to = 22, many = 11.0, size = [0.95, 0.45], bare = 0.25},
				{along = "sides", from = -26, to = 34, many = 12.0, size = [1.1, 0.5], bare = 0.2},
				{along = "road", from = 6, to = 30, many = 5.0, size = [0.45, 0.65], bare = 0.45},
			],
			clear = {road = 40.0, camps = 97.0, houses = 1.0, solid = 4.0, chests = 22.0, fires = 15.0, puddles = 0.95},
		},
		stones = {
			large = {model = "shared/props/mossy-stone.glb", many = 60, size = [0.12, 0.27], color = "#b9b29a"},
			small = {many = 200, size = [0.035, 0.085], colors = ["#746b5c", "#5f574a", "#81755f"]},
			clear = {road = 0.0, camps = 0.0, houses = 2.0, solid = 6.0, chests = 24.0, fires = 12.0, puddles = 0.7},
		},
		things = {
			size = [0.8, 1.2],
			apart = 30.0,
			kinds = [
				# The Wood: the town's two trees in late autumn (high: metres beside a man of 1.8; color and light: laid over
				# their own green), and burnt ones as the goblins' end comes near (north: that share of the way only).
				{model = "tree-square", high = 6.5, color = "#ff8c4a", light = 5.5, sink = 0.05, foot = 0.2, tall = true, rows = [{along = "blocks", from = -60, to = -12, many = 22}]},
				{model = "tree-square", high = 5.5, color = "#ffb040", light = 5.0, sink = 0.05, foot = 0.2, tall = true, rows = [{along = "blocks", from = -60, to = -12, many = 18}]},
				{model = "tree-cypress", high = 7.5, color = "#ffb890", light = 1.6, sink = 0.05, foot = 0.4, tall = true, rows = [{along = "blocks", from = -60, to = -16, many = 60}]},
				{model = "burnt-tree", sink = 0.05, foot = 0.6, tall = true, rows = [{along = "blocks", from = -40, to = -14, many = 7, north = [0, 0.3]}]},
				{model = "wayside-shrine", sink = 0.05, tall = true, rows = [{along = "blocks", from = -30, to = -8, many = 1}]},
				{model = "wayside-grave", sink = 0.05, tall = true, rows = [{along = "blocks", from = -26, to = -6, many = 4}]},
				{model = "loose-stones", sink = 0.04, rows = [{along = "blocks", from = -24, to = -4, many = 10}]},
				{model = "root-mushrooms", sink = 0.05, soft = true, rows = [{along = "blocks", from = -10, to = 6, many = 18}]},
				{model = "fern", sink = 0.1, soft = true, rows = [{along = "blocks", from = -14, to = 10, many = 34}]},
				{model = "bramble", sink = 0.13, soft = true, rows = [{along = "blocks", from = -14, to = 8, many = 26}]},
				{model = "leaf-pile", sink = 0.04, soft = true, rows = [{along = "blocks", from = 0, to = 24, many = 24}]},
				{model = "trampled-grass", sink = 0.04, soft = true, rows = [{along = "road", from = 6, to = 22, many = 10}]},
			],
			clear = {road = 40.0, camps = 97.0, houses = -99.0, solid = -99.0, chests = 30.0, fires = 24.0, puddles = 1.0},
		},
	},
}


## The table of the place being fought in, or an empty one: it then looks as it always has.
static func here() -> Dictionary:
	return TABLE.goblin_town if GoblinProps.here() else {}
