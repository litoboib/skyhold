## How a tank's three swings look on the figure (rules/battle: which one it is): a cut from the right, a punch with the
## shield, and a heavy blow from over the head; without a shield the second is a cut back from the left. One combo: each
## starts where the one before it ended, for the figure stays in the end of a swing until the next comes, or they walk
## off, or a moment has gone by. Each is a stretch of a clip of the model's at a pace of its own, with the body turning
## into it. Only to be seen. (js/swingpose.js: the numbers are its own.)
class_name TankSwings

## The clip's own time: lines through [seconds since the swing began, value], eased from point to point. By the clip's
## name: the usual body's, and those of the tank's own model.
const CLIP := {
	attack = {
		right = [[0, 0.26], [0.05, 0.31], [0.17, 0.52], [1.2, 0.7]],
		shield = [[0, 0.74], [0.08, 0.8], [0.18, 0.91], [1.2, 0.93]],
		left = [[0, 0.74], [0.05, 0.81], [0.17, 0.96], [1.2, 1.12]],
		over = [[0, 0.2], [0.11, 0.31], [0.21, 0.5], [0.6, 0.56], [1.2, 0.72]],
	},
	Right_Hand_Sword_Slash = {
		right = [[0, 0.44], [0.05, 0.5], [0.17, 0.68], [1.2, 0.72]],
		left = [[0, 0.76], [0.05, 0.84], [0.17, 1.02], [1.2, 1.12]],
		over = [[0, 0.32], [0.11, 0.44], [0.21, 0.61], [0.5, 0.62], [1.2, 0.56]],
	},
	Shield_Push_Left = {
		shield = [[0, 0.98], [0.08, 1.08], [0.18, 1.23], [1.2, 1.28]],
	},
}
## The body. turn: to their left (+) or right, in radians; lean: forward; rise: off the ground; arm: how much of the
## shield arm's own move there is, 0 to 1; push: how far out it is. Each turn starts where the last one is left.
const BODY := {
	right = {
		turn = [[0, -0.45], [0.17, 0.5], [1.2, 0.4]],
		lean = [[0, 0], [0.17, 0.1], [0.5, 0.06]],
	},
	shield = {
		turn = [[0, 0.45], [0.18, -0.7], [0.4, -0.65], [1.2, -0.6]],
		lean = [[0, 0.06], [0.06, -0.08], [0.18, 0.2], [0.6, 0.12]],
		arm = [[0, 0], [0.06, 1], [1.2, 1]],
		push = [[0, 0], [0.07, 0], [0.17, 1], [0.6, 0.85], [1.2, 0.6]],
	},
	left = {
		turn = [[0, 0.45], [0.17, -0.5], [1.2, -0.4]],
		lean = [[0, 0.06], [0.17, 0.1], [0.5, 0.06]],
	},
	over = {
		turn = [[0, -0.7], [0.11, -0.45], [0.21, 0], [0.5, 0], [1.2, -0.25]],
		lean = [[0, 0.05], [0.1, -0.16], [0.21, 0.36], [0.4, 0.33], [0.9, 0.05]],
		rise = [[0, 0], [0.1, 0.12], [0.2, 0]],
	},
}
## (The usual body has no shield move: its sword arm reaches out by then, and is turned away behind it.)
const USUAL_TURN := [[0, 0.45], [0.18, -1.45], [1.2, -1.3]]
const HOLD := 1.25  ## seconds a figure stays in a swing: a little past the next blow, at their usual pace
const EASE := 11.0  ## how fast (of what is left, a second) the body turns back from one
const BLEND := 0.08  ## seconds in which the body goes over from how the last swing left it
const PARTS := ["turn", "lean", "rise", "arm"]
## The mark each leaves (scenes/effects/).
const MARKS := {right = "a:slash", left = "a:back", shield = "a:punch", over = "a:hew"}
## Where the shield hand is, drawn in to the chest and out at what they face (of a figure one tall: to their left, up,
## ahead).
const CHEST := Vector3(0.11, 0.98, 0.15)
const OUT := Vector3(0.05, 1.0, 0.56)


## Where a line is `s` seconds in.
static func along(line: Array, s: float) -> float:
	var t0: float = line[0][0]
	var v0: float = line[0][1]
	for p: Array in line:
		if s <= p[0]:
			var q := Fray.unit((s - t0) / (p[0] - t0)) if p[0] > t0 else 1.0
			return v0 + (p[1] - v0) * q * q * (3 - 2 * q)
		t0 = p[0]
		v0 = p[1]
	return v0


## Which of the swings champion o struck last ("right", "shield", "left", "over"), or "" for a blow that is none of them.
static func of(o: Dictionary) -> String:
	var k: Variant = o.get("lgK")
	return k if k is String and BODY.has(k) else ""


## The move a swing is a stretch of: the model's own shield move, where it has one.
static func move(cut: String, shoves: bool) -> String:
	return "shove" if cut == "shield" and shoves else "attack"


## Where in this clip a swing is, `s` seconds in, or -1 where the clip has no stretch for it.
static func clip_at(clip: String, cut: String, s: float) -> float:
	var line: Variant = CLIP.get(clip, {}).get(cut)
	return along(line, s) if line else -1.0


## How the body goes with a swing, `s` seconds in. shoves: the model's own shield move plays.
static func body(cut: String, s: float, shoves: bool) -> Dictionary:
	var b: Dictionary = BODY[cut]
	var turn: Array = USUAL_TURN if cut == "shield" and not shoves else b.turn
	var now := {turn = along(turn, s), lean = along(b.lean, s), rise = 0.0, arm = 0.0, push = 0.0}
	for n: String in ["rise", "arm", "push"]:
		if b.has(n):
			now[n] = along(b[n], s)
	return now
