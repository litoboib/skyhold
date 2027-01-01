## How hits, steps and swings feel (js/fx.js, js/hitfx.js): lunges, being knocked back, sparks and blood, a nudge
## of the camera, the glint of a blow and the ground it breaks. Only to be seen.
##
## The rules strike at once; here a blow is seen (and heard) to land when the arm is there: sent() holds back all there is
## of it, the number, the flash, the recoil, the sparks, the sound and the fall, and land() lets it out in one go. A
## weapon's blow goes that way by itself (look()); the tank's Sweeping Slash asks for its own (sweep.gd).
class_name Fx

const EMBER := Color("#ffc266")
const HITS := 0.12  ## so long after the rules have struck a weapon, a claw or a bite is at its mark
const FLIES := 0.15  ## and an arrow or a bolt
## How whoever is struck flinches: how long (a light blow, a heavy one), how far (the same), how soon they are there and
## how long they stay, and so long until the next blow makes them flinch again (a heavy one always does after a light one).
const FLINCH := {secs = [0.42, 0.62], much = [0.6, 1.0], there = 0.07, stays = 0.05, rest = 0.75}

var parts: Array[Dictionary] = []
var glints: Array[Dictionary] = []
var slams: Array[Dictionary] = []
var marks: Array[Dictionary] = []  ## the slashes and claws to be seen: {f: the rules' own, all: how long, t: how much of that is left}
var last_way := 0.0  ## which way the last blow the rules told of goes
## The last blow each one was seen to take (by Fray.id). big; at: when; fell: when it killed; lit: when, if it was held back;
## swept: when, if it was a slash; from: where they stood until then.
var _blows := {}
var _flinches := {}  # and how they flinched at one (by Fray.id): {at, heavy, a, much, struck: when they last were at all}
var _shake := 0.0
var _way := 0.0
var _swung := 0.0
var _hold := 0.0
var still := false  ## the fight stands still for this picture
var _asked := false  # whoever moves the fight on still asks (not once it is over)
var _clock := 0.0
var _told: Array[Dictionary] = []  # who was struck since the last picture: {o, by, big, a, hp, sparks, glint, x, y}
var _armed := {}  # who has lifted an arm since then (by Fray.id)
var _noises: Array[Array] = []  # what is to be heard of it: [on whom, by whom, what plays it]
var _coming: Array[Dictionary] = []  # blows on their way: {by, hits (as in _told), secs, left, slash, noises, born: in which picture}
var _turns := {}  # which way each one turned for a skill (by Fray.id): {at, a}
var _texts := {}  # the blow each number belongs to (by Fray.id)


## The rules' signal "fx": what happened, and to whom.
func heard(kind: String, a: Array) -> void:
	if not Fray.moves:
		return
	match kind:
		"hit":
			_hit(a[0], a[1], a[2], a[3])
		"lunge":
			if a[1]:
				a[0].lgAt = Fray.R.t
				a[0].lgA = atan2(a[1].y - a[0].y, a[1].x - a[0].x)
				a[0].lgK = a[2] if a.size() > 2 else null  # which of a tank's three swings it is, if one is
				_armed[Fray.id(a[0])] = true
		"burst":
			burst(a[0], a[1], a[2], a[3], a[4], a[5] if a.size() > 5 else null)
		"shake":
			shake(a[0])
		"freeze":
			freeze(a[0])
		"slam":
			burst(a[0], a[1], "#6d5a48", 14, 120)
			shake(4)
			slams.append({x = a[0], y = a[1], r = a[2], at = Fray.R.t})


# Whoever is struck will be knocked back a touch, and sparks fly.
func _hit(o: Dictionary, from: Variant, col: String, big: Variant) -> void:
	var known: bool = from is Dictionary and from.get("x") != null
	last_way = atan2(o.y - from.y, o.x - from.x) if known else randf() * 7
	var h := {o = o, by = from, big = Fray.yes(big), a = last_way, hp = o.hp, sparks = [], glint = {}, x = o.x, y = o.y}
	_told.append(h)
	# (scenes/effects/ may have sparks of its own for it)
	if Effects.lines("a:big" if h.big else "a:hit", "hit") != null:
		return
	burst(o.x, o.y - 6, "#ffd9a0", 4 if big else 2, 170 if big else 120, last_way)
	burst(o.x, o.y - 6, col, 6 if big else 3, 110 if big else 70, last_way)
	h.glint = {x = o.x, y = o.y, big = h.big, a = last_way if known else 0.6}


# A blow is seen to land.
func _struck(h: Dictionary, held_back := false, slash := false) -> void:
	var o: Dictionary = h.o
	var b := {big = h.big, at = _clock}
	if _blows.get(o.get("vid"), {}).get("fell") != null and o.dead:
		b.fell = _blows[o.vid].fell
	if held_back:
		b.lit = _clock
	if slash:
		b.swept = _clock
		b.from = Vector2(h.x, h.y)
	_blows[Fray.id(o)] = b
	_flinch(o, h)
	o.kbAt = Fray.R.t
	o.kbA = h.a
	if o.dead and not b.has("fell") and not waits(o):
		b.fell = _clock
	for p: Dictionary in h.sparks:
		if slash:
			p.c = EMBER  # (as the trail, not the yellow-green of the mark it stands in for)
		_fly(p)
	if h.big and (o.get("c") or o.get("boss")):
		shake(2.5)
	if h.glint:
		if glints.size() >= 16:
			glints.pop_front()
		h.glint.at = Fray.R.t
		glints.append(h.glint)


## A spray of sparks, mostly away from the blow when a direction is given.
func burst(x: float, y: float, col: String, n: int, speed: float, way: Variant = null) -> void:
	# (Those of whoever was struck just now fly as the blow is seen to land.)
	var of: Dictionary = _told[-1] if _told and Vector2(_told[-1].x - x, _told[-1].y - y).length() < 60 else {}
	for i in n:
		var a: float = randf() * 7 if way == null else way + (randf() - 0.5) * 1.8
		var v := speed * (0.4 + randf() * 0.8)
		var p := {x = x, y = y, vx = cos(a) * v, vy = sin(a) * v - 20, t = 0.0, life = 0.2 + randf() * 0.3, c = Pen.hue(col), s = 2 + randf() * 2.5}
		if of:
			of.sparks.append(p)
		else:
			_fly(p)


func _fly(p: Dictionary) -> void:
	if parts.size() >= 240:
		parts.pop_front()
	parts.append(p)


func shake(v: float) -> void:
	if v > _shake:
		_shake = v
		_swung = 0
		_way = randf() * 7


## The fight is to stand still for so many seconds.
func freeze(secs: float) -> void:
	_hold = maxf(_hold, minf(0.08, secs))


## What u struck since the last picture is on its way, and there in so many seconds: until it lands nothing shows on them,
## and the fight goes on. {}: nobody was struck. slash: whoever asks says when, with land().
func sent(u: Dictionary, secs: float, slash := false) -> Dictionary:
	var by_u := func(h: Dictionary) -> bool: return h.by is Dictionary and is_same(h.by, u)
	var hits := _told.filter(by_u)
	if not hits:
		return {}
	_told = _told.filter(func(h: Dictionary) -> bool: return not by_u.call(h))
	if slash:
		_hold = 0
	var b := {by = u, hits = hits, secs = secs, left = secs, slash = slash, noises = [], born = Engine.get_process_frames()}
	_coming.append(b)
	return b


## How long a blow of u is on its way.
static func takes(u: Dictionary) -> float:
	return (FLIES if shoots(u) else HITS) / maxf(1, Fray.num(Fray.R, "speed", 1))


## Whether u strikes from afar.
static func shoots(u: Dictionary) -> bool:
	return Fray.num(u, "rng") > 0 or u.get("beh") in ["ranged", "healer"] or Fray.yes(u.get("rw"))


## Something to be heard of a blow by whoever (null: that which felled somebody): as it is seen to land.
func noise(on: Variant, by: Variant, play: Callable) -> void:
	_noises.append([on, by, play])


## Champion u has just used a skill: one that an arm strikes with goes its way as an ordinary blow does, and they turn
## toward what it is for.
func uses(u: Dictionary, skill: String) -> void:
	if SkillMoves.strikes(skill):
		_armed[Fray.id(u)] = true
	if _armed.has(Fray.id(u)) and u.get("lgAt") == Fray.R.t:
		return
	var way: Variant = null
	for h in _told:
		if way == null and h.by is Dictionary and is_same(h.by, u):
			# (from where they stand now: a skill may have put them somewhere else)
			way = atan2(h.o.y - u.y, h.o.x - u.x)
			h.a = way
	if way == null:
		way = SkillMoves.toward(u, skill)
	if way != null:
		_turns[Fray.id(u)] = {at = Fray.R.t, a = way}


## Which way o has just struck, shot or used a skill (in the rules' angles), or null.
func faces(o: Dictionary) -> Variant:
	var turn: Dictionary = _turns.get(o.get("vid"), {})
	var struck := Fray.num(o, "lgAt", -9)
	if turn and turn.at > struck:
		return turn.a if Fray.t() - turn.at < 0.5 else null
	return o.lgA if Fray.t() - struck < 0.4 else null


## Once for every picture, when whoever has a move of their own has taken theirs (sent()): the blows of an arm go on their
## way, all else is seen at once.
func look() -> void:
	for h in _told.duplicate():
		if h.by is Dictionary and _armed.has(h.by.get("vid")):
			sent(h.by, takes(h.by))
	for h in _told:
		_struck(h)
	_told.clear()
	_armed.clear()
	_find_words()
	for n in _noises:
		var its := _blow(n[0], n[1])
		if its:
			its.noises.append(n[2])
		else:
			n[2].call()
	_noises.clear()
	for f: Dictionary in Fray.R.fx:
		if f.k in ["slash", "claw"] and not f.has("met"):
			f.met = true
			marks.append({f = f, all = f.t, t = f.t + HITS})
	if not Fray.moves:
		marks.clear()
		while _coming:
			land(_coming[0])


# The last blow that is on its way to o from there (on: null, to anybody it felled).
func _blow(on: Variant, by: Variant) -> Dictionary:
	for i in range(_coming.size() - 1, -1, -1):
		var b := _coming[i]
		if (by == null or is_same(b.by, by)) and b.hits.any(func(h: Dictionary) -> bool: return is_same(h.o, on) if on != null else h.o.dead and h.o.has("c")):
			return b
	return {}


# The rules do not say whose a number is: those of a blow that has just gone on its way hang over whom it strikes.
func _find_words() -> void:
	if not Fray.R.txt:
		_texts.clear()
		return
	for t: Dictionary in Fray.R.txt:
		if t.has("vid"):
			continue
		Fray.id(t)
		var how := 24.0
		for b in _coming:
			if b.born == Engine.get_process_frames() and not String(t.s).begins_with("+"):
				for h: Dictionary in b.hits:
					var far := Vector2(t.x - h.x, t.y + 18 - h.y).length()
					if far < how:
						how = far
						_texts[t.vid] = b


## How much later than the rules said it a number shows; INF: not yet.
func late(t: Dictionary) -> float:
	var b: Dictionary = _texts.get(t.get("vid"), {})
	return 0.0 if b.is_empty() else (b.secs if b.has("landed") else INF)


## Whether a blow that struck o has not landed on it yet.
func waits(o: Dictionary) -> bool:
	return not _first(o).is_empty()


# The next blow to land on o, as in _told, or {}.
func _first(o: Dictionary) -> Dictionary:
	for b in _coming:
		for h: Dictionary in b.hits:
			if is_same(h.o, o):
				return h
	return {}


## How long the blow that struck o just now is on its way (0: it was seen at once).
func due(o: Dictionary, by: Variant) -> float:
	var b := _blow(o, by) if by != null else {}
	return b.secs if b and b.born == Engine.get_process_frames() else 0.0


## Whether o is down, as far as anybody can see.
func down(o: Dictionary) -> bool:
	return o.dead and not waits(o)


## What o has left, as far as anybody can see.
func health(o: Dictionary) -> float:
	var h := _first(o)
	return h.hp if h else o.hp


## Those who have fallen, but nobody can see it yet.
func falling() -> Array[Dictionary]:
	var out: Array[Dictionary] = []
	for b in _coming:
		for h: Dictionary in b.hits:
			if h.o.dead and not h.o.has("c") and not out.any(func(o: Dictionary) -> bool: return is_same(o, h.o)):
				out.append(h.o)
	return out


## The blow lands.
func land(b: Dictionary) -> void:
	if b.is_empty() or b.has("landed"):
		return
	b.landed = true
	_coming = _coming.filter(func(c: Dictionary) -> bool: return not is_same(c, b))
	for h: Dictionary in b.hits:
		_struck(h, true, b.slash)
	for n: Callable in b.noises:
		if n.is_valid():
			n.call()


## How far o reels back from a slash, 0 to 1.
func reels(o: Dictionary) -> float:
	var q: float = (_clock - _blows.get(o.get("vid"), {}).get("swept", -9.0)) / Sweep.REELS
	return (1 - q) * (1 - q) if q >= 0 and q < 1 and Fray.moves else 0.0


## A heavy blow lands: whether the fight stands still for this picture, dt seconds long, while the view goes on.
## Whoever moves the fight on asks once a picture, before it does.
func held(dt: float) -> bool:
	_asked = true
	still = _hold > 0 and Fray.moves
	_hold = _hold - dt if still else 0.0
	return still


## The camera's nudge: one push that swings back and settles, never a rattle.
func jolt() -> Vector2:
	return Vector2.from_angle(_way) * _shake * cos(_swung * 34) if _shake >= 0.1 and Fray.moves else Vector2.ZERO


## Where to draw o, from where it stands: its lunge and how it is knocked back.
func offset(o: Dictionary) -> Vector2:
	if not Fray.moves:
		return Vector2.ZERO
	var out := Vector2.ZERO
	var p := (Fray.t() - Fray.num(o, "lgAt", -9)) / 0.2
	if p >= 0 and p < 1:
		out += Vector2.from_angle(o.lgA) * sin(p * PI) * 6
	var blow: Dictionary = _blows.get(o.get("vid"), {})
	# (The rules push it at once: it is seen to go once the blade is there.)
	var next := _first(o)
	if next and _blow(o, next.by).slash:
		out += Vector2(next.x - o.x, next.y - o.y)
	elif blow.has("from"):
		var late: float = 1 - Fray.unit((_clock - blow.swept) / 0.1)
		out += (blow.from - Vector2(o.x, o.y)) * late * late
	if o.dead and not next:
		# Thrown back by the blow that killed it, and there it lies.
		var f := Fray.unit((_clock - blow.fell) / 0.35) if blow.has("fell") else 0.0
		return out + Vector2.from_angle(Fray.num(o, "kbA")) * 11 * (1 - pow(1 - f, 3))
	var big: bool = blow.get("big", false)
	var q: float = (_clock - blow.get("at", -9.0)) / (0.2 if big else 0.15)
	if q >= 0 and q < 1:
		out += Vector2.from_angle(o.kbA) * (1 - q) * (6.0 if big else 3.5)
	return out + Vector2.from_angle(Fray.num(o, "kbA")) * 7 * reels(o)


# Whoever is struck again and again takes no notice of most of it, and less each time.
func _flinch(o: Dictionary, h: Dictionary) -> void:
	var last: Dictionary = _flinches.get(o.vid, {at = -9.0, heavy = false, struck = -9.0})
	var calm: float = _clock - last.struck
	last.struck = _clock
	if _clock - last.at >= FLINCH.rest or (h.big and not last.heavy):
		var much: float = FLINCH.much[1] if h.big else FLINCH.much[0] * clampf(0.35 + calm * 0.65, 0, 1)
		_flinches[o.vid] = {at = _clock, heavy = h.big, a = h.a, much = much, struck = _clock}


## How far o flinches now, to 1 and a touch back past where they stood; 0: not at all. Which way: flinch_way().
func flinch(o: Dictionary) -> float:
	var its: Dictionary = _flinches.get(o.get("vid"), {})
	if not its.has("a") or not Fray.moves or o.dead:
		return 0.0
	var t: float = _clock - its.at
	var secs: float = FLINCH.secs[1 if its.heavy else 0]
	if t < 0 or t >= secs:
		return 0.0
	if t < FLINCH.there:
		return its.much * sin(PI / 2 * t / FLINCH.there)
	# (Seen for a moment, once the flash is off them; then back, a touch past where they stood, and still.)
	var back: float = FLINCH.there + FLINCH.stays
	var q := maxf(0, (t - back) / (secs - back))
	return its.much * (1 - q) * (1 - q) * cos(q * 2.6)


## Which way the blow went they flinch at, in the rules' angles.
func flinch_way(o: Dictionary) -> float:
	return _flinches[o.vid].a


## The blow that killed o: {a: which way it went, heavy}.
func fatal(o: Dictionary) -> Dictionary:
	var blow: Dictionary = _blows.get(o.get("vid"), {})
	return {a = Fray.num(o, "kbA"), heavy = blow.get("big", false) or blow.has("swept")}


## How strongly a figure lights up as it is struck, 0 to 1.
func flash(o: Dictionary) -> float:
	var blow: Dictionary = _blows.get(o.get("vid"), {})
	if blow.has("lit") and (_clock - blow.lit) < 0.1 and Fray.moves:
		return 1 - Fray.unit(((_clock - blow.lit) - 0.025) / 0.075)
	if waits(o):
		return 0.0
	return 0.0 if o.dead or not Fray.moves else Fray.unit((Fray.num(o, "hitT") - 0.04) * 6)


## Whether nobody moves in this picture.
func stands() -> bool:
	still = still and _asked
	_asked = false
	return still


## dt: how far the fight goes on; real: how long this picture is.
func tick(dt: float, real: float) -> void:
	_clock += dt
	for m in marks:
		m.t -= dt
	if marks:
		marks = marks.filter(func(m: Dictionary) -> bool: return m.t > 0)
	for b in _coming:
		if not b.slash:
			b.left -= dt
			if b.left <= 0.001:
				land(b)
	_shake *= pow(0.0004, real)
	_swung += real
	var slow := pow(0.05, dt)
	for p in parts:
		p.t += dt
		p.x += p.vx * dt
		p.y += p.vy * dt
		p.vx *= slow
		p.vy = p.vy * slow + 160 * dt
	if parts:
		parts = parts.filter(func(p: Dictionary) -> bool: return p.t < p.life)
