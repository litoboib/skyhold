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
	# The road to the goblin town (js/roadtable.js), in late autumn. Its maps say what ground is closed: `closed` says what
	# stands on each kind of it (closed.gd). once: one each, `at` from its middle (0) to its sides (1); rim: along its sides,
	# in pieces so `long` (in the level's lengths); fill: so many to a square of 100, `high` in metres, not deeper than so
	# many squares from open ground (1 if it does not say); low: what covers a spot still bare. "beyond" is the land round the place.
	# ground.outer: so far beyond its sides the ground is painted; fine: how many dots to each length; plots: the fields.
	furrow2 = {
		light = {
			back = "#b9b49c", sky = ["#eef2f4", 1.95], floor = ["#b09a72", 1.5], sun = ["#ffe2b4", 4.0], from = Vector3(-7, 11, 6),
		},
		ground = {
			earth = ["#857848", "#6e6338", "#a08e58"],
			turf = "#767a3c",
			road = "#a98e68",
			cobble = "#94866c",
			gap = "#6b5a42",
			wide = 60.0,
			ragged = 34.0,
			plaza = 0.0,
			puddle = "#59646a",
			puddles = 6,
			outer = 320.0,
			fine = 0.715,
			spare = true,  # (the picture is large: it is kept in half the memory)
			beyond = "#6f6a3c",
			paving = 0.12,
			under = 0.3,
			leaf = "#a8481a",
			leaf_too = "#c98c34",
			ploughed = "#5a4029",
			straw = "#c9a04e",
		},
		# What the goblins dragged off: along what line, and how much grain ran out at each corner of it (0 to 1).
		drags = [{along = [[1296, 2292], [1200, 2322], [1080, 2340], [985, 2338]], grain = [1.0, 0.7, 0.5, 0.15]}],
		planks = [0, 5],  # over which puddles, by their number (scenery.gd, pools)
		# at: from where, how wide and how deep; lean: how far aside a row runs for each length down.
		plots = [
			{at = [180, 2180, 540, 440], lean = 0.0, apart = 25.0, straw = false},
			{at = [1480, 1180, 240, 240], lean = 0.0, apart = 25.0, straw = false},
			{at = [0, 2570, 700, 430], lean = 0.12, apart = 27.0, straw = false},
			{at = [1000, 2650, 1000, 350], lean = -0.08, apart = 25.0, straw = true},
			{at = [1240, 2230, 480, 360], lean = -0.08, apart = 25.0, straw = true},
			{at = [0, 1500, 560, 620], lean = 0.12, apart = 27.0, straw = false},
			{at = [1330, 900, 670, 420], lean = 0.05, apart = 25.0, straw = true},
		],
		grass = {
			colors = ["#b98f34", "#a08a34", "#878636", "#bd8230", "#ae963a", "#9c6e2a"],
			bend = 0.05,
			dry = 0.8,
			rows = [
				{along = "blocks", from = -34, to = 18, many = 9.0, size = [0.95, 0.5], bare = 0.45},
				{along = "road", from = 6, to = 40, many = 7.0, size = [0.42, 0.6], bare = 0.6},
				{along = "rows", from = 0, to = 0, many = 2.6, size = [0.46, 0.46], bare = 0.12, colors = ["#d0962a", "#c08420", "#dca638"]},
			],
			clear = {road = 66.0, camps = 0.0, houses = -99.0, solid = 4.0, chests = 24.0, fires = 15.0, puddles = 0.95},
		},
		# Grass in patches: large: how far from one to the next; bare: how much lies open between them; many: how often a
		# clump is tried for.
		meadow = {large = 420.0, bare = 0.06, many = 16500, size = [0.45, 0.85]},
		stones = {
			large = {model = "shared/props/mossy-stone.glb", many = 70, size = [0.1, 0.22], color = "#cfc3ad"},
			small = {many = 700, size = [0.03, 0.07], colors = ["#8d8271", "#776c5c", "#9c8d73"]},
			clear = {road = 0.0, camps = 0.0, houses = -99.0, solid = 6.0, chests = 24.0, fires = 12.0, puddles = 0.7},
		},
		closed = {
			# The goblins' lookouts, each beside a band, and what goes with them. They come last, over the finished land: what
			# stood within `clear` of them goes, and all else stays as it was.
			late = [
				{model = "goblin-lookout", at = [1262, 2262], turn = -0.3, long = 60, clear = 30, sink = 0.12, thin = true, casts = true, light = 1.3, glow = 1.2},
				{model = "harvest-cart", at = [1340, 2250], turn = 0.0, long = 115, clear = 58, casts = true, light = 1.15},
				{model = "goblin-lookout", at = [1332, 1345], turn = -0.35, long = 60, clear = 30, sink = 0.12, thin = true, casts = true, light = 1.3, glow = 1.2},
				{model = "goblin-lookout", at = [464, 655], turn = 0.35, long = 60, clear = 95, sink = 0.12, thin = true, casts = true, light = 1.3, glow = 1.2},
			],
			# Fields that nobody walks through, and the farmhouse by its find: what these blocks (by their northwest
			# square, from 0) are to the eye.
			instead = {
				Vector2i(3, 22): "crops", Vector2i(2, 23): "crops", Vector2i(3, 24): "crops", Vector2i(4, 25): "crops",
				Vector2i(15, 12): "crops", Vector2i(2, 18): "stacks", Vector2i(16, 21): "farm",
			},
			# Signposts: the right arrow points to `to`, the left one the other way.
			posts = [
				{model = "signpost-light", at = [1222, 2222], to = [1450, 2050], long = 42, foot = 2.0, thin = true},
				{model = "signpost-light", at = [672, 2640], to = [950, 2350], long = 42, foot = 2.0, thin = true},
				# (where the bank path leaves the road: docs/proposals/FIRST_ZONE_STEP1.md)
				{model = "signpost-light", at = [688, 2314], to = [450, 1950], long = 42, foot = 2.0, thin = true},
			],
			# tile: one to a square, in rows; among: one in the midst of a field.
			crops = {
				tile = {model = "standing-crops-light", long = 100, high = 1.25, colors = ["#ffffff", "#fff0d0", "#f4e4b8"], light = 1.5},
				among = {model = "scarecrow-light", high = 1.75, sink = 0.05, casts = true, light = 1.4},
			},
			stacks = {
				fill = [{model = "haystack-light", high = [1.0, 1.5], many = 0.6, foot = 0.9, sink = 0.03, casts = true, colors = ["#ffffff", "#ffeccc"], light = 1.25}],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.12, 0.2], sink = 0.04}],
				hedge = {gaps = 0.16, piece = [{model = "wild-hedge-light", leafy = true, long = 100, flat = [0.72, 0.86], sink = 0.06, colors = ["#ffffff", "#ffeede", "#f2f4dc"], light = 1.05}], bushes = 0.35, kinds = [{model = "flower-bush-light", leafy = true, high = [0.35, 0.7], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}]},
			},
			farm = {
				once = [
					{model = "ruined-farmhouse-light", shade = "ruined-farmhouse-shade", at = [-0.12, 0.3], long = 176, turn = 0.06, casts = true, light = 1.2},
					{model = "haystack-light", at = [0.72, 0.1], long = 62, turn = 2.0, casts = true, light = 1.25},
				],
				fill = [
					{model = "rubble-heap", high = [0.3, 0.6], many = 0.5, sink = 0.05},
					{model = "barrel", high = [0.6, 0.75], many = 0.3, casts = true},
				],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
				hedge = {gaps = 0.16, piece = [{model = "wild-hedge-light", leafy = true, long = 100, flat = [0.72, 0.86], sink = 0.06, colors = ["#ffffff", "#ffeede", "#f2f4dc"], light = 1.05}], bushes = 0.35, kinds = [{model = "flower-bush-light", leafy = true, high = [0.35, 0.7], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}]},
			},
			fence = {
				rim = {model = "broken-fence-light", long = 100, inset = 16, sides = "long", askew = 0.12, casts = true, colors = ["#ffe8c4"], light = 1.7},
				fill = [
					{model = "flower-bush-light", leafy = true, high = [0.35, 0.6], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.5, clump = [2, 4], colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3},
				],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.12, 0.2], sink = 0.04}],
			},
			ruined = {
				once = [
					{model = "wood-shed", at = [-0.05, -0.25], long = 92, casts = true},
					{model = "wayside-grave", at = [0.62, 0.5], long = 40, inset = 20, sink = 0.05},
				],
				rim = {model = "broken-wall-light", long = 100, inset = 24, askew = 0.16, casts = true, sink = 0.03},
				fill = [
					{model = "rubble-heap", high = [0.4, 0.75], many = 0.7, sink = 0.05},
					{model = "cart-wheel", high = [0.6, 0.7], many = 0.25, sink = 0.05},
					{model = "barrel", high = [0.6, 0.75], many = 0.35, casts = true},
					{model = "thorn-bush", high = [0.5, 0.75], many = 0.5, sink = 0.03, foot = 0.65},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			cart = {
				once = [
					{model = "goods-cart", at = [-0.12, 0.0], long = 92, turn = 1.25, casts = true},
					{model = "sack", at = [0.55, 0.35], long = 34},
					{model = "baskets", at = [0.6, -0.3], long = 44},
				],
				fill = [{model = "cart-wheel", high = [0.6, 0.7], many = 0.5, sink = 0.05}],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			crates = {
				once = [
					{model = "goblin-loot", at = [-0.24, -0.2], long = 54, casts = true},
					{model = "baskets", at = [0.45, 0.35], long = 44},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			bushes = {
				fill = [
					{model = "thorn-bush", high = [0.6, 0.85], many = 0.4, sink = 0.03, foot = 0.65},
					{model = "flower-bush-light", leafy = true, high = [0.5, 0.95], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.08, clump = [2, 4], colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3},
				],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.12, 0.2], sink = 0.04}],
				hedge = {gaps = 0.12, piece = [{model = "wild-hedge-light", leafy = true, long = 100, flat = [0.72, 0.86], sink = 0.06, colors = ["#ffffff", "#ffeede", "#f2f4dc"], light = 1.05}], bushes = 0.35, kinds = [{model = "flower-bush-light", leafy = true, high = [0.35, 0.7], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}]},
			},
			rocks = {
				fill = [
					{model = "tall-rock-light", high = [1.3, 2.2], many = 0.45, foot = 0.9, casts = true, colors = ["#d8cdb8"]},
					{model = "mossy-stone", high = [0.7, 1.1], many = 1.6, sink = 0.3, foot = 0.85, colors = ["#cfc3ad"], light = 1.3},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			trees = {
				fill = [
					{model = "tree-square-light", skirt = 2, leafy = true, high = [1.5, 4.6], many = 0.6, deep = 2, sink = 0.04, foot = 0.8, casts = true, colors = ["#ffffff", "#ffd0b0", "#fff0b8", "#f0b89c"], light = 1.6},
					{model = "flower-bush-light", leafy = true, high = [0.5, 0.95], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.08, clump = [2, 4], colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3},
				],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.12, 0.2], sink = 0.04}],
				hedge = {gaps = 0.16, piece = [{model = "wild-hedge-light", leafy = true, long = 100, flat = [0.72, 0.86], sink = 0.06, colors = ["#ffffff", "#ffeede", "#f2f4dc"], light = 1.05}], bushes = 0.35, kinds = [{model = "flower-bush-light", leafy = true, high = [0.35, 0.7], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}]},
			},
			beyond = {
				fill = [
					{model = "tree-square-light", skirt = 2, leafy = true, high = [1.5, 4.6], many = 0.26, deep = 3, sink = 0.04, foot = 0.8, casts = true, colors = ["#ffffff", "#ffd0b0", "#fff0b8", "#f0b89c"], light = 1.6},
					{model = "flower-bush-light", leafy = true, high = [0.5, 0.95], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.08, clump = [2, 4], colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3},
				],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.12, 0.2], sink = 0.04}],
				hedge = {gaps = 0.1, piece = [{model = "wild-hedge-light", leafy = true, long = 100, flat = [0.72, 0.86], sink = 0.06, colors = ["#ffffff", "#ffeede", "#f2f4dc"], light = 1.05}], bushes = 0.35, kinds = [{model = "flower-bush-light", leafy = true, high = [0.35, 0.7], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}]},
			},
		},
		things = {
			size = [0.8, 1.2],
			apart = 34.0,
			kinds = [
				{model = "trampled-grass", sink = 0.04, soft = true, high = 0.05, rows = [{along = "road", from = 6, to = 40, many = 16}, {along = "open", from = 0, to = 0, many = 60}]},
			],
			clear = {road = 56.0, camps = 0.0, houses = -99.0, solid = -99.0, chests = 34.0, fires = 24.0, puddles = 1.0},
		},
	},
	# Greywatch Rise (a trial area: js/roadtable.js, `greywatch`; designed by ChatGPT, 1 January 2027): a dry ridge of pale
	# stone round a broken watchtower, by day. The Fields' light and kinds of closed ground, the ridge's own colours.
	# (All of it proposed: the owner has not seen it yet.)
	greywatch = {
		light = {
			back = "#c2b48e", sky = ["#f0ece4", 1.9], floor = ["#a89474", 1.5], sun = ["#ffd8a8", 3.9], from = Vector3(-8, 9.5, 5),
		},
		ground = {
			earth = ["#7c6a4e", "#564734", "#9a8660"],
			turf = "#8e7a40",
			road = "#968468",
			cobble = "#b8a68a",
			gap = "#54483a",
			wide = 84.0,
			ragged = 24.0,
			slab = 2.1,  # how many times as large the road's stones are: flags, not cobbles
			plaza = 0.0,
			puddle = "#656761",
			puddles = 0,
			outer = 320.0,
			fine = 0.715,
			spare = true,
			beyond = "#8a7a44",
			paving = 1.0,
			under = 0.18,
			leaf = "#a8601e",
			leaf_too = "#c99a3c",
			ploughed = "#5a4029",
			straw = "#c9a04e",
			ruts = true,  # the second way is wheel ruts, not a road: painted as the footpath is (ground_paint.gd)
		},
		# What spilled from the tipped cart, towards the find beside it.
		drags = [{along = [[1090, 1290], [1160, 1240], [1250, 1160]], grain = [0.9, 0.6, 0.2]}],
		grass = {
			colors = ["#d2a84a", "#c49a3e", "#b88c34", "#dcb65a", "#aa8c3c", "#c8a048"],
			bend = 0.05,
			dry = 1.0,
			rows = [
				{along = "blocks", from = -34, to = 18, many = 9.0, size = [0.95, 0.5], bare = 0.45},
				{along = "road", from = 6, to = 40, many = 7.0, size = [0.42, 0.6], bare = 0.6},
			],
			clear = {road = 90.0, camps = 0.0, houses = -99.0, solid = 4.0, chests = 24.0, fires = 15.0, puddles = 0.95},
		},
		meadow = {large = 460.0, bare = 0.2, many = 11000, size = [0.5, 0.95]},
		stones = {
			large = {model = "shared/props/mossy-stone.glb", many = 110, size = [0.1, 0.24], color = "#ddd0b8"},
			small = {many = 900, size = [0.03, 0.075], colors = ["#9a8d76", "#85796a", "#ab9b7e"]},
			clear = {road = 0.0, camps = 0.0, houses = -99.0, solid = 6.0, chests = 24.0, fires = 12.0, puddles = 0.7},
		},
		closed = {
			# The broken watchtower (the goblins' lookout stands for it), by the band with the horn; the tipped cart by its find.
			late = [
				{model = "goblin-lookout", at = [244, 1205], turn = 0.35, long = 76, clear = 110, sink = 0.12, thin = true, casts = true, light = 1.3, glow = 1.2},
				# (a low wall at the tower's foot, as a watch would have)
				{model = "broken-wall-light", at = [150, 1262], turn = 0.25, long = 100, clear = 40, sink = 0.03},
				{model = "harvest-cart", at = [1050, 1200], turn = 1.5708, long = 115, clear = 58, casts = true, light = 1.15},
			],
			# (the squares of the tower and of the cart have nothing else that stands tall)
			instead = {Vector2i(2, 11): "bare", Vector2i(10, 11): "bare"},
			# Where the cart ruts leave the road.
			posts = [
				{model = "signpost-light", at = [1010, 1985], to = [1250, 2150], long = 42, foot = 2.0, thin = true},
			],
			bare = {
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
			fence = {
				rim = {model = "broken-fence-light", long = 100, inset = 16, sides = "long", askew = 0.12, casts = true, colors = ["#ffe8c4"], light = 1.7},
				fill = [
					{model = "dry-grass", high = [0.5, 0.85], many = 0.8, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#ffe2a0", "#f4d088"], light = 1.3},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.3, sink = 0.3, foot = 0.85, colors = ["#f4e8d0"], light = 1.7},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
			ruined = {
				rim = {model = "broken-wall-light", long = 100, inset = 24, askew = 0.16, casts = true, sink = 0.03},
				fill = [
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.7, sink = 0.3, foot = 0.85, colors = ["#f4e8d0"], light = 1.7},
					{model = "dry-grass", high = [0.5, 0.85], many = 0.6, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#ffe2a0", "#f4d088"], light = 1.3},
					{model = "thorn-bush", high = [0.55, 0.9], many = 0.25, sink = 0.03, foot = 0.65, colors = ["#c8cc98"]},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
			crates = {
				once = [
					{model = "goblin-loot", at = [-0.24, -0.2], long = 54, casts = true},
					{model = "baskets", at = [0.45, 0.35], long = 44},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			bushes = {
				fill = [
					{model = "thorn-bush", high = [0.55, 0.9], many = 0.5, sink = 0.03, foot = 0.65, colors = ["#c8cc98"]},
					{model = "dry-grass", high = [0.5, 0.85], many = 0.6, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#ffe2a0", "#f4d088"], light = 1.3},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.4, sink = 0.3, foot = 0.85, colors = ["#f4e8d0"], light = 1.7},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
			rocks = {
				fill = [
					{model = "tall-rock-light", high = [1.3, 2.8], many = 1.0, foot = 0.9, casts = true, colors = ["#fff8e8", "#f6ecd8"], light = 1.75},
					{model = "mossy-stone", high = [0.6, 1.1], many = 1.2, sink = 0.3, foot = 0.85, colors = ["#f4e8d0"], light = 1.7},
					{model = "dry-grass", high = [0.5, 0.85], many = 0.35, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#ffe2a0", "#f4d088"], light = 1.3},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
			trees = {
				fill = [
					{model = "tree-cypress-light", high = [3.0, 5.6], many = 0.3, clump = [2, 3], deep = 2, sink = 0.04, foot = 0.6, casts = true, colors = ["#e0e8c0", "#d0dcb0"], light = 1.5},
					{model = "tall-rock-light", high = [1.2, 2.5], many = 0.2, foot = 0.9, casts = true, colors = ["#fff8e8", "#f6ecd8"], light = 1.75},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.5, sink = 0.3, foot = 0.85, colors = ["#f4e8d0"], light = 1.7},
					{model = "dry-grass", high = [0.5, 0.85], many = 0.7, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#ffe2a0", "#f4d088"], light = 1.3},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
			thicket = {
				fill = [
					{model = "thorn-bush", high = [0.55, 0.9], many = 0.7, sink = 0.03, foot = 0.65, colors = ["#c8cc98"]},
					{model = "dry-grass", high = [0.5, 0.85], many = 0.7, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#ffe2a0", "#f4d088"], light = 1.3},
					{model = "tall-rock-light", high = [1.2, 2.5], many = 0.12, foot = 0.9, casts = true, colors = ["#fff8e8", "#f6ecd8"], light = 1.75},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
			campfire = {
				once = [{model = "goblin-campfire", at = [0.0, 0.0], long = 46}],
				low = [{model = "loose-stones", high = [0.2, 0.3], sink = 0.04}],
			},
			beyond = {
				fill = [
					{model = "tree-cypress-light", high = [3.0, 5.6], many = 0.12, clump = [2, 3], deep = 3, sink = 0.04, foot = 0.6, casts = true, colors = ["#e0e8c0", "#d0dcb0"], light = 1.5},
					{model = "tall-rock-light", high = [1.2, 2.5], many = 0.3, foot = 0.9, casts = true, colors = ["#fff8e8", "#f6ecd8"], light = 1.75},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.6, sink = 0.3, foot = 0.85, colors = ["#f4e8d0"], light = 1.7},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#ffe2a0"], light = 1.3}],
			},
		},
		things = {
			size = [0.8, 1.2],
			apart = 34.0,
			kinds = [
				{model = "trampled-grass", sink = 0.04, soft = true, high = 0.05, rows = [{along = "road", from = 6, to = 40, many = 16}, {along = "open", from = 0, to = 0, many = 60}]},
			],
			clear = {road = 56.0, camps = 0.0, houses = -99.0, solid = -99.0, chests = 34.0, fires = 24.0, puddles = 1.0},
		},
	},
	# Emberwick Heath (a trial area: js/roadtable.js, `emberwick`; designed by ChatGPT, docs/proposals/EMBERWICK_HEATH.md): a
	# burnt heath by day. Nothing new is made for it: ash and char by the ground's colours, the Wood's burnt trees, the town's
	# flower bush in purple for heather, the rag line of the Wood across the Fuse Road, kegs by the crates.
	# (All of it proposed: the owner has not seen it yet.)
	emberwick = {
		light = {
			back = "#5e544c", sky = ["#e6dcd2", 1.8], floor = ["#6e6058", 1.4], sun = ["#ffc890", 3.5], from = Vector3(-8, 9.5, 5),
		},
		ground = {
			earth = ["#3c342e", "#26211d", "#5a4c40"],
			turf = "#4a3e3a",
			road = "#74685e",
			cobble = "#8a7d72",
			gap = "#2c2622",
			wide = 84.0,
			ragged = 24.0,
			plaza = 0.0,
			puddle = "#4a4c4c",
			puddles = 0,
			outer = 320.0,
			fine = 0.715,
			spare = true,
			beyond = "#3a302e",
			paving = 0.1,
			under = 0.3,
			leaf = "#7a5290",
			leaf_too = "#3a2c26",
			ploughed = "#2a2420",
			straw = "#6e5e4c",
			ruts = true,  # the Rutted Hollow is wheel ruts, not a road
		},
		# What spilled from the tipped cart, towards the find beside it.
		drags = [{along = [[215, 1790], [285, 1825], [340, 1850]], grain = [0.9, 0.6, 0.2]}],
		grass = {
			colors = ["#6e5e4e", "#54483c", "#8a6a9c", "#7a5a8c", "#463c36", "#9c7cae"],
			bend = 0.05,
			dry = 1.0,
			rows = [
				{along = "blocks", from = -34, to = 18, many = 8.0, size = [0.95, 0.5], bare = 0.5},
				{along = "road", from = 6, to = 40, many = 5.0, size = [0.42, 0.6], bare = 0.65},
			],
			clear = {road = 90.0, camps = 0.0, houses = -99.0, solid = 4.0, chests = 24.0, fires = 15.0, puddles = 0.95},
		},
		meadow = {large = 460.0, bare = 0.3, many = 9000, size = [0.5, 0.9]},
		stones = {
			large = {model = "shared/props/mossy-stone.glb", many = 110, size = [0.1, 0.24], color = "#8e857c"},
			small = {many = 900, size = [0.03, 0.075], colors = ["#4e4843", "#3e3935", "#5c544c"]},
			clear = {road = 0.0, camps = 0.0, houses = -99.0, solid = 6.0, chests = 24.0, fires = 12.0, puddles = 0.7},
		},
		closed = {
			late = [
				# The rag line across the Fuse Road (the cold fuse): its stakes on the closed squares at both ends (J19, N19).
				{model = "warning-line", at = [950, 1850], turn = 0.0, long = 92, clear = 40, sink = 0.06, thin = true, casts = true, light = 1.3},
				{model = "warning-line", at = [1350, 1850], turn = 0.0, long = 92, clear = 40, sink = 0.06, thin = true, casts = true, light = 1.3},
				# The tipped cart by the Hauler's band, and the lookout's perch above the ridge.
				{model = "harvest-cart", at = [150, 1800], turn = 1.5708, long = 115, clear = 58, casts = true, light = 1.15},
				{model = "goblin-lookout", at = [1850, 1760], turn = -0.35, long = 70, clear = 60, sink = 0.12, thin = true, casts = true, light = 1.3, glow = 1.2},
			],
			# (the cart's squares have nothing else that stands tall)
			instead = {Vector2i(1, 17): "bare"},
			# Where the three ways part (on the heather's corner west of the fork).
			posts = [
				{model = "signpost-light", at = [676, 2424], to = [1150, 2050], long = 42, foot = 2.0, thin = true},
			],
			bare = {
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			# (The barricade of the barred cut is a fence until one is made: R7 to T7.)
			fence = {
				rim = {model = "broken-fence-light", long = 100, inset = 16, sides = "long", askew = 0.12, casts = true, colors = ["#a08c78"], light = 1.2},
				fill = [
					{model = "dry-grass", high = [0.45, 0.8], many = 0.7, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#a89078", "#8c7866"], light = 1.1},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.3, sink = 0.3, foot = 0.85, colors = ["#9a9088"], light = 1.2},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			ruined = {
				rim = {model = "broken-wall-light", long = 100, inset = 24, askew = 0.16, casts = true, sink = 0.03, colors = ["#b0a498"]},
				fill = [
					{model = "rubble-heap", high = [0.4, 0.75], many = 0.6, sink = 0.05},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.6, sink = 0.3, foot = 0.85, colors = ["#9a9088"], light = 1.2},
					{model = "burnt-tree-light", high = [2.0, 3.4], many = 0.15, deep = 2, sink = 0.05, foot = 0.55, casts = true},
					{model = "thorn-bush", high = [0.55, 0.9], many = 0.25, sink = 0.03, foot = 0.65, colors = ["#8a7a68"]},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			# (Powder goblins keep their kegs here.)
			crates = {
				once = [
					{model = "goblin-loot", at = [-0.24, -0.2], long = 54, casts = true},
					{model = "barrel", at = [0.4, 0.3], long = 40, casts = true},
				],
				fill = [{model = "barrel", high = [0.6, 0.75], many = 0.5, casts = true}],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			bushes = {
				fill = [
					{model = "flower-bush-light", leafy = true, high = [0.4, 0.8], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.6, clump = [2, 4], colors = ["#c08ae0", "#a06cc8", "#d4a8ee"], light = 1.25},
					{model = "thorn-bush", high = [0.55, 0.9], many = 0.4, sink = 0.03, foot = 0.65, colors = ["#8a7a68"]},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.3, sink = 0.3, foot = 0.85, colors = ["#9a9088"], light = 1.2},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			rocks = {
				fill = [
					{model = "tall-rock-light", high = [1.2, 2.6], many = 0.9, foot = 0.9, casts = true, colors = ["#a89e94", "#8e857c"], light = 1.25},
					{model = "mossy-stone", high = [0.6, 1.1], many = 1.2, sink = 0.3, foot = 0.85, colors = ["#9a9088"], light = 1.2},
					{model = "dry-grass", high = [0.45, 0.8], many = 0.3, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#a89078", "#8c7866"], light = 1.1},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			trees = {
				fill = [
					{model = "burnt-tree-light", high = [2.0, 3.4], many = 0.6, deep = 2, sink = 0.05, foot = 0.55, casts = true},
					{model = "tree-stump-light", high = [0.42, 0.62], many = 0.3, sink = 0.04, colors = ["#6a5a4c", "#54463a"]},
					{model = "fallen-log-light", high = [0.45, 0.62], many = 0.16, foot = 0.8, sink = 0.05, colors = ["#6a5a4c"]},
					{model = "flower-bush-light", leafy = true, high = [0.4, 0.8], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.2, clump = [2, 4], colors = ["#c08ae0", "#a06cc8", "#d4a8ee"], light = 1.25},
					{model = "dry-grass", high = [0.45, 0.8], many = 0.5, clump = [2, 3], sink = 0.03, foot = 0.6, colors = ["#a89078", "#8c7866"], light = 1.1},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			thicket = {
				fill = [
					{model = "thorn-bush", high = [0.6, 1.0], many = 0.9, sink = 0.03, foot = 0.65, colors = ["#8a7a68", "#746452"]},
					{model = "burnt-tree-light", high = [2.0, 3.4], many = 0.12, deep = 2, sink = 0.05, foot = 0.55, casts = true},
					{model = "flower-bush-light", leafy = true, high = [0.4, 0.8], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.25, clump = [2, 4], colors = ["#c08ae0", "#a06cc8", "#d4a8ee"], light = 1.25},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
			beyond = {
				fill = [
					{model = "burnt-tree-light", high = [2.0, 3.4], many = 0.22, deep = 3, sink = 0.05, foot = 0.55, casts = true},
					{model = "tall-rock-light", high = [1.2, 2.6], many = 0.3, foot = 0.9, casts = true, colors = ["#a89e94", "#8e857c"], light = 1.25},
					{model = "mossy-stone", high = [0.6, 1.1], many = 0.6, sink = 0.3, foot = 0.85, colors = ["#9a9088"], light = 1.2},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04, colors = ["#9a9088"]}, {model = "dry-grass", high = [0.35, 0.5], sink = 0.03, foot = 0.6, colors = ["#a89078"], light = 1.1}],
			},
		},
		things = {
			size = [0.8, 1.2],
			apart = 34.0,
			kinds = [
				{model = "trampled-grass", sink = 0.04, soft = true, high = 0.05, rows = [{along = "road", from = 6, to = 40, many = 16}, {along = "open", from = 0, to = 0, many = 60}]},
			],
			clear = {road = 56.0, camps = 0.0, houses = -99.0, solid = -99.0, chests = 34.0, fires = 24.0, puddles = 1.0},
		},
	},
	briarhook = {
		light = {
			back = "#0d1410", sky = ["#c3d3c4", 2.1], floor = ["#6a5a40", 1.6], rim = ["#ffd8a0", 1.5], spot = ["#ffe0b4", 14.0],
		},
		ground = {
			earth = ["#54452f", "#43382a", "#6b5636"],
			turf = "#56562f",
			road = "#7d6849",
			cobble = "#7d7160",
			gap = "#4a3e2e",
			wide = 58.0,
			ragged = 38.0,
			plaza = 0.0,
			puddle = "#3f494c",
			puddles = 9,
			outer = 320.0,
			fine = 0.73,
			spare = true,
			beyond = "#2b2a1a",
			paving = 0.08,
			under = 0.45,
			leaf = "#a03c16",
			leaf_too = "#bf7a28",
		},
		grass = {
			colors = ["#a88a3e", "#8f8434", "#b87a30", "#7c7834", "#b8642e"],
			bend = 0.03,
			dry = 0.6,
			rows = [
				{along = "blocks", from = -30, to = 20, many = 7.0, size = [0.95, 0.45], bare = 0.45},
				{along = "road", from = 8, to = 40, many = 3.0, size = [0.42, 0.6], bare = 0.65},
			],
			clear = {road = 64.0, camps = 0.0, houses = -99.0, solid = 4.0, chests = 24.0, fires = 15.0, puddles = 0.95},
		},
		meadow = {large = 380.0, bare = 0.16, many = 13500, size = [0.45, 0.8]},
		stones = {
			large = {model = "shared/props/mossy-stone.glb", many = 110, size = [0.1, 0.24], color = "#b9b29a"},
			small = {many = 320, size = [0.03, 0.07], colors = ["#746b5c", "#5f574a", "#81755f"]},
			clear = {road = 0.0, camps = 0.0, houses = -99.0, solid = 6.0, chests = 24.0, fires = 12.0, puddles = 0.7},
		},
		planks = [3, 7],
		closed = {
			late = [
				{model = "goblin-lookout", at = [834, 1385], turn = -0.35, long = 60, clear = 30, sink = 0.12, thin = true, casts = true, light = 1.3, glow = 4.0},
				# (at the fork, on the side of the den)
				{model = "warning-line", at = [1150, 1674], turn = 0.0, long = 92, clear = 40, sink = 0.06, thin = true, casts = true, light = 1.3},
				# Step 1 of the first zone (docs/proposals/FIRST_ZONE_STEP1.md). The warning line before the guards: stakes at
				# both sides of the road, on closed ground, standing along it.
				{model = "warning-line", at = [764, 2550], turn = 1.5708, long = 92, clear = 40, sink = 0.06, thin = true, casts = true, light = 1.3},
				{model = "warning-line", at = [1142, 2550], turn = 1.5708, long = 92, clear = 40, sink = 0.06, thin = true, casts = true, light = 1.3},
				# The mouth of the Briar Walk, until the arch of thorn roots is made: thorns at both its sides.
				{model = "thorn-bush", at = [722, 2556], turn = 0.4, long = 80, clear = 40, sink = 0.03},
				{model = "thorn-bush", at = [735, 2866], turn = 2.6, long = 105, clear = 46, sink = 0.03},
				{model = "bramble", at = [668, 2856], turn = 0.9, long = 90, clear = 40, sink = 0.03},
				# Mother Bramble's tree, until the great hollow oak is made: the Wood's own tree, far larger than the rest.
				{model = "tree-square-light", leafy = true, at = [118, 1952], turn = 0.7, long = 200, clear = 100, sink = 0.04, foot = 0.5, casts = true, colors = ["#fff0b8"], light = 1.6},
			],
			posts = [
				{model = "signpost-light", at = [1075, 1682], to = [1450, 1700], long = 42, foot = 3.0, thin = true},
				{model = "signpost-light", at = [778, 2830], to = [950, 2350], long = 42, foot = 3.0, thin = true},
			],
			# (the town's two trees, their leaves turned by assets/bake/light.mjs; burnt ones as the goblins'
			# end comes near: north, that share of the way only)
			thicket = {
				fill = [
					{model = "burnt-tree-light", high = [2.0, 3.0], many = 0.35, deep = 2, north = 0.3, sink = 0.05, foot = 0.55, casts = true},
					{model = "tree-square-light", skirt = 2, leafy = true, high = [1.5, 5.0], many = 0.25, deep = 4, sink = 0.04, foot = 0.8, casts = true, colors = ["#ffffff", "#ffd0b0", "#fff0b8", "#f0b89c"], light = 1.6},
					{model = "tree-cypress-light", high = [3.0, 6.0], many = 0.15, clump = [2, 3], deep = 4, sink = 0.04, foot = 0.6, casts = true, colors = ["#ffffff", "#ffe8c8"], light = 1.7},
					{model = "flower-bush-light", leafy = true, high = [0.5, 0.95], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.07, clump = [2, 4], colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3},
					{model = "fallen-log-light", high = [0.45, 0.62], many = 0.14, foot = 0.8, sink = 0.05, light = 1.3},
					{model = "tree-stump-light", high = [0.42, 0.62], many = 0.18, sink = 0.04, colors = ["#d2b896", "#c0a888"]},
					{model = "fern", high = [0.3, 0.48], many = 0.35, clump = [2, 3], sink = 0.08, foot = 0.6},
				],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.12, 0.2], sink = 0.04}],
				hedge = {gaps = 0.22, piece = [{model = "wild-hedge-light", leafy = true, long = 100, flat = [0.72, 0.86], sink = 0.06, colors = ["#ffffff", "#ffeede", "#f2f4dc"], light = 1.3}], bushes = 0.35, kinds = [{model = "flower-bush-light", leafy = true, high = [0.35, 0.7], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}]},
			},
			cart = {
				once = [
					{model = "goods-cart", at = [0.1, 0.0], long = 92, turn = 1.9, casts = true},
					{model = "sack", at = [-0.6, 0.3], long = 34},
				],
				fill = [{model = "cart-wheel", high = [0.6, 0.7], many = 0.5, sink = 0.05}],
				low = [{model = "fern", high = [0.3, 0.45], sink = 0.08, foot = 0.5}],
			},
			rocks = {
				fill = [
					{model = "tall-rock-light", high = [1.2, 2.4], many = 0.4, deep = 2, foot = 0.9, casts = true, colors = ["#a8a48e"]},
					{model = "mossy-stone", high = [0.7, 1.2], many = 1.1, deep = 2, sink = 0.3, foot = 0.85, colors = ["#b9b29a"], light = 1.2},
					{model = "tree-cypress-light", high = [2.6, 5.0], many = 0.3, deep = 2, sink = 0.04, foot = 0.6, casts = true, colors = ["#ffffff", "#ffe8c8"], light = 1.7},
					{model = "fern", high = [0.3, 0.45], many = 0.8, sink = 0.08, foot = 0.6},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			ruined = {
				once = [{model = "wood-shed", at = [-0.1, -0.3], long = 92, casts = true}],
				rim = {model = "broken-wall-light", long = 100, inset = 24, askew = 0.2, casts = true, sink = 0.03},
				fill = [
					{model = "rubble-heap", high = [0.4, 0.75], many = 0.6, sink = 0.05},
					{model = "fern", high = [0.3, 0.45], many = 0.8, sink = 0.08, foot = 0.6},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			tent = {
				once = [
					{model = "goblin-tent-light", at = [-0.5, 0.0], long = 92, turn = 0.2, casts = true},
					{model = "goblin-tent-light", at = [0.5, 0.05], long = 84, turn = -0.3, casts = true},
				],
				low = [{model = "loose-stones", high = [0.24, 0.36], sink = 0.04}],
			},
			campfire = {
				once = [{model = "goblin-campfire", at = [0.0, 0.0], long = 46, casts = true}],
				low = [{model = "loose-stones", high = [0.2, 0.3], sink = 0.04}],
			},
			crates = {
				once = [
					{model = "goblin-loot", at = [-0.24, -0.2], long = 54, casts = true},
					{model = "sack", at = [0.5, 0.4], long = 30},
				],
				low = [{model = "fern", high = [0.3, 0.45], sink = 0.08, foot = 0.5}],
			},
			beyond = {
				fill = [
					{model = "burnt-tree-light", high = [2.0, 3.0], many = 0.35, deep = 3, north = 0.0, sink = 0.05, foot = 0.55, casts = true},
					{model = "tree-square-light", skirt = 2, leafy = true, high = [1.5, 5.0], many = 0.25, deep = 4, sink = 0.04, foot = 0.8, casts = true, colors = ["#ffffff", "#ffd0b0", "#fff0b8", "#f0b89c"], light = 1.6},
					{model = "tree-cypress-light", high = [3.0, 6.0], many = 0.15, clump = [2, 3], deep = 4, sink = 0.04, foot = 0.6, casts = true, colors = ["#ffffff", "#ffe8c8"], light = 1.7},
					{model = "flower-bush-light", leafy = true, high = [0.5, 0.95], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, many = 0.07, clump = [2, 4], colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3},
				],
				low = [{model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "flower-bush-light", leafy = true, high = [0.26, 0.42], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}, {model = "loose-stones", high = [0.12, 0.2], sink = 0.04}],
				hedge = {gaps = 0.3, piece = [{model = "wild-hedge-light", leafy = true, long = 100, flat = [0.72, 0.86], sink = 0.06, colors = ["#ffffff", "#ffeede", "#f2f4dc"], light = 1.3}], bushes = 0.35, kinds = [{model = "flower-bush-light", leafy = true, high = [0.35, 0.7], flat = [0.45, 0.8], sink = 0.16, foot = 0.8, colors = ["#ffffff", "#e8f0b0", "#ffd0b0"], light = 1.3}]},
			},
		},
		things = {
			size = [0.8, 1.2],
			apart = 30.0,
			kinds = [
				{model = "wayside-shrine", sink = 0.05, tall = true, rows = [{along = "blocks", from = -46, to = -28, many = 2}]},
				{model = "wayside-grave", sink = 0.05, rows = [{along = "blocks", from = -40, to = -24, many = 4}]},
				{model = "trampled-grass", sink = 0.04, soft = true, rows = [{along = "road", from = 6, to = 36, many = 14}]},
			],
			clear = {road = 56.0, camps = 0.0, houses = -99.0, solid = -99.0, chests = 34.0, fires = 24.0, puddles = 1.0},
		},
	},
}
const F := preload("res://rules/battle/fight.gd")


## The table of the place being fought in, or an empty one: it then looks as it always has. (On the road the rules say
## which area it is.)
static func here() -> Dictionary:
	if F.R and F.R.road and is_same(F.R.map, Fray.R.get("map")):
		return TABLE.get(F.R.road.get("layout", ""), {})
	return TABLE.goblin_town if GoblinProps.here() else {}
