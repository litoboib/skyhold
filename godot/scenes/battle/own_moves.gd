## How a monster with a model of its own moves (js/ownmoves.js, js/trollview.js): its feet keep step with the ground, its
## blow is the swing alone, and it falls at once. The Granary Troll's moves are set to the moments of his warnings. Only
## to be seen.
class_name OwnMoves

## How far its feet go in a second of its walk and its run, its blow (`from` seconds into the clip, `pace` times as
## fast, for `time` seconds: its arm is at the mark after Fx.HITS) and its fall. bow: it carries one, and its `shoot` clip is held at that moment while it aims
## and as it shoots. chant: where its `chant` clip is as a chant begins, once its hands are up, and as it ends. crouch: how
## far into its `crouch` clip the powder goblin curls up on its circle, its keg on top.
const MOVES := {
	"goblin": {walk = 0.8, run = 2.3, blow = {from = 0.36, pace = 1.4, time = 0.5}, fall = {from = 1.0, pace = 1.6}},
	"goblin-archer": {walk = 0.8, run = 2.3, blow = {from = 0.45, pace = 0.0, time = 0.5}, fall = {from = 1.0, pace = 1.6}, bow = true},
	"goblin-powder": {walk = 0.8, run = 2.3, blow = {from = 0.36, pace = 1.4, time = 0.5}, fall = {from = 1.0, pace = 1.6}, crouch = 1.3},
	"goblin-shaman": {walk = 0.8, run = 2.3, blow = {from = 1.0, pace = 1.0, time = 0.5}, fall = {from = 1.0, pace = 1.6}, chant = [0.4, 1.3, 2.4]},
	"goblin-knight": {walk = 0.9, run = 2.6, blow = {from = 0.34, pace = 1.35, time = 0.5}, fall = {from = 1.0, pace = 1.6}},
	"goblin-warchief": {walk = 1.3, run = 3.7, blow = {from = 0.86, pace = 1.65, time = 0.6}, fall = {from = 0.25, pace = 1.5}},
}
const RUNS := 1.5  ## from this many times its walk it runs
const LEAN := {dazed = -0.16, pace = 9.0}
## The troll's: [how much of the warning has passed, seconds into the clip]. The fists go up at once, wait there, and are
## down as the circle is full.
const TROLL := {
	slam = [[0.0, 0.1], [0.3, 0.8], [0.8, 1.35], [1.0, 2.05]],
	throw = [[0.0, 0.5], [0.25, 1.2], [0.6, 2.75], [1.0, 4.0]],
	roar = [[0.0, 0.0], [0.5, 0.65], [1.0, 1.05]],
}
## The warchief's, the same way (js/warchiefview.js). THROUGH: how fast the clip goes on once the blow has landed, and for
## how long.
const CHIEF := {
	attack = [[0.0, 0.1], [0.4, 0.6], [0.85, 0.78], [1.0, 1.1]],
	sweep = [[0.0, 0.05], [0.5, 0.45], [0.85, 0.62], [1.0, 0.95]],
	horn = [[0.0, 0.6], [0.2, 1.5], [1.0, 2.2]],
}
const THROUGH := {pace = 1.0, time = 0.55}
const BLOW := {from = 0.9, pace = 1.7, time = 0.75}
const PACE := {walk = 0.75, run = 2.0}
const STUCK := {at = 2.2, up = 0.5}  ## his fists stay at `at`, and he rises in the last `up` seconds


static func is_troll(g: Dictionary) -> bool:
	return Fray.kind_of(g).get("trick", "") == "troll"


static func is_chief(g: Dictionary) -> bool:
	return Fray.kind_of(g).get("trick", "") == "chief"


## Keeps in `blow` what the warchief strikes at, and when it lands: {what, end, heads}.
static func strike(g: Dictionary, blow: Dictionary) -> void:
	var z: Variant = g.get("cast") if g.get("cast") else g.get("windup")
	if not z:
		return
	blow.end = z.end
	if g.get("cast"):
		blow.what = "horn"
		blow.heads = atan2(g.tgt.y - g.y, g.tgt.x - g.x) if g.get("tgt") else blow.get("heads", Fray.num(g, "face"))
	else:
		blow.what = "attack" if z.get("half") == null else "sweep"
		blow.heads = atan2(z.y - g.y, z.x - g.x) if z.get("half") == null else z.half


## Whether he is at it, or it is still going through before he stands up again.
static func striking(g: Dictionary, blow: Dictionary) -> bool:
	if g.get("cast") or g.get("windup"):
		return true
	var since: float = Fray.R.t - blow.get("end", -9.0)
	return since >= 0 and since <= THROUGH.time and blow.what != "horn"


static func _chief(g: Dictionary, blow: Dictionary) -> Dictionary:
	var z: Variant = g.get("cast") if g.get("cast") else g.get("windup")
	if z:
		return {what = blow.what, at = _along(CHIEF[blow.what], Fray.unit((Fray.R.t - z.from) / (z.end - z.from)))}
	return {what = blow.what, at = CHIEF[blow.what][-1][1] + (Fray.R.t - blow.end) * THROUGH.pace}


## Which clip it plays now: {what, speed}, or {what, at} for one held at a moment of it. speed: how fast it goes over
## the ground, in 3D units a second. blow: what strike() keeps.
static func now(g: Dictionary, pack: String, want: String, speed: float, blow := {}) -> Dictionary:
	if is_troll(g):
		return _troll(g, want)
	var its: Dictionary = MOVES.get(pack, {})
	if its.is_empty():
		return {what = want, speed = 1.0}
	if want == "death":
		return {what = "death", speed = its.fall.pace, from = its.fall.from}
	if is_chief(g) and striking(g, blow):
		return _chief(g, blow)
	if its.has("crouch") and g.get("fuse") and g.get("windup"):
		return {what = "crouch", at = its.crouch * Fray.unit((Fray.R.t - g.windup.from) / 0.5)}
	if its.has("chant") and g.get("cast"):
		var q: float = (Fray.R.t - g.cast.from) / (g.cast.end - g.cast.from)
		return {what = "chant", at = _along([[0.0, its.chant[0]], [0.2, its.chant[1]], [1.0, its.chant[2]]], q)}
	var since: float = Fray.t() - Fray.num(g, "lgAt", -9)
	var bow: bool = its.get("bow", false)
	if since < its.blow.time or (bow and Fray.yes(g.get("aim"))):
		return {what = "shoot" if Fray.num(g, "rng") > 0 else "attack", at = its.blow.from + since * its.blow.pace}
	if want != "walk":
		return {what = "idle", speed = 1.0}
	var k := "run" if speed > its.walk * RUNS else "walk"
	return {what = k, speed = clampf(speed / its[k], 0.6, 1.5)}


static func _along(keys: Array, q: float) -> float:
	for i in range(1, keys.size()):
		if keys[i][0] >= q:
			return remap(q, keys[i - 1][0], keys[i][0], keys[i - 1][1], keys[i][1])
	return keys[-1][1]


static func _troll(g: Dictionary, want: String) -> Dictionary:
	if want == "death":
		return {what = "death", speed = 1.0}
	var t: float = Fray.R.t
	var way := func(w: Dictionary) -> float: return Fray.unit((t - w.from) / (w.end - w.from))
	var daze := Fray.num(g, "daze")
	var since := Fray.t() - Fray.num(g, "lgAt", -9)
	if g.get("windup"):
		var k := "throw" if g.get("act") == "sack" else "slam"
		return {what = k, at = _along(TROLL[k], way.call(g.windup))}
	if g.get("charge"):
		return {what = "run", speed = PACE.run}
	if g.get("aim"):
		return {what = "roar", at = _along(TROLL.roar, way.call(g.aim))}
	if daze > 0 and g.get("act") == "slam":
		return {what = "slam", at = STUCK.at + maxf(0, STUCK.up - daze) * 1.5}
	if since < BLOW.time:
		return {what = "attack", at = BLOW.from + since * BLOW.pace}
	if want == "walk":
		return {what = "walk", speed = PACE.walk}
	return {what = "idle", speed = 1.0}


## Whether the troll faces what he is about to do, not the way he goes.
static func set_on(g: Dictionary) -> bool:
	return not g.dead and g.get("heads") != null and (Fray.yes(g.get("windup")) or Fray.yes(g.get("aim")) or Fray.num(g, "daze") > 0)


## How far he leans, in radians: dazed from a wall, he sways back.
static func lean(g: Dictionary) -> float:
	return LEAN.dazed if not g.dead and Fray.num(g, "daze") > 0 and g.get("act") != "slam" else 0.0


## How far an archer rocks back from a shot, in radians.
static func kick(g: Dictionary, pack: String) -> float:
	var since: float = Fray.t() - Fray.num(g, "lgAt", -9)
	if since >= 0.42 or not MOVES.get(pack, {}).get("bow", false):
		return 0.0
	return 0.24 * (sin(PI / 2 * since / 0.07) if since < 0.07 else (1 - (since - 0.07) / 0.35) ** 2)


## The sack he has thrown, on its way: a grain sack turning over in an arc, its shadow under it.
static func sack(x: Pen, f: Dictionary, scr: Callable, size: float) -> void:
	var q := Fray.unit(1 - f.t / f.all)
	var at := Vector2(f.x, f.y).lerp(Vector2(f.x2, f.y2), q)
	var under: Vector2 = scr.call(at.x, 0, at.y)
	var p: Vector2 = scr.call(at.x, 1.9 * (1 - q) + 0.3 + sin(q * PI) * 1.5, at.y)
	x.ink = Color(0, 0, 0, 0.35)
	x.begin()
	x.oval(under.x, under.y, 13 * size, 6 * size)
	x.fill()
	x.save()
	x.shift(p.x, p.y)
	x.turn(q * 7)
	x.stretch(size, size)
	x.ink = Pen.hue("#b08d57")
	x.line = Pen.hue("#4a3418")
	x.wide = 2
	x.begin()
	x.oval(0, 2, 11, 13)
	x.fill()
	x.stroke()
	# Its neck, tied with a string.
	x.ink = Pen.hue("#c9a76d")
	x.begin()
	for c: Vector2 in [Vector2(-6, -17), Vector2(6, -17), Vector2(3, -10), Vector2(-3, -10)]:
		x.to(c.x, c.y)
	x.shut()
	x.fill()
	x.stroke()
	x.restore()
