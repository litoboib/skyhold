## A tank's plain attack in a battle (js/tankswings.js): which of its three swings comes next, and the short step each
## takes with a tank whom the player is walking. The table is TANK_SWINGS (js/skills.js); how they look belongs to the
## scenes.
##
## On a tank in a battle (u):
##   blow {i, at}    the swing they made last (its place in the table), and when
##   step {a, left}  the step of that swing, while their feet are planted for it: which way, and how far it still goes
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Dash := preload("res://rules/battle/dash.gd")
const Delve := preload("res://rules/battle/delve.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const TOUCH := 18.0  # bodies are kept this far apart (raidfight.gd)
const CLEAR := 4.0  # how far before a wall they stop


static func table() -> Dictionary:
	return Tables.of("skills").TANK_SWINGS


## Which swing champion u is making, or made last: "right", "shield" ("left" without one) or "over". "" for anyone but
## a tank.
static func swing_of(u: F.Body) -> String:
	if u == null or u.beh != "tank" or u.blow == null:
		return ""
	var s: Dictionary = table().swings[int(u.blow.i)]
	return s.bare if s.get("bare") and not RaidCasts.has_shield(u) else s.k


## Champion u strikes a plain blow, at a monster or at the air: a tank's next swing.
static func next_swing(u: F.Body) -> String:
	if u.beh != "tank":
		return ""
	var T := table()
	var b: Variant = u.blow
	var on: bool = b != null and F.R.t - b.at < T.pause
	u.blow = {i = float((int(b.i) + 1) % T.swings.size()) if on else 0.0, at = F.R.t}
	return swing_of(u)


# Where the player is walking champion u to, if they do: by the stick, the keys or a tap. (In a town's defense that is
# an order of their own.)
static func _walk_to(u: F.Body) -> Variant:
	var R := F.R
	if R.ex:
		return R.dest if u == R.lead else null
	return u.order if u.order and u.order.get("k") == "move" else null


## A swing the player asked for begins: on the move, it takes a tank a step that way.
static func step_in(u: F.Body) -> void:
	var to: Variant = _walk_to(u) if u.beh == "tank" else null
	if to == null:
		u.step = null
		return
	u.step = {a = Num.at2(to.y - u.y, to.x - u.x), left = minf(table().step.far, F.rdist(u, to))}


# Whether a living monster stands in the way of a step to p.
static func _bumps(u: F.Body, p: Dictionary) -> bool:
	var R := F.R
	for g: F.Body in R.gobs:
		if g.dead or R.t < g.spawnAt or not Delve.delve_shown(g):
			continue
		var d := F.rdist(p, g)
		if d < TOUCH + RaidFight.wider(g) and d < F.rdist(u, g):
			return true
	return false


## The step under way, dt seconds of it: as any walk of theirs goes (a snare holds them, a wound slows them), but
## straight on: at a wall or a monster it is over. They go on facing their blow.
static func step_on(u: F.Body, dt: float) -> void:
	var s: Variant = u.step
	if s == null:
		return
	# (Their feet are free again: whatever was left of it is over.)
	if F.R.t >= u.stand:
		u.step = null
		return
	if s.left <= 0:
		return
	var T := table()
	var pace: float = T.step.far / T.step.time
	var far := minf(s.left, pace * dt)
	var at := func(d: float) -> Dictionary: return {x = u.x + Num.cs(s.a) * d, y = u.y + Num.sn(s.a) * d}
	var to: Dictionary = at.call(far + CLEAR)
	s.left -= far
	if u.dash or u.cast or not Dash.dash_free(u, to) or _bumps(u, at.call(far)):
		s.left = 0.0
		return
	# (Their feet are planted for the blow: this is the one walk that may move them.)
	var stand := u.stand
	var face := u.face
	u.stand = 0.0
	RaidMove.raid_move_to(u, to.x, to.y, far / dt, dt)
	u.stand = stand
	u.face = face
