## A monster that notices the party gives a start: it hops, and three short strokes spring from its head, as in a comic.
class_name Startle
extends RefCounted

const LASTS := 0.6
const HOP := [0.04, 0.32, 0.34]  ## it leaves the ground, is back on it, and how high it was between (in 3D units)
const RAYS := [-0.75, 0.0, 0.75]  ## which way the strokes point, from straight up


## Not all of a pack at the same moment.
static func wait(o: Dictionary) -> float:
	return fposmod(Fray.num(o, "wob") * 1.7, 1.0) * 0.18


## How high it is, `since` seconds after it noticed them.
static func hop(since: float) -> float:
	return HOP[2] * sin(PI * clampf(inverse_lerp(HOP[0], HOP[1], since), 0, 1)) if since < HOP[1] else 0.0


## The strokes over its head, at p.
static func draw(x: Pen, p: Vector2, since: float) -> void:
	if since >= LASTS:
		return
	var out := 1 - (1 - minf(1, since / 0.16)) ** 2
	var gone := clampf((since - 0.3) / (LASTS - 0.3), 0, 1)
	var was := x.alpha
	x.alpha = 1 - gone * gone
	x.round_ends = true
	for at: Array in [["#2a1c10", 7.5], ["#ffe88a", 4.0]]:
		x.line = Pen.hue(at[0])
		x.wide = at[1]
		for a: float in RAYS:
			var way := Vector2(sin(a), -cos(a))
			x.lines([p + way * (7 + 10 * gone), p + way * (7 + 15 * out + 3 * gone)])
	x.round_ends = false
	x.alpha = was
