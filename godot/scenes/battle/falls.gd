## How somebody falls who has just been killed. A small monster is thrown over the way the blow went: off its feet, down on
## its back (or its face, if it was struck from behind), a bounce, and still; or it sinks down as its own clip has it. A
## knight topples as a tree does. Only to be seen: for the rules it is gone at once.
class_name Falls

## tip: seconds until it lies; hop: how high its feet leave the ground, in metres; turn: how far it may be spun round as it
## goes, in radians; beat: how far it bounces up again, in radians, and `rest`: for how long.
const THROWN := {
	light = {tip = 0.36, hop = 0.12, turn = 0.5, beat = 0.16, rest = 0.2},
	heavy = {tip = 0.44, hop = 0.42, turn = 1.3, beat = 0.24, rest = 0.24},
	tree = {tip = 0.62, hop = 0.0, turn = 0.0, beat = 0.07, rest = 0.2},
}
## Champions: how fast the clip of those with a model of their own goes, and when they lie, in seconds.
const HERO := {pace = 1.45, own = 1.35, usual = 0.9}
const FLAT := 1.5  ## how far over it lies, in radians
const THICK := 0.1  ## and how thick it is then, next to its height
const LIMP := 0.12  ## where in its death clip it is as it goes over, in seconds
## Where its hands go, for one who stands 1.3 high: flung up as it goes (to its side, up, ahead), and on the ground beside it
## (to the side, along where it lies, above the ground).
const FLUNG := Vector3(0.42, 1.15, 0.3)
const LIES := Vector3(0.55, 0.9, 0.1)


## How o goes that a blow has just killed: a name of THROWN, or "" (as its clip has it).
static func how(o: Dictionary, pack: String, heavy: bool) -> String:
	if Fray.yes(o.get("boss")) or pack == "goblin-powder":  # (its keg is on its back)
		return ""
	if pack == "goblin-knight":
		return "tree"
	return "heavy" if heavy else ("light" if int(o.get("vid", 0)) % 3 else "")


## How it lies so long after it fell: {tip: how far over, in radians, up: how high, turn, arms: how far they are flung,
## then how far they lie, down: whether it has touched the ground}.
static func at(way: String, t: float, side: float) -> Dictionary:
	var k: Dictionary = THROWN[way]
	var q := Fray.unit(t / k.tip)
	var tip := FLAT * (q * q if way == "tree" else q * (0.35 + 0.65 * q))
	var hop: float = k.hop * sin(q * PI)
	var b: float = (t - k.tip) / k.rest
	if b > 0 and b < 1:
		tip -= k.beat * sin(b * PI)
		hop += k.beat * 0.25 * sin(b * PI)
	hop += 0.05 * k.turn * q  # (on its side it is wider than thick)
	return {tip = tip, up = hop, turn = k.turn * side * q, arms = sin(q * PI / 2), lie = smoothstep(0.6, 1.0, t / (k.tip + k.rest)), down = q >= 1}


## So long until it lies still.
static func lasts(way: String) -> float:
	return THROWN[way].tip + THROWN[way].rest


## When a monster that goes down as its own clip has it lies on the ground, in seconds.
static func lands(pack: String) -> float:
	return {"granary-troll": 2.0, "goblin-warchief": 1.35}.get(pack, 0.65)
