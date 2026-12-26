## The one camera of the town, the battles, the Mist and the rooms (CAM3 in js/town3dcam.js). The owner's choice,
## 26 December 2026, measured from pictures of the game they want it to match: a champion is about 15% of the screen's
## height, and the middle of the picture is a little below the middle of their body.
class_name Lens
extends RefCounted

const EYE := PI / 4  ## it looks 45 degrees down
const FOV := 37.0  ## across the screen's short side
const SPAN := 6.65  ## and so much is seen there, for people 1.3 tall
const FAR := 9.937  ## so it stands this far off: SPAN / (2 * tan(FOV / 2))
const TALL := 1.3
const MIDDLE := 0.35  ## the middle of the picture is so far up a champion's body
## How far the town's camera is pulled back: the nearest, the furthest and where it starts (people are taller there).
const ZOOM := [0.9, 2.5, 1.8 / 1.3]


## How far north of their feet the camera looks at the ground, for people so tall.
static func north(tall := TALL) -> float:
	return tall * MIDDLE / tan(EYE)


## What the camera sees up and down from the middle, as a slope, on a screen of that size.
static func half(size: Vector2) -> float:
	return tan(deg_to_rad(FOV / 2)) * maxf(1, size.y / size.x)


## How far the ground at the bottom of the picture lies south of where the camera looks. down: that slope.
static func south(down: float) -> float:
	return FAR * cos(EYE) - FAR * sin(EYE) / tan(EYE + atan(down))


## Points the camera at a spot on the ground. zoom: how far it is pulled back; turn: how far round it has gone.
static func aim(camera: Camera3D, size: Vector2, at: Vector3, zoom := 1.0, turn := 0.0) -> void:
	camera.fov = rad_to_deg(2 * atan(half(size)))
	var flat := cos(EYE) * FAR * zoom
	camera.look_at_from_position(at + Vector3(sin(turn) * flat, sin(EYE) * FAR * zoom, cos(turn) * flat), at)
