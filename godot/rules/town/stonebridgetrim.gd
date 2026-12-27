extends RefCounted
## Small things the game adds to Stonebridge on top of its layout (js/stonebridgetrim.js): the grass banks along the
## terrace's two sides, the hanging signs, the washing lines and the kitchen gardens. Where they are, and what of
## them blocks walking (stonebridgeblock.gd). Points are [x, z].

const SB = preload("stonebridge.gd")

## The grass banks, on the low side of the terrace's side walls: deg is the wall's bearing, side the way the low
## ground lies, and each stretch lists [how far out from the square, how wide the bank is there] in turn.
const BANKS := [
	{
		"deg": SB.TERRACE.from,
		"side": -1.0,
		"runs": [
			[21.4, 0.1, 23.0, 1.5, 27.0, 1.7, 28.6, 0.35, 32.4, 0.35, 34.0, 1.8, 37.0, 2.1, 39.6, 1.9],
			[44.4, 1.9, 47.0, 2.1, 51.0, 1.5, 54.0, 2.0, 57.6, 1.7],
		],
	},
	{
		"deg": SB.TERRACE.to,
		"side": 1.0,
		"runs": [
			[21.4, 0.1, 23.0, 1.3, 26.0, 1.7, 28.0, 1.5, 29.3, 0.35, 32.4, 0.35, 33.6, 1.7, 35.0, 1.5],
			[44.4, 1.9, 45.2, 1.5, 48.0, 1.4, 50.0, 2.0, 54.0, 1.7, 57.6, 1.9],
		],
	},
]
const STEEP := 0.6  # a bank wider than this is too steep to walk on
## The hanging signs: [x, z, what is painted on it].
const SIGNPOSTS := [
	[-22.5, -15.0, "sign-tavern"],
	[-36.09, 1.67, "sign-smith"],
	[18.0, 3.5, "sign-apothecary"],
	[2.31, -20.63, "sign-bakery"],
	[25.24, 33.56, "coin"],
	[16.85, 53.32, "bed"],
	[-49.22, 1.2, "moon"],
	[-33.04, 10.49, "star"],
]
## The washing lines, from one house's wall to the other's: [x, z, x, z]. High enough to walk under.
const WASHING := [
	[-28.61, 21.85, -24.82, 18.56],
	[-40.36, 18.61, -36.2, 18.48],
	[-34.71, -9.84, -31.37, -6.95],
	[-9.13, 30.33, -12.75, 33.81],
	[9.84, 31.09, 12.42, 33.84],
	[7.67, 39.42, 5.86, 43.83],
	[35.8, 25.73, 31.22, 25.18],
	[23.86, 15.29, 20.53, 15.23],
	[30.45, -11.8, 32.79, -14.41],
]
## The kitchen gardens: [x, z, turn, width, depth].
const GARDENS := [
	[-36.0, -39.0, 0.785, 5.0, 3.0],
	[-24.0, -25.0, 0.785, 5.0, 3.0],
	[-20.75, 30.25, 0.785, 5.0, 3.0],
	[24.5, 41.0, 1.833, 5.0, 3.0],
	[28.0, 13.5, 2.618, 5.0, 3.0],
	[-33.0, 35.5, 0.262, 4.0, 2.6],
	[14.5, -31.0, 0.0, 4.0, 2.6],
	[21.0, -15.0, 1.571, 4.0, 2.6],
	[21.5, 8.0, 2.356, 4.0, 2.6],
	[28.0, -17.0, 0.524, 4.0, 2.6],
	[34.0, 5.5, 1.571, 4.0, 2.6],
	[42.5, 30.0, 2.094, 4.0, 2.6],
	[45.5, -19.0, 1.571, 4.0, 2.6],
	[-30.5, 44.0, 2.618, 3.2, 2.2],
	[14.5, 27.5, 2.094, 3.2, 2.2],
	[27.0, -37.5, 1.309, 3.2, 2.2],
	[45.5, -26.0, 0.524, 3.2, 2.2],
]
const LIT := {"dawn": 0.8, "day": 0.7, "dusk": 0.9, "night": 0.5}  # the share of homes with a fire lit


## How wide a stretch of bank is at r from the square's middle (0: none there).
static func bank_wide(run: Array, r: float) -> float:
	for i in range(0, run.size() - 3, 2):
		if r >= run[i] and r <= run[i + 2]:
			return run[i + 1] + (run[i + 3] - run[i + 1]) * (r - run[i]) / (run[i + 2] - run[i])
	return 0.0


## A point r out along a bank's wall and `off` down the bank from it.
static func bank_at(b: Dictionary, r: float, off: float) -> Array:
	var p := SB.at(b.deg, r)
	var n := SB.at(b.deg + 90 * b.side, 1)
	return [p[0] + n[0] * off, p[1] + n[1] * off]


## How high a bank lies at a part of its width (0 at the wall, 1 at its foot), being w wide.
static func bank_high(part: float, w: float) -> float:
	var fall := 1 - part * part * (3 - 2 * part)
	return (SB.TERRACE.height - 0.12) * pow(minf(1, w / 1.5), 1.3) * (0.35 * (1 - part) + 0.65 * fall)


## Whether a building's chimney smokes: the inns and the Tavern always, the Blacksmith once a smithy or forge
## works there, homes by the hour (own: a home's own number, 0 to 1).
static func fire_lit(name: String, own: float, phase: String, plots: Array) -> bool:
	if name.begins_with("house"):
		return own < LIT[phase]
	if name != "blacksmith":
		return true
	return plots.any(func(p: Variant) -> bool: return p != null and p.get("hp", 0) > 0 and p.k in ["smithy", "forge"])


## Marks what of these cannot be walked through on a grid of squares (`cell` wide, `size` a side, from the town
## wall's corner), a body's room included.
static func stamp_trim(grid: PackedByteArray, size: int, cell: float) -> void:
	var mark := func(x: float, z: float) -> void:
		grid[int(floorf((z + SB.WALL) / cell)) * size + int(floorf((x + SB.WALL) / cell))] = 1
	for b: Dictionary in BANKS:
		for run: Array in b.runs:
			var r: float = run[0]
			while r <= run[run.size() - 2]:
				var w := bank_wide(run, r)
				if w >= STEEP:
					var o := 0.0
					while o <= w + 0.2:
						var p := bank_at(b, r, o)
						mark.call(p[0], p[1])
						o += cell / 2
				r += cell / 2
	for g: Array in GARDENS:
		var c := cos(g[2])
		var s := sin(g[2])
		var u: float = -g[3] / 2 - 0.2
		while u <= g[3] / 2 + 0.2:
			var v: float = -g[4] / 2 - 0.2
			while v <= g[4] / 2 + 0.2:
				mark.call(g[0] + u * c + v * s, g[1] - u * s + v * c)
				v += cell / 2
			u += cell / 2
	for p: Array in SIGNPOSTS:
		for a: float in [-0.2, 0.0, 0.2]:
			for b: float in [-0.2, 0.0, 0.2]:
				mark.call(p[0] + a, p[1] + b)
