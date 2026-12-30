## The body moves of skills: how a champion holds their arms while they use one, over whatever their legs do. Made of the
## arm moves every body has (Figure.wield(), reach()), so that no clip is needed. The rules know nothing of them: which
## skill was used is told by the effects (Effects.used()). Only to be seen.
class_name SkillMoves

const IN := 0.05  ## seconds until the arms are the move's
const OUT := 0.2  ## and until they are their own again, at its end

## A move: how long it takes, and what it is made of. Each of `keys` is [when, the weapon hand, which way the weapon
## points, the other hand (null: as it was), how far they lean forward, how far they turn to their left (both radians)].
## A place is [to their left, up, ahead] in metres, for one who stands 1.3 high; the weapon hand is the right one.
const POSES := {
	bow = {secs = 0.45, bow = true, keys = [
		[0.0, [-0.1, 1.0, 0.36], [0.0, 0.05, 1.0], [-0.02, 1.0, 0.0], -0.05, -0.35],
		[0.06, [-0.1, 1.0, 0.42], [0.0, 0.05, 1.0], [0.0, 1.02, -0.08], -0.08, -0.35],
		[0.45, [-0.1, 0.98, 0.42], [0.0, 0.05, 1.0], [0.08, 0.95, -0.1], -0.03, -0.3],
	]},
	point = {secs = 0.45, keys = [
		[0.0, [-0.2, 0.95, 0.2], [-0.1, 0.5, 0.9], null, 0.0, 0.0],
		[0.06, [-0.1, 0.98, 0.46], [0.05, 0.15, 1.0], null, 0.12, 0.15],
		[0.45, [-0.1, 0.96, 0.44], [0.05, 0.12, 1.0], null, 0.08, 0.1],
	]},
	sky = {secs = 0.8, bow = true, keys = [
		[0.0, [-0.1, 0.9, 0.35], [0.0, 0.3, 1.0], [0.0, 0.9, 0.05], 0.0, -0.3],
		[0.12, [-0.1, 1.2, 0.3], [0.0, 1.1, 0.75], [-0.02, 1.0, 0.02], -0.16, -0.3],
		[0.3, [-0.1, 1.22, 0.32], [0.0, 1.1, 0.75], [0.02, 0.94, -0.1], -0.2, -0.3],
		[0.8, [-0.1, 1.2, 0.32], [0.0, 1.0, 0.8], [0.05, 0.9, -0.1], -0.14, -0.25],
	]},
	aim = {secs = 0.75, bow = true, keys = [
		[0.0, [-0.08, 1.0, 0.4], [0.0, 0.0, 1.0], [0.0, 1.0, 0.0], 0.05, -0.4],
		[0.06, [-0.08, 1.0, 0.44], [0.0, 0.0, 1.0], [0.03, 1.02, -0.16], 0.1, -0.45],
		[0.75, [-0.08, 1.0, 0.42], [0.0, 0.0, 1.0], [0.08, 0.98, -0.16], 0.06, -0.4],
	]},
	hurl = {secs = 0.6, keys = [
		[0.0, [-0.25, 1.15, -0.1], [-0.1, 1.0, 0.1], [0.22, 0.9, 0.2], -0.12, -0.4],
		[0.07, [-0.08, 1.02, 0.48], [0.05, 0.2, 1.0], [0.12, 0.95, 0.42], 0.2, 0.2],
		[0.4, [-0.08, 1.0, 0.46], [0.05, 0.15, 1.0], [0.12, 0.92, 0.4], 0.17, 0.18],
		[0.6, [-0.12, 0.9, 0.35], [0.0, 0.4, 1.0], [0.15, 0.8, 0.3], 0.05, 0.0],
	]},
	crash = {secs = 0.95, keys = [
		[0.0, [-0.2, 0.8, 0.3], [-0.1, 1.0, 0.3], [0.2, 0.8, 0.3], 0.05, 0.0],
		[0.14, [-0.22, 1.45, 0.08], [-0.1, 1.0, 0.0], [0.22, 1.42, 0.08], -0.18, 0.0],
		[0.34, [-0.22, 1.47, 0.06], [-0.1, 1.0, 0.0], [0.22, 1.44, 0.06], -0.2, 0.0],
		[0.5, [-0.16, 0.72, 0.46], [0.0, 0.35, 1.0], [0.16, 0.7, 0.46], 0.28, 0.0],
		[0.95, [-0.16, 0.75, 0.42], [0.0, 0.5, 1.0], [0.16, 0.72, 0.4], 0.12, 0.0],
	]},
	push = {secs = 0.6, keys = [
		[0.0, [-0.12, 0.95, 0.15], [0.0, 0.8, 0.5], [0.12, 0.95, 0.15], -0.08, 0.0],
		[0.08, [-0.16, 0.98, 0.48], [-0.2, 0.6, 0.8], [0.16, 0.98, 0.48], 0.25, 0.0],
		[0.38, [-0.16, 0.98, 0.47], [-0.2, 0.6, 0.8], [0.16, 0.98, 0.47], 0.2, 0.0],
		[0.6, [-0.2, 0.8, 0.3], [-0.1, 0.8, 0.5], [0.2, 0.8, 0.3], 0.05, 0.0],
	]},
	rise = {secs = 1.0, keys = [
		[0.0, [-0.22, 0.5, 0.35], [-0.2, 0.4, 1.0], [0.22, 0.5, 0.35], 0.3, 0.0],
		[0.12, [-0.22, 0.45, 0.38], [-0.2, 0.4, 1.0], [0.22, 0.45, 0.38], 0.34, 0.0],
		[0.5, [-0.34, 1.35, 0.2], [-0.2, 1.0, 0.1], [0.34, 1.35, 0.2], -0.15, 0.0],
		[1.0, [-0.32, 1.3, 0.2], [-0.2, 1.0, 0.1], [0.32, 1.3, 0.2], -0.1, 0.0],
	]},
	burst = {secs = 0.6, keys = [
		[0.0, [-0.12, 0.9, 0.2], [0.0, 1.0, 0.3], [0.06, 0.95, 0.22], 0.05, 0.2],
		[0.1, [-0.3, 0.9, 0.0], [-0.3, 1.0, 0.0], [0.08, 1.02, 0.5], 0.18, -0.35],
		[0.4, [-0.3, 0.9, 0.0], [-0.3, 1.0, 0.0], [0.08, 1.02, 0.48], 0.15, -0.3],
		[0.6, [-0.25, 0.8, 0.1], [-0.2, 1.0, 0.2], [0.12, 0.9, 0.35], 0.05, -0.1],
	]},
	cleave = {secs = 0.6, keys = [
		[0.0, [-0.42, 1.05, -0.12], [-0.8, 0.5, -0.4], [0.2, 0.9, 0.2], -0.05, -0.55],
		[0.12, [-0.05, 0.9, 0.48], [-0.1, 0.0, 1.0], [0.3, 0.85, -0.05], 0.2, 0.05],
		[0.24, [0.36, 0.75, 0.24], [1.0, -0.2, 0.3], [0.4, 0.85, -0.15], 0.22, 0.55],
		[0.6, [0.28, 0.75, 0.22], [0.9, -0.1, 0.4], [0.38, 0.8, -0.1], 0.08, 0.3],
	]},
	stab = {secs = 0.5, keys = [
		[0.0, [-0.25, 0.95, -0.12], [0.0, 0.1, 1.0], [0.15, 0.95, 0.25], 0.0, -0.4],
		[0.12, [-0.05, 0.92, 0.52], [0.0, -0.05, 1.0], [0.3, 0.85, -0.1], 0.25, 0.25],
		[0.26, [-0.05, 0.92, 0.5], [0.0, -0.05, 1.0], [0.3, 0.85, -0.1], 0.22, 0.22],
		[0.5, [-0.15, 0.8, 0.25], [0.0, 0.2, 1.0], [0.25, 0.8, 0.05], 0.05, 0.0],
	]},
	dare = {secs = 0.95, keys = [
		[0.0, [-0.25, 0.8, 0.2], [-0.2, 0.7, 0.6], [0.25, 0.85, 0.25], 0.15, 0.0],
		[0.14, [-0.5, 1.08, 0.08], [-0.7, 0.8, 0.2], [0.48, 1.02, 0.1], -0.22, 0.0],
		[0.6, [-0.52, 1.1, 0.06], [-0.7, 0.8, 0.2], [0.5, 1.04, 0.08], -0.24, 0.0],
		[0.95, [-0.4, 0.9, 0.15], [-0.4, 0.8, 0.4], [0.4, 0.9, 0.15], -0.05, 0.0],
	]},
	raise = {secs = 0.9, keys = [
		[0.0, [-0.25, 0.8, 0.2], [-0.1, 0.8, 0.6], [0.25, 0.75, 0.2], 0.12, 0.0],
		[0.14, [-0.2, 1.5, 0.08], [0.0, 1.0, 0.1], [0.32, 0.8, 0.15], -0.14, -0.15],
		[0.55, [-0.2, 1.52, 0.06], [0.0, 1.0, 0.05], [0.32, 0.8, 0.12], -0.16, -0.15],
		[0.9, [-0.24, 1.1, 0.15], [0.0, 1.0, 0.3], [0.28, 0.75, 0.15], 0.0, 0.0],
	]},
	plant = {secs = 1.0, keys = [
		[0.0, [-0.15, 0.9, 0.3], [0.0, 1.0, 0.2], [0.12, 0.75, 0.3], 0.0, 0.0],
		[0.16, [-0.12, 1.4, 0.28], [0.0, 1.0, 0.05], [0.08, 1.15, 0.28], -0.14, 0.0],
		[0.3, [-0.08, 0.78, 0.42], [0.0, 1.0, 0.05], [0.08, 0.6, 0.42], 0.24, 0.0],
		[1.0, [-0.08, 0.85, 0.4], [0.0, 1.0, 0.05], [0.1, 0.65, 0.4], 0.1, 0.0],
	]},
	brace = {secs = 1.0, keys = [
		[0.0, [-0.3, 0.7, 0.05], [-0.1, 0.4, 1.0], [0.2, 0.8, 0.25], 0.0, 0.0],
		[0.12, [-0.32, 0.68, -0.08], [-0.1, 0.45, 1.0], [0.06, 0.92, 0.46], 0.26, -0.25],
		[0.7, [-0.32, 0.68, -0.08], [-0.1, 0.45, 1.0], [0.06, 0.92, 0.45], 0.24, -0.25],
		[1.0, [-0.3, 0.7, 0.05], [-0.1, 0.4, 1.0], [0.15, 0.85, 0.35], 0.08, -0.1],
	]},
	steel = {secs = 0.8, keys = [
		[0.0, [-0.25, 0.8, 0.15], [-0.2, 0.8, 0.5], [0.25, 0.8, 0.15], 0.05, 0.0],
		[0.16, [-0.06, 0.95, 0.26], [0.3, 1.0, 0.1], [0.08, 0.9, 0.26], 0.25, 0.0],
		[0.42, [-0.38, 0.72, 0.02], [-0.4, -0.3, 0.8], [0.38, 0.72, 0.02], -0.2, 0.0],
		[0.8, [-0.34, 0.72, 0.05], [-0.4, 0.1, 0.8], [0.34, 0.72, 0.05], -0.06, 0.0],
	]},
	breath = {secs = 0.9, keys = [
		[0.0, [-0.3, 0.7, 0.1], [-0.1, 0.5, 1.0], [0.2, 0.8, 0.2], 0.1, 0.0],
		[0.2, [-0.3, 0.7, 0.05], [-0.1, 0.5, 1.0], [0.02, 0.98, 0.22], 0.22, 0.0],
		[0.55, [-0.34, 0.75, -0.05], [-0.2, 0.5, 1.0], [0.06, 1.0, 0.22], -0.2, 0.0],
		[0.9, [-0.32, 0.72, 0.05], [-0.1, 0.5, 1.0], [0.15, 0.9, 0.2], -0.05, 0.0],
	]},
	low = {secs = 0.8, keys = [
		[0.0, [-0.25, 0.7, 0.25], [-0.1, 0.5, 1.0], [0.2, 0.7, 0.3], 0.2, 0.0],
		[0.16, [-0.2, 0.5, 0.25], [-0.2, 0.3, 1.0], [0.08, 0.32, 0.48], 0.62, 0.15],
		[0.42, [-0.2, 0.5, 0.25], [-0.2, 0.3, 1.0], [0.04, 0.3, 0.48], 0.6, 0.15],
		[0.8, [-0.24, 0.7, 0.2], [-0.1, 0.5, 1.0], [0.15, 0.6, 0.35], 0.12, 0.0],
	]},
	wave = {secs = 0.7, keys = [
		[0.0, [-0.42, 1.0, 0.15], [-0.6, 0.6, 0.5], [0.2, 0.85, 0.2], -0.05, -0.4],
		[0.2, [-0.08, 1.02, 0.48], [0.0, 0.4, 1.0], [0.25, 0.85, 0.05], 0.14, 0.0],
		[0.42, [0.26, 0.98, 0.36], [0.6, 0.4, 0.7], [0.32, 0.85, -0.05], 0.14, 0.4],
		[0.7, [0.12, 0.9, 0.35], [0.3, 0.5, 0.8], [0.3, 0.8, 0.05], 0.04, 0.15],
	]},
	hide = {secs = 0.45, keys = [
		[0.0, [-0.15, 0.9, 0.3], [0.3, 1.0, 0.2], [0.15, 0.9, 0.3], 0.1, 0.0],
		[0.1, [0.08, 1.0, 0.24], [0.6, 1.0, 0.1], [-0.08, 0.94, 0.28], 0.45, 0.2],
		[0.45, [0.06, 0.9, 0.24], [0.6, 1.0, 0.1], [-0.06, 0.85, 0.26], 0.4, 0.1],
	]},
	drink = {secs = 0.75, keys = [
		[0.0, [-0.3, 0.7, 0.05], [-0.1, 0.4, 1.0], [0.2, 0.75, 0.2], 0.05, 0.0],
		[0.14, [-0.32, 0.68, 0.0], [-0.1, 0.4, 1.0], [0.05, 1.12, 0.24], -0.2, 0.0],
		[0.48, [-0.32, 0.68, 0.0], [-0.1, 0.4, 1.0], [0.05, 1.16, 0.22], -0.28, 0.0],
		[0.75, [-0.3, 0.7, 0.05], [-0.1, 0.4, 1.0], [0.18, 0.8, 0.25], 0.0, 0.0],
	]},
	split = {secs = 0.65, keys = [
		[0.0, [0.06, 0.95, 0.26], [0.4, 1.0, 0.2], [-0.06, 0.9, 0.28], 0.2, 0.0],
		[0.1, [0.06, 0.95, 0.26], [0.4, 1.0, 0.2], [-0.06, 0.9, 0.28], 0.22, 0.0],
		[0.24, [-0.5, 0.95, 0.12], [-1.0, 0.2, 0.4], [0.5, 0.95, 0.12], -0.12, 0.0],
		[0.65, [-0.42, 0.88, 0.14], [-0.8, 0.2, 0.6], [0.42, 0.88, 0.14], 0.0, 0.0],
	]},
}
## Which skill has which move. true: its blow lands as an ordinary one does (Fx.look()).
const MOVES := {
	"p:potionS": ["drink"], "p:potion": ["drink"], "p:potionL": ["drink"], "p:tonicS": ["drink"], "p:tonic": ["drink"],
	"p:tonicL": ["drink"], "p:stoneskin": ["drink"], "p:firebomb": ["hurl"],
	"t:taunt": ["dare"], "w:wall": ["brace"], "r:wind": ["breath"], "b:bubble": ["point"], "d:volley": ["sky", true],
	"d:barrage": ["sky"], "d:pin": ["aim", true], "d:longshot": ["aim", true], "d:cleave": ["cleave", true],
	"d:grit": ["steel"], "d:thirst": ["raise"], "d:vanish": ["hide"], "d:shadowstep": ["stab", true],
	"d:clone": ["split"], "d:raise": ["rise"], "d:boneburst": ["burst", true], "d:gravehands": ["rise"],
	"d:withertouch": ["burst"], "d:repel": ["push", true], "d:blink": ["push"], "s:War Banner": ["plant"], "s:Slow": ["wave"],
	"s:Hex": ["wave"], "s:Silence": ["wave"], "s:Wither": ["wave"], "s:Snare": ["low"], "s:Vigor": ["raise"],
	"s:Fury": ["raise"], "s:Haste": ["raise"], "s:Ward": ["raise"], "s:Focus": ["raise"], "s:Edge": ["raise"],
	"s:Pierce": ["raise"], "m:Ember Bolt": ["hurl", true], "m:Frost Shard": ["hurl", true],
	"m:Stone Spike": ["hurl", true], "m:Gale Blade": ["hurl", true], "m:Spark": ["hurl", true],
	"m:Fireball": ["hurl", true], "m:Chain Lightning": ["hurl", true], "m:Inferno": ["crash"],
	"m:Tidal Crash": ["crash"], "m:Maelstrom": ["crash"], "m:Quake": ["crash"], "m:Landslide": ["crash"],
	"m:Cyclone": ["crash"], "m:Tempest": ["crash"], "m:Thunderstorm": ["crash"],
}


## Whether what this skill strikes is struck by the arm, and so a moment later than the rules say.
static func strikes(id: String) -> bool:
	return MOVES.has(id) and MOVES[id].size() > 1


## How a champion holds themself so long after they used a skill: {main, way, off, lean, turn, k, bow}, or {}.
static func at(id: String, t: float) -> Dictionary:
	return hold(MOVES[id][0], t) if MOVES.has(id) else {}


static func hold(pose: String, t: float) -> Dictionary:
	var its: Dictionary = POSES[pose]
	if t < 0 or t >= its.secs:
		return {}
	var a: Array = its.keys[0]
	var b := a
	for key: Array in its.keys:
		b = key
		if key[0] >= t:
			break
		a = key
	var q: float = smoothstep(a[0], b[0], t) if b[0] > a[0] else 1.0
	return {
		main = _spot(a[1]).lerp(_spot(b[1]), q), way = _spot(a[2]).slerp(_spot(b[2]), q).normalized(),
		off = _spot(a[3]).lerp(_spot(b[3]), q) if a[3] and b[3] else null, lean = lerpf(a[4], b[4], q), turn = lerpf(a[5], b[5], q),
		k = smoothstep(0, IN, t) * (1 - smoothstep(its.secs - OUT, its.secs, t)), bow = its.get("bow", false),
	}


static func _spot(p: Array) -> Vector3:
	return Vector3(p[0], p[1], p[2])


## Which way champion u used it just now, in the rules' angles, or null: toward what flies from them, or what they laid.
static func toward(u: Dictionary, id: String) -> Variant:
	if id == "b:bubble":
		var whose := u
		for o: Dictionary in Fray.R.units:
			if Fray.num(o, "bubT") > Fray.num(whose, "bubT"):
				whose = o
		return null if is_same(whose, u) else atan2(whose.y - u.y, whose.x - u.x)
	var last: Array = Fray.R.fx.duplicate()
	last.reverse()
	for f: Dictionary in last:
		var by := absf(f.x - u.x) < 8 and absf(f.y - u.y) < 8
		var to := Vector2(f.x2, f.y2) if by and f.get("x2") != null else Vector2(f.x, f.y)
		var fresh: bool = f.t > f.full - 0.05 if f.get("full") else f.t > 0.15
		if fresh and (by or f.get("full")) and to.distance_to(Vector2(u.x, u.y)) > 8:
			return atan2(to.y - u.y, to.x - u.x)
	return null
