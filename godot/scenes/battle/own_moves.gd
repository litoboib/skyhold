## How a monster with a model of its own moves (js/ownmoves.js, js/trollview.js): its feet keep step with the ground, its
## blow is the swing alone, and it falls at once. The Granary Troll's moves are set to the moments of his warnings. Only
## to be seen.
class_name OwnMoves

## How far its feet go in a second of its walk and its run, its blow (`from` seconds into the clip, `pace` times as
## fast, for `time` seconds) and its fall. bow: it carries one, and its `shoot` clip is held at that moment while it aims
## and as it shoots.
const MOVES := {
	"goblin": {walk = 0.8, run = 2.3, blow = {from = 0.36, pace = 1.3, time = 0.5}, fall = {from = 1.0, pace = 1.6}},
	"goblin-archer": {walk = 0.8, run = 2.3, blow = {from = 0.45, pace = 0.0, time = 0.5}, fall = {from = 1.0, pace = 1.6}, bow = true},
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
const BLOW := {from = 0.9, pace = 1.7, time = 0.75}
const PACE := {walk = 0.75, run = 2.0}
const STUCK := {at = 2.2, up = 0.5}  ## his fists stay at `at`, and he rises in the last `up` seconds


static func is_troll(g: Dictionary) -> bool:
	return Fray.kind_of(g).get("trick", "") == "troll"


## Which clip it plays now: {what, speed}, or {what, at} for one held at a moment of it. speed: how fast it goes over
## the ground, in 3D units a second.
static func now(g: Dictionary, pack: String, want: String, speed: float) -> Dictionary:
	if is_troll(g):
		return _troll(g, want)
	var its: Dictionary = MOVES.get(pack, {})
	if its.is_empty():
		return {what = want, speed = 1.0}
	if g.dead:
		return {what = "death", speed = its.fall.pace, from = its.fall.from}
	var since: float = Fray.R.t - Fray.num(g, "lgAt", -9)
	var bow: bool = its.get("bow", false)
	if since < its.blow.time or (bow and Fray.yes(g.get("aim"))):
		return {what = "shoot" if bow else "attack", at = its.blow.from + since * its.blow.pace}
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
	if g.dead:
		return {what = "death", speed = 1.0}
	var t: float = Fray.R.t
	var way := func(w: Dictionary) -> float: return Fray.unit((t - w.from) / (w.end - w.from))
	var daze := Fray.num(g, "daze")
	var since := t - Fray.num(g, "lgAt", -9)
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
