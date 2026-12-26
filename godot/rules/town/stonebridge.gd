extends RefCounted
## Stonebridge, the walled town: its layout as plain data (js/stonebridge.js). Units are the game's 3D units (a
## champion is 1.3 tall). North is -z. A bearing is in degrees clockwise from north; a place is often given as
## a bearing and a distance from the middle of the Great Square. Points are [x, z] as plain numbers.

const SQUARE := 20.0  # the Great Square's radius
const STREET := 3.2  # street width
const RING := 42.0  # the ring road around the inner town
const WALL := 88.0  # the town wall
## The bearings of the streets out of the square.
const STREETS := [0.0, 42.0, 88.0, 140.0, 180.0, 228.0, 272.0]
## The highest step a champion takes in one stride: a stair's step is lower, a level's edge much higher, so the
## edges are walls and the stairs the only way up or down.
const STRIDE := 0.35

## The north terrace, between two bearings, from the square's edge out past the wall.
const TERRACE := {
	"from": 326.0, "to": 62.0, "edge": SQUARE + 0.6, "out": WALL + 2, "height": 2.4, "rise": 0.2, "run": 0.4,
}
## The River Quay: the lower quarter round the River Gate, with a canal inside the wall (canal: from, to).
const QUAY := {
	"from": 66.0, "to": 110.0, "edge": RING + 24, "out": 150.0, "height": -1.6, "quay": RING + 32,
	"canal": [RING + 39, WALL - 1.2],
}
## The raised or lowered parts of town the game draws; elsewhere the ground is flat. (Also in js/: the quay and
## the College's rise, which only the grey box draws.)
const LEVELS := [TERRACE]
## The houses of the Inn Quarter: [x, z, turn, scale]. The same doorstep for walking, lighting and the map.
const ROWS := [
	[4.78, 45.38, 0.13, 3.73],
	[6.49, 45.17, 0.13, 3.52],
	[4.64, 52.73, 3.32, 3.74],
	[6.36, 52.42, 3.32, 3.58],
	[17.9, 42.55, -1.95, 3.75],
	[21.8, 46.35, 2.77, 3.7],
]
## The carts in the streets: [x, z, turn].
const CARTS := [
	[2.45, 12.6, -2.806],
	[5.62, -2.6, -0.27],
	[17.7, 7.4, -0.4],
	[-16.0, 3.0, 1.926],
	[-10.0, 15.0, 2.724],
	[7.6, -14.0, -0.349],
]


## Where a bearing and a distance from the square's middle are.
static func at(deg: float, r: float) -> Array:
	var a := deg * PI / 180
	return [sin(a) * r, -cos(a) * r]


## The bearing of a point from the square's middle.
static func bearing(x: float, z: float) -> float:
	return fmod(atan2(x, -z) * 180 / PI + 360, 360)


## The turn of a building at a bearing so its front (+z) faces away from the square; inward faces it.
static func facing(deg: float) -> float:
	return PI - deg * PI / 180


static func inward(deg: float) -> float:
	return facing(deg) + PI
