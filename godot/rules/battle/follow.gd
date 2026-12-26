## How the party walks with its leader when nobody is fighting (js/follow.js). Nobody is held in a formation. Each champion
## follows the way the leader really went, at their own distance and in their own time: they let the leader get a little
## way off before they set off, no two in the same moment; a turn reaches each when they see it on the trail; they keep to
## the side they happen to be on, walk one behind another where it is narrow, and let the leader through instead of
## standing in the way. When the leader stops they walk on a step and come to rest where that leaves them. The formation
## the player chose is a leaning. Numbers: RAID.follow. A champion in a fight or under orders does not come here.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const Manner := preload("res://rules/battle/manner.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
static var K: Dictionary = Tables.RAID.follow


## The place of champion u in the formation, seen from the leader: how far in front (f; less than 0 is behind) and to the
## right (s).
static func _place_f(u: F.Body) -> float:
	return F.R.lead.slot.depth - u.slot.depth


static func _place_s(u: F.Body) -> float:
	return u.slot.side - F.R.lead.slot.side


## How many champions walk between u and the leader, plus one, when they go one behind another.
static func _in_file(u: F.Body, alive: Array) -> int:
	var i := alive.find(u)
	return i + 1 if i < alive.find(F.R.lead) else i


static func _free(from: Variant, p: Dictionary) -> bool:
	return DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(from, p)


## -1 or 1: the side v is on (0 or not known: right).
static func _side(v: float) -> float:
	return -1.0 if v < 0 else 1.0


# ---------- the leader's trail ----------
## R.trail: who leads, their last steps (oldest first), how long since they last led the way, the way they went (way), the
## same turning smoothly (turn) and over a longer stretch, so that one step to the side does not turn anyone round (face),
## and for how long they have walked straight ahead.
## Notes the leader's steps. Once in every step of the battle.
static func trail_step(dt: float) -> void:
	var R := F.R
	var L := R.lead
	if not R.trail or R.trail.who != L.name or F.rdist(L, R.trail.at) > 60:
		var way := Num.at2(R.dir.y, R.dir.x)
		var at := {x = L.x, y = L.y}
		# As if they had come straight here.
		var from := {x = L.x - Num.cs(way) * 80, y = L.y - Num.sn(way) * 80}
		R.trail = {
			who = L.name, at = at, pts = [from, at] if _free(at, from) else [at], still = 99.0, way = way, turn = way,
			face = R.dir, straight = 0.0, moved = -9.0,
		}
		return
	var T: Dictionary = R.trail
	var last: Dictionary = T.at
	var gone := F.rdist(L, last)
	T.still += dt
	if gone > 0.01:
		T.moved = R.t
		T.at = {x = L.x, y = L.y}
		if F.rdist(L, T.pts[-1]) >= K.trail:
			T.pts.append(T.at)
		if T.pts.size() > K.steps:
			T.pts.pop_front()
		# Which way the party looks: only the way they lead, not their steps in a fight or back from it.
		if R.dest:
			T.still = 0.0
			T.way = Num.at2(L.y - last.y, L.x - last.x)
			var from := _back(K.back)
			var d := F.rdist(L, from)
			if d > 5:
				T.face = {x = (L.x - from.x) / d, y = (L.y - from.y) / d}
	var off := Num.turned(T.turn, T.way)
	T.turn += clampf(off, -K.swing * dt, K.swing * dt)
	if absf(off) > K.bend:
		T.straight = 0.0
	elif T.still < 0.1:
		T.straight += dt


## The point of the trail this far behind the leader, along the way they walked (and straight on where it ends), with the
## way the leader went there (way, radians).
static func _back(far: float) -> Dictionary:
	var R := F.R
	var T: Dictionary = R.trail
	var from: Variant = R.lead
	for i in range(T.pts.size() - 1, -1, -1):
		var to: Dictionary = T.pts[i]
		var d := F.rdist(from, to)
		if d >= far and d > 0:
			var k := far / d
			return {
				x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k,
				way = Num.at2(from.y - to.y, from.x - to.x),
			}
		far -= d
		from = to
	var next: Variant = T.pts[1] if T.pts.size() > 1 else R.lead
	var d := F.rdist(from, next)
	var x: float = (next.x - from.x) / d if d else Num.cs(T.way)
	var y: float = (next.y - from.y) / d if d else Num.sn(T.way)
	var p := {x = from.x - x * far, y = from.y - y * far, way = Num.at2(y, x)}
	return p if DelveWalk.d_walk(p.x, p.y, true) and DelveWalk.d_clear(from, p) else {
		x = from.x, y = from.y, way = p.way
	}


# ---------- which side ----------
## u.side: how far to the right of the leader's way champion u walks now (to the left: less than 0). u.heads: the way
## champion u takes the leader to be going (radians). One who walks behind reads it off the trail where they are, so a
## turn reaches them when they get to it; one who walks in front has to look round. Either comes round to it at their own
## pace, not with the leader's thumb.
## Where the trail is for champion u (their place along it), and which way it runs there. (Each looks their own little way
## up the trail for it: one sees a turn coming sooner than another.)
static func _along(u: F.Body, alive: Array) -> Dictionary:
	var L := F.R.lead
	var far: float = _place_f(u) - (K.stagger if u.drop else 0.0)
	u.cut = 0.0
	if far > 0:
		return {x = L.x, y = L.y, way = F.R.trail.turn}
	var sees := Manner.between(K.sees, _share(u, alive))
	var own := _back(-far)
	var seen := _back(maxf(0, -far - sees))
	# (And by as much they cut the corner: u.cut, the further the sharper the turn.)
	u.cut = sees * minf(1, absf(Num.turned(own.way, seen.way)))
	own.way = seen.way
	return own


## They take the side they are on, instead of crossing over to the one they had.
static func _take_side(u: F.Body, on: Variant, way: float) -> void:
	# How far to the right of the trail, looking along it, they really are.
	var really: float = (u.y - on.y) * Num.cs(way) - (u.x - on.x) * Num.sn(way)
	if is_nan(u.side):
		u.side = _place_s(u)
	if absf(really) > K.keep and really * u.side < 0:
		u.side = -u.side


## Each step of a walk: the way they take the leader to be going; the side they are on, or their own again after a
## straight stretch; and of two from one row on one side, the one further from the leader walks behind the other.
static func _lean(u: F.Body, alive: Array, dt: float) -> void:
	var L := F.R.lead
	var f := _place_f(u)
	var s := _place_s(u)
	var on := _along(u, alive)
	var rate := Manner.between(K.turn, Manner.manner(u.name)[2]) * dt
	if is_nan(u.heads):
		u.heads = on.way
	u.heads += clampf(Num.turned(u.heads, on.way), -rate, rate)
	_take_side(u, on, u.heads)
	var own: bool = F.R.trail.straight >= K.own or not u.side
	var want := absf(s) * _side(s if own else u.side)
	u.side += clampf(want - u.side, -K.shift * dt, K.shift * dt)
	var mate: F.Body = null
	for o: F.Body in alive:
		if (
			o != u and o != L and not o.drop and absf(_place_f(o) - f) < 20
			and (_place_s(o) if is_nan(o.side) else o.side) * u.side > 36
		):
			mate = o
			break
	# (Kept until they are clearly the nearer one, so that the two do not change about.)
	if not mate:
		u.drop = false
	elif not u.drop:
		var d := F.rdist(u, L) - F.rdist(mate, L)
		u.drop = d > 0 or (d == 0 and alive.find(u) > alive.find(mate))


# ---------- where to walk ----------
## Champion u's own place beside the leader's way: so far behind them along it (or in front of them), and to their side of
## it. Not looking at walls. past: this much further on.
static func _lane(u: F.Body, past: float) -> Dictionary:
	var R := F.R
	var T: Dictionary = R.trail
	var m := Manner.manner(u.name)
	var wander := R.t * (0.5 + 0.4 * m[1]) + m[0] * 6
	var side: float = (_place_s(u) if is_nan(u.side) else u.side) + K.sway * Num.sn(wander)
	var far: float = _place_f(u) - (K.stagger if u.drop else 0.0) + past + K.drift * Num.sn(wander * 0.63 + 2)
	var way: float = T.turn if is_nan(u.heads) else u.heads
	var on: Dictionary
	if far > 0:
		on = {x = R.lead.x + Num.cs(way) * far, y = R.lead.y + Num.sn(way) * far}
	else:
		on = _back(-far)
	return {x = on.x - Num.sn(way) * side, y = on.y + Num.cs(way) * side, on = on}


## While the leader walks they aim a little past their place, by as much as trailing behind it has them fall short, so
## that they walk in it.
static func _walk_spot(u: F.Body, alive: Array) -> Dictionary:
	var R := F.R
	var f := _place_f(u)
	var p := _lane(
		u, (Manner.between(K.ease, Manner.manner(u.name)[1]) * R.pace if u.go or f > 0 else 0.0) + u.cut
	)
	# (The trail itself is always clear; the ground in front of the leader may not be.)
	return p if _free(p.on, p) and (f <= 0 or _free(R.lead, p.on)) else _back(K.file * _in_file(u, alive))


## Where one who has to move while the leader stands goes: their distance in front of or behind the leader, on the side
## they are on; in a passage, one behind another.
static func _rest_spot(u: F.Body, alive: Array) -> Dictionary:
	var L := F.R.lead
	var d: Dictionary = F.R.trail.face
	var s := _place_s(u)
	var far: float = _place_f(u) - (K.stagger if u.drop else 0.0)
	var side := absf(s) * _side(s if is_nan(u.side) else u.side)
	var p := {x = L.x + d.x * far - d.y * side, y = L.y + d.y * far + d.x * side}
	return p if _free(L, p) else _back(K.file * _in_file(u, alive))


## Standing where the leader is about to walk: a step to the side, or null. (Out of the way already: where they are, until
## the leader has gone by.)
static func _aside(u: F.Body) -> Variant:
	var L := F.R.lead
	var way: float = F.R.trail.way
	var c := Num.cs(way)
	var s := Num.sn(way)
	var dx := u.x - L.x
	var dy := u.y - L.y
	var ahead := dx * c + dy * s
	var off := dy * c - dx * s
	if ahead < 0 or ahead > K.wayAhead or absf(off) > K.pass + 8:
		return null
	var k := maxf(K.pass, absf(off)) * (-1.0 if off < 0 else 1.0)
	for by: float in [k, -k]:
		var p := {x = L.x + c * ahead - s * by, y = L.y + s * ahead + c * by}
		if _free(u, p):
			return p
	return null


## The next bit of the way to a spot in plain sight, leaning away from whoever is close; past someone standing in between,
## everyone keeps to the same side, so two who meet do not stop.
static func _round(u: F.Body, spot: Dictionary, out: float, alive: Array) -> Dictionary:
	var near := minf(1, K.space / (out if out else 1.0))
	var dx: float = (spot.x - u.x) * near
	var dy: float = (spot.y - u.y) * near
	var aim := {x = u.x + dx, y = u.y + dy}
	var met := false
	for o: F.Body in alive:
		var d := F.rdist(o, u)
		if o == u or d >= K.space or d < 0.01:
			continue
		var x := (u.x - o.x) / d
		var y := (u.y - o.y) / d
		var push: float = K.space - d
		var by := push if x * dx + y * dy < 0 else 0.0
		aim.x += x * push - y * by
		aim.y += y * push + x * by
		met = true
	return spot if not met else aim if _free(u, aim) else spot


## One step toward p at their speed now, but never into anyone: of a step that would bring them closer to someone already
## within K.body, only the part that goes round them is taken.
static func _step(u: F.Body, p: Dictionary, alive: Array, dt: float) -> void:
	var x := u.x
	var y := u.y
	var was := []
	for o: F.Body in alive:
		was.append(F.rdist(o, u))
	RaidMove.raid_move_to(u, p.x, p.y, u.go, dt)
	for i in alive.size():
		var o: F.Body = alive[i]
		var d := F.rdist(o, u)
		if o == u or d >= K.body or d >= was[i] or d < 0.01:
			continue
		var k: float = was[i] / d
		var q := {x = o.x + (u.x - o.x) * k, y = o.y + (u.y - o.y) * k}
		if DelveWalk.d_walk(q.x, q.y, true):
			u.x = q.x
			u.y = q.y
		else:
			u.x = x
			u.y = y


# ---------- standing ----------
## Why champion u cannot stay where they stand: 'crowd' (in someone's face: the leader's, or of two the one who comes later
## in the party moves), 'place' (far off, or in front though they belong behind), or ''.
static func _restless(u: F.Body, alive: Array) -> String:
	var L := F.R.lead
	var me := alive.find(u)
	for k in alive.size():
		var o: F.Body = alive[k]
		if o != u and (o == L or k < me) and F.rdist(o, u) < K.space * 0.7:
			return "crowd"
	var f := _place_f(u)
	var d: Dictionary = F.R.trail.face
	var ahead: float = (u.x - L.x) * d.x + (u.y - L.y) * d.y
	var keep: float = K.rest.keep
	if F.rdist(u, L) > Num.hyp(f, _place_s(u)) + (K.stagger if u.drop else 0.0) + K.rest.far:
		return "place"
	var least: float = f * K.rest.depth
	return "place" if (f < 0 and ahead > least + keep) or (f > 0 and ahead < least - keep) else ""


## Whether champion u walks right behind someone (K.short), the way they face.
static func _behind(u: F.Body, alive: Array) -> bool:
	for o: F.Body in alive:
		if (
			o != u and F.rdist(o, u) < K.short
			and (o.x - u.x) * Num.cs(u.face) + (o.y - u.y) * Num.sn(u.face) > 0
		):
			return true
	return false


## Champion u's share (0 to 1) of a wait from the tables this time. Those who follow each have a part of it to themselves,
## in the order of their manner, so that no two set off in the same moment; where in their part they fall is their whim,
## another every time they set off.
static func _share(u: F.Body, alive: Array) -> float:
	# (Worked out once a step.)
	var R := F.R
	if u.shared and u.shared.t == R.t and u.shared.n == alive.size():
		return u.shared.part
	var L := R.lead
	var rest := Num.steady(
		alive.filter(func(o: F.Body) -> bool: return o != L),
		func(p: F.Body, q: F.Body) -> bool:
			var a := Manner.manner(p.name)[0]
			var b := Manner.manner(q.name)[0]
			return p.name < q.name if a == b else a < b
	)
	var i := maxi(0, rest.find(u))
	# (Never the last of their part, so that there is always a moment between two of them.)
	var part := (i + 0.6 * Manner.whim(u.name, u.starts)) / float(rest.size() if rest else 1)
	u.shared = {t = R.t, n = alive.size(), part = part}
	return part


## They have stopped: here they stay.
static func _stood(u: F.Body) -> bool:
	u.go = 0.0
	u.react = 0.0
	u.amble = ""
	u.restAt = {x = F.R.lead.x, y = F.R.lead.y}
	return false


## They begin to stroll, for the reason `why`: no way there is tried yet.
static func _stroll(u: F.Body, why: String) -> void:
	u.amble = why
	u.best = INF
	u.vain = 0.0


## Whether champion u, `out` away from where they want to be, gets no nearer to it: a wall, the edge of the land or someone
## who stands is in the way. (After a break, a fight or an order, they may be anywhere: it counts afresh. And it does not
## count while the leader walks back to their post after a fight: their place goes with the leader.)
static func _in_vain(u: F.Body, out: float, dt: float) -> bool:
	var R := F.R
	var goes_on: bool = R.t - u.strolled < 0.5 and not R.t - R.trail.moved < 0.1
	u.strolled = R.t
	if not goes_on or out < u.best - 1:
		u.best = out
		u.vain = 0.0
	else:
		u.vain += dt
	return u.vain > K.rest.vain


## They have tried, and stay for as long as they and the leader are where they were then.
static func _resigned(u: F.Body) -> bool:
	var L := F.R.lead
	return (
		u.tried != null and u.tried.who == L.name and F.rdist(L, u.tried.led) <= K.loose.walk
		and F.rdist(u, u.tried.at) <= K.loose.walk
	)


static func _pace(u: F.Body, want: float, dt: float, rate: float) -> float:
	u.go = maxf(0, u.go + clampf(want - u.go, -rate * dt, rate * dt))
	return u.go


## The leader stands. Whoever still walks slows down and stops; whoever stands, stays, or after a while strolls to where
## they belong.
static func _rest(u: F.Body, alive: Array, dt: float) -> bool:
	var m := Manner.manner(u.name)
	var L := F.R.lead
	var why := "" if _resigned(u) else _restless(u, alive)
	if u.go and not u.amble:
		# Slowing down, straight on; at once when right behind someone.
		var p := {x = u.x + Num.cs(u.face) * 14, y = u.y + Num.sn(u.face) * 14}
		var short := _behind(u, alive)
		# (Whoever walks on longest also slows the most gently: no two stop together.)
		if not _free(u, p):
			return _stood(u)
		if not _pace(u, 0, dt, K.accel * (3.0 if short else Manner.between(K.brake, 1 - _share(u, alive)))):
			return _stood(u)
		_step(u, p, alive, dt)
		return true
	if not u.amble:
		if not why:
			return _stood(u)
		u.react += dt
		if u.react < Manner.between(K.rest.shove if why == "crowd" else K.rest.react, m[0]):
			return false
		_stroll(u, why)
		_take_side(u, L, Num.at2(F.R.trail.face.y, F.R.trail.face.x))
	var spot: Dictionary
	if u.amble == "crowd":
		# A step away from whoever is closest, no further than it takes.
		var o: F.Body = null
		for one: F.Body in alive:
			if one != u and (not o or F.rdist(one, u) < F.rdist(o, u)):
				o = one
		var d := F.rdist(o, u) if o else INF
		if not o or d >= K.space:
			if not why:
				return _stood(u)
			_stroll(u, "place")
			return true
		var k: float = (K.space - d + 6) / (d if d else 1.0)
		# (On the very same spot: to their own side.)
		var face: Dictionary = F.R.trail.face
		var own := _side(u.side)
		var p: Dictionary
		if d:
			p = {x = u.x + (u.x - o.x) * k, y = u.y + (u.y - o.y) * k}
		else:
			p = {x = u.x - face.y * own * k, y = u.y + face.x * own * k}
		spot = p if _free(u, p) else _rest_spot(u, alive)
	else:
		spot = _rest_spot(u, alive)
	var out := F.rdist(u, spot)
	if out <= Manner.between(K.near, m[2]):
		return _stood(u)
	if _in_vain(u, out, dt):
		u.tried = {who = L.name, led = {x = L.x, y = L.y}, at = {x = u.x, y = u.y}}
		return _stood(u)
	_pace(u, minf(u.spd * K.rest.pace, maxf(K.least, out / Manner.between(K.ease, m[1]))), dt, K.accel)
	_step(u, _round(u, spot, out, alive) if _free(u, spot) else spot, alive, dt)
	return true


## The leader has turned sharply, and champion u has not taken it in yet: they walk straight on, each for their own moment
## (K.notice), and only then begin to come round. Gives back a spot straight on, or null: nothing to notice, or no ground
## to walk on to. u.knows: the way they last saw them go.
static func _unaware(u: F.Body, alive: Array, dt: float) -> Variant:
	var way: float = F.R.trail.way
	if is_nan(u.knows) or absf(Num.turned(u.knows, way)) <= K.bend:
		u.knows = way
	if u.knows == way:
		u.missed = 0.0
		return null
	u.missed += dt
	var p := {x = u.x + Num.cs(u.knows) * K.wayAhead, y = u.y + Num.sn(u.knows) * K.wayAhead}
	if u.missed < Manner.between(K.notice, _share(u, alive)) and _free(u, p):
		return p
	u.knows = way
	u.missed = 0.0
	u.starts += 1
	return null


## The leader walks (or stopped this moment, and they have not noticed yet).
static func _walk(u: F.Body, alive: Array, dt: float, leading: bool) -> bool:
	var L := F.R.lead
	var T: Dictionary = F.R.trail
	var m := Manner.manner(u.name)
	var f := _place_f(u)
	var way: Variant = _aside(u) if leading and f <= 0 else null
	var near := Manner.between(K.near, m[2])
	var ahead := (u.x - L.x) * Num.cs(T.way) + (u.y - L.y) * Num.sn(T.way)
	# Close behind a leader who is walking, or in front of one who comes their way: they wait until the leader has gone on.
	var gate := 1.0
	if leading and not way and f <= 0:
		if ahead > 0 and F.rdist(u, L) < K.wait:
			gate = 0.0
		else:
			var reach := Num.hyp(f, _place_s(u))
			gate = clampf((F.rdist(u, L) / (reach if reach else 1.0) - 0.6) * 4, 0, 1)
	if not u.go:
		# Standing: small moves of the leader are not worth a step, and nobody sets off at once.
		if u.restAt == null:
			u.restAt = {x = L.x, y = L.y}
		# (Each lets the leader get their own little way off first, and then takes their own moment: of those who follow, no
		# two the same, and never quite the same twice. One who walks in front sees the leader coming and goes at once, to
		# stay in front.)
		var mine := _share(u, alive)
		var slack: float = K.loose.walk if f > 0 else Manner.between(K.slack, mine)
		var stay: bool
		if way:
			stay = F.rdist(u, way) <= near
		else:
			stay = F.rdist(L, u.restAt) <= slack and not _restless(u, alive)
		if stay:
			u.react = 0.0
			return false
		u.react += dt
		if gate < 1 or (not way and u.react < Manner.between(K.ahead if f > 0 else K.react, mine)):
			return false
		u.starts += 1
		u.heads = NAN
		u.knows = T.way
	u.amble = ""
	# (Whoever the leader is about to walk into has seen it.)
	if way:
		u.knows = T.way
	var on: Variant = _unaware(u, alive, dt) if leading and not way else null
	if on:
		# (As fast as they were going.)
		_step(u, on, alive, dt)
		return true
	_lean(u, alive, dt)
	var spot: Dictionary = way if way else _walk_spot(u, alive)
	var out := F.rdist(u, spot)
	var to := _round(u, spot, out, alive) if _free(u, spot) else spot
	var far := minf(out, out if is_same(to, spot) else F.rdist(u, to) + maxf(0, out - K.space))
	var late := clampf((far - K.hurry.from) / (K.hurry.full - K.hurry.from), 0, 1)
	var want: float = minf(u.spd * (1 + K.hurry.more * late), far / Manner.between(K.ease, m[1])) * gate
	if leading and want < K.least:
		want = 0.0
	else:
		want = maxf(want, K.least)
	# (Walking on after the leader stopped, and there: that is where they stand.)
	if not leading and far <= near:
		return _stood(u)
	# (Out of the leader's way they jump to it.)
	if not _pace(u, want, dt, K.accel * (K.dodge if way else 1.0)):
		if leading:
			u.react = 0.0
			return false
		return _stood(u)
	_step(u, to, alive, dt)
	return true


## One step of champion u after the leader. True while they walk.
static func follow(u: F.Body, alive: Array, dt: float) -> bool:
	var R := F.R
	var L := R.lead
	if not R.trail or R.trail.who != L.name or F.rdist(L, R.trail.at) > 60:
		trail_step(0)
	var T: Dictionary = R.trail
	if T.still < 0.1:
		return _walk(u, alive, dt, true)
	# The leader has stopped: they walk on for a moment, each for their own. (Never past the leader, who they walk behind.)
	var f := _place_f(u)
	var ahead: float = (u.x - L.x) * T.face.x + (u.y - L.y) * T.face.y
	if (
		u.go > 0 and not u.amble and T.still < Manner.between(K.halt, _share(u, alive))
		and (f >= 0 or ahead < (f - (K.stagger if u.drop else 0.0)) * K.on) and not _behind(u, alive)
	):
		return _walk(u, alive, dt, false)
	return _rest(u, alive, dt)
