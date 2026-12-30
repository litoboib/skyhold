## The effects of skills: small pictures at the caster (cast), on the way (flight) and where it lands (hit), as the
## table effects.json says (README.md here tells how to add one). The rules know nothing of them: which skill was used
## is told by the name it puts over its champion's head, and the marks today's game draws ("fx") say where. A mark that
## an effect stands in for gets the field `own`, and is then not drawn.
class_name Effects
extends Node3D

const TABLE := "res://scenes/effects/effects.json"
const ART := "res://scenes/effects/art/"
const MOST := 128  ## so many small pictures at once; more push out the oldest
const LINE := 16  ## so many from one line of the table
const LONG := 1.5  ## no small picture stays longer (seconds), but for what "stays" or is worn
const LARGE := 7.0  ## nor is one larger (metres; a champion stands 1.4 high)
const FULL := 60.0  ## once all of them are so large together (square metres), the soft ones stay away,
const CROWD := 35.0  ## and once those of other skills are, the rest are fewer and smaller too
const SOFT := ["glow", "smoke", "shaft", "shout"]
const LESS := {medium = 0.75, low = 0.5}  ## where the quality is lower: so many of each, so much of FULL and CROWD and MOST
const CIRCLES := ["arcane", "sun", "pact", "banner"]  ## these, on Low, only small ones at whom a skill reaches, and what stays or is worn
const SPELLS := ["#ff7b22", "#4fb3ff", "#b08a5a", "#bfe8d0", "#ffe14d"]  ## the colours of the five elements' bolts
const ELEMENTS := {fire = "a:ember", water = "a:frost", earth = "a:stone", wind = "a:gust", lightning = "a:spark"}
const PLAYS := {fire = 13.0, bolt = 22.0, hand = 2.5}  ## the pictures of the sheet that move, and how many a second
## Whose skill each mark on the ground is (f.as). The enhancers' and sabotagers' bear the skill's own name.
const MARKS := {
	cleave = "d:cleave", volley = "d:volley", rend = "d:bleed", taunt = "t:taunt", spin = "d:whirl", rush = "d:charge",
	grit = "d:grit", finish = "d:finish", pin = "d:pin", line = "d:longshot", rain = "d:barrage", burn = "m:Fireball",
	hands = "d:gravehands", blink = "d:blink", repel = "d:repel", raise = "d:raise", bones = "d:boneburst",
	touch = "d:withertouch", cleanse = "h:cleanse",
}
const PUFFS := ["d:vanish", "d:shadowstep", "d:clone"]  ## what leaves a puff of its own
## What a champion wears while something works on them: the skill, by the rules' word for how much is left.
const WORN := {bubT = "b:bubble", grit = "d:grit", sh = "s:Vigor"}
const BLOWS := {shield = "g:cleave", chief = "g:cleave", troll = "g:fist"}
## What gathers round whoever is still at it: a healer who prays, a shaman who chants, a boss about to strike.
const GATHERS := ["h:prayer", "g:chanting", "g:gather"]


## One small picture in the air.
class Bit:
	var line: Dictionary
	var age := 0.0
	var life := 1.0
	var from := Vector3.ZERO
	var till := Vector3.ZERO
	var flies := false
	var lands := 0.0  # it falls, and is down after so many seconds
	var way := Vector3.ZERO
	var fall := 0.0
	var size := 1.0
	var grown := 1.0
	var turn := 0.0
	var spin := 0.0
	var hue := Color.WHITE
	var ends := Color.WHITE
	var changes := false
	var frame := 0
	var who: Variant = null
	var hand: Variant = null  # at the end of what this one holds
	var holds := false  # it stays: there in a moment, gone in a moment
	var bed := {}  # what it comes from again and again: {at, reach, who, hue, until}
	var crowd: Flock
	var place := Rect2(0, 0, 1, 1)
	var tall := 1.0
	var of := ""  # the skill
	var full := Vector2.ONE  # how much of its place it fills,
	var beside := Vector2.ZERO  # how far the middle of that is from the middle of the place,
	var cut := Vector2.ZERO  # and what of its corners and its middle is empty: as effects.gdshader has it
	var frames := 1
	var plays := 0.0
	var solid := 1.0  # how much it covers what is behind it
	var hot := 1.0  # how white its light is where it is strongest


## All that is drawn in one go: the pictures of our sheet, on the ground or in the air, or those of a file of its own.
class Flock:
	var mesh := MultiMesh.new()
	var node := MultiMeshInstance3D.new()
	var buffer := PackedFloat32Array()
	var n := 0

	func put(right: Vector3, up: Vector3, how: Vector3, at: Vector3, c: Color, part: Rect2) -> void:
		var i := n * 20
		n += 1
		buffer[i] = right.x
		buffer[i + 1] = up.x
		buffer[i + 2] = how.x
		buffer[i + 3] = at.x
		buffer[i + 4] = right.y
		buffer[i + 5] = up.y
		buffer[i + 6] = how.y
		buffer[i + 7] = at.y
		buffer[i + 8] = right.z
		buffer[i + 9] = up.z
		buffer[i + 10] = how.z
		buffer[i + 11] = at.z
		buffer[i + 12] = c.r
		buffer[i + 13] = c.g
		buffer[i + 14] = c.b
		buffer[i + 15] = c.a
		buffer[i + 16] = part.position.x
		buffer[i + 17] = part.position.y
		buffer[i + 18] = part.size.x
		buffer[i + 19] = part.size.y


static var on := true  ## the trial's Effects button
static var _table := {}
static var _ids := {}  # by name
static var _sheet := {}  # where each picture stands on the sheet: x, y, how wide and high one is, how many, and how to trim it
static var _kept: Texture2D

var alive: Array[Bit] = []
var _of := ""  # the skill that is being sown
var _moment := ""  # and which moment of it
var _battle: BattleView
var _crowds := {}  # by picture and kind
var _wears := {}  # what is worn now, by who and what: {who, word, bits}
var _blows: Array[Dictionary] = []  # ordinary blows of champions on their way: {who, at, left (s)}
var _laid: Array[Dictionary] = []  # the banners and snares that have been met
var _used := {}  # by Fray.id: the last skill each one used {id, at}
var _tags := {}
var _met := {}  # the marks met already, by identity
var _healer: Variant = null
var _hits: Array[Array] = []
var _tips := {}  # in this picture, by Fray.id
var _tips_were := {}  # and in the one before
var _slams: Array[Dictionary] = []
var _unseen := 2  # so many pictures more in which every kind is drawn once, too small to see


func _init(of: BattleView) -> void:
	_battle = of
	# Every picture and shader is made now, and drawn once as the battle opens: a phone stands still a moment for each
	# that it meets for the first time, and that was in the middle of a fight.
	for moments: Dictionary in table().values():
		for all: Variant in moments.values():
			if all is Array:
				for l: Dictionary in all:
					_crowd(l)


static func table() -> Dictionary:
	if _table.is_empty():
		_table = JSON.parse_string(FileAccess.get_file_as_string(TABLE))
		for id: String in _table:
			_ids[_table[id].name] = id
	return _table


## The sheet of pictures, held on to: reading it again took as long as all else that a battle opens with.
static func sheet() -> Texture2D:
	if not _kept:
		_kept = load(ART + "sheet.png")
	return _kept


## The lines of a skill's moment. Nothing written: null, today's marks stay. "none": an empty list.
static func lines(id: String, moment: String) -> Variant:
	if not on or not Fray.moves or not table().has(id):
		return null
	var v: Variant = table()[id].get(moment)
	return [] if v is String and v == "none" else v


## Plays a moment of a skill: at a spot of the level (to: where it goes), reach: how far the skill reaches, in the
## rules' measure. False if the table has nothing for it.
func play(id: String, moment: String, at: Vector2, to := Vector2.INF, reach := 0.0, who: Variant = null, hue := "", time := 0.25) -> bool:
	var all: Variant = lines(id, moment)
	if all == null:
		return false
	_of = id
	_moment = moment
	for l: Dictionary in all:
		_sow(l, at, to, reach, who, hue, time if moment in ["flight", "stays"] else 0.0, moment == "stays")
	return true


# time: how long it flies, or stays (stays); 0: as the line says.
func _sow(l: Dictionary, at: Vector2, to: Vector2, reach: float, who: Variant, hue: String, time: float, stays := false) -> Array[Bit]:
	var out: Array[Bit] = []
	var level := Quality.level()
	var share: float = LESS.get(level, 1.0)
	# (What stays is not held back by a crowded moment: it would be thin for as long as it is there.)
	var there := _others(l) / CROWD / share if not stays else 0.0
	var much := there > 1
	# (One burnt ground is enough then, and cracks only where there is not too much else.)
	if much and l.picture == "scorch" and alive.any(func(b: Bit) -> bool: return b.line.picture == "scorch"):
		return out
	if there > 2 and l.picture == "crack":
		return out
	if not stays:
		# (On Low, whom a heal reaches still shows: a small circle or shaft at them stays.)
		var small: bool = _moment != "cast" and float(l.get("size", 9)) <= 2
		if l.picture in SOFT and not l.get("held") and (much or _covered() > FULL * share or (level == "low" and not (small and l.picture == "shaft"))):
			return out
		if level == "low" and l.picture in CIRCLES and not small:
			return out
	if share < 1 and l.picture == "glow" and l.get("lies"):
		return out
	if much:
		share *= 0.7 if there < 2 else 0.5
	if l.get("held") is String and l.held == "edge":  # (a ribbon has every piece)
		share = 1.0
	for i in clampi(int(l.get("count", 1)), 1, LINE):
		if i and floori(i * share) == floori((i - 1) * share):
			continue
		var b := _bit(l, i, at, to, reach, who, hue, time, stays)
		if much and b.size > 1 and not l.has("reach"):
			b.size *= 0.7 if there < 2 else 0.5
		out.append(b)
		if stays and l.has("again"):
			b.bed = {at = at, reach = reach, who = who, hue = hue, left = time - b.age}
	alive.append_array(out)
	# (The oldest make room, but for what still works.)
	var over := alive.size() - int(MOST * LESS.get(level, 1.0))
	if over > 0:
		var kept: Array[Bit] = []
		for b in alive:
			if over > 0 and not b.holds:
				over -= 1
			else:
				kept.append(b)
		alive = kept
	return out


# How large all of them are together, in square metres: what a phone has to paint over and over.
func _covered() -> float:
	var all := 0.0
	for b in alive:
		var wide := b.size * maxf(1, b.grown)
		all += wide * wide * b.tall
	return all


# How large those of other skills are than the one line l is of, which is being sown. (Is the same line there already,
# somebody else has just used the same skill: then all count.)
func _others(l: Dictionary) -> float:
	var same := 0.0
	var other := 0.0
	var again := false
	for b in alive:
		var wide := b.size * maxf(1, b.grown)
		if b.of == _of:
			same += wide * wide * b.tall
			again = again or is_same(b.line, l)
		else:
			other += wide * wide * b.tall
	return other + (same if again else 0.0)


# The i-th small picture of a line.
func _bit(l: Dictionary, i: int, at: Vector2, to: Vector2, reach: float, who: Variant, hue: String, time: float, stays: bool) -> Bit:
	var b := Bit.new()
	var up := Vector3(0, float(l.get("height", 0.0 if l.get("lies") else 0.75)), 0)
	var toward := atan2(to.y - at.y, to.x - at.x) if to != Vector2.INF else 0.0
	var front := Vector3(cos(toward), 0, sin(toward)) * float(l.get("ahead", 0))
	var here := Vector3(at.x, 0, at.y) * Fray.S + up + front
	# (What flies comes from the staff, the wand or the bow.)
	var hand: Variant = who if who and (l.get("held") or (time and not stays)) else null
	if hand and time and not stays:
		var tip := _tip(hand)
		here = tip if tip != Vector3.INF else here
	var there := here if to == Vector2.INF else Vector3(to.x, 0, to.y) * Fray.S + up
	var n := clampi(int(l.get("count", 1)), 1, LINE)
	var spread := float(l.get("spread", 0))
	b.line = l
	b.of = _of
	_dress(b, l)
	b.age = -float(l.get("wait", 0)) - float(l.get("apart", 0)) * i
	b.life = minf(LONG, float(l.get("time", 0.4 if stays or not time else time)))
	if stays and not l.has("again"):
		b.holds = true
		b.life = time + b.age
	var a := TAU * (i + randf()) / n if not l.has("cone") else toward + (randf() - 0.5) * TAU * float(l.cone)
	var side := Vector3(cos(a), 0, sin(a))
	b.from = here + side * spread * randf() + Vector3(0, spread * randf() * 0.5, 0)
	if l.has("over"):  # (scattered over all that the skill reaches, or round its rim)
		b.from += side * reach * Fray.S * float(l.over) * (1.0 if l.get("rim") else sqrt(randf()))
	if hand and (l.get("held") or l.get("stretch")):
		b.hand = hand
	if time and not stays:
		b.flies = not l.get("stretch") and not l.get("along")
		b.till = there
		b.life = time if b.flies else b.life
		if l.get("along"):
			b.from += (there - here) * (i + 0.5) / n
			b.age -= time * (i + 0.5) / n
	b.way = side * float(l.get("speed", 0)) * randf_range(0.6, 1.2) + Vector3(0, float(l.get("rise", 0)) * randf_range(0.7, 1.2), 0)
	b.fall = float(l.get("fall", 0))
	if l.has("lands"):  # (from high up and a little from the left)
		b.till = b.from - up
		b.from += Vector3(-0.35 * up.y, 0, 0)
		b.lands = float(l.lands)
	b.size = minf(LARGE, reach * Fray.S * 2 * float(l.get("reach", 1)) if l.has("reach") and reach else float(l.get("size", 0.5))) * (1.0 if n == 1 else randf_range(0.7, 1.15))
	if b.size > 1.8 and not l.has("reach"):
		b.size *= lerpf(1, LESS.get(Quality.level(), 1.0), 0.5)
	# (A wave runs out no further than that, and less far where much is going on or the quality is lower.)
	b.grown = float(l.get("grow", 1))
	if b.size * b.grown > 3.5:
		var most: float = LARGE * LESS.get(Quality.level(), 1.0) * (0.5 if _others(l) > CROWD else 1.1)
		b.grown = minf(b.grown, maxf(1 if b.grown >= 1 else b.grown, most / b.size))
	b.spin = float(l.get("spin", 0)) * TAU
	b.turn = float(l.get("lean", 0)) * TAU
	match l.get("turn", ""):
		"way":
			b.turn += toward
		"sip":  # (from the mouth of who drinks, its bottom up)
			b.turn += atan2(sin(toward) * 0.5 - 0.6, cos(toward))
		"out":
			b.turn += a
		"any":
			b.turn += randf() * TAU
	b.hue = Pen.hue(hue if hue and l.get("color") == "skill" else ("#ffffff" if l.get("color", "skill") == "skill" else l.color))
	b.hue.a *= float(l.get("strong", 1))
	b.changes = l.has("till")
	if b.changes:
		b.ends = Color(Pen.hue(l.till), b.hue.a)
	b.frame = i + (randi() % 8 if b.plays else 0)
	b.who = who if l.get("follows") else null
	if l.get("springs"):
		b.from.y = up.y
	if b.who:
		b.from -= Vector3(who.x, 0, who.y) * Fray.S
	return b


# ---------- what the rules tell ----------
func heard(kind: String, a: Array) -> void:
	if not Fray.moves:  # (nothing of this shows with Animations off, and fx.gd says no kbA)
		return
	if kind == "hit":
		var o: Dictionary = a[0]
		var at := Vector2(o.x, o.y)
		_hits.append([o, "a:big" if Fray.yes(a[3]) else "a:hit", at, at + Vector2.from_angle(_battle.fx.last_way) * 20, a[2], a[1]])
	elif kind == "restore":
		_healer = a[0]
	elif kind == "slam":
		_slams.append({id = "g:blow", at = Vector2(a[0], a[1]), r = a[2]})
	elif kind == "burst" and a[3] >= 20 and _slams:
		_slams[-1].id = "g:fuse"


## The skill champion u used last: {id, at (of the battle's clock)}, or {}.
func used(u: Dictionary) -> Dictionary:
	return _used.get(u.get("vid"), {})


## A champion has gathered what lay on the ground (gear, or crystals): it sparkles as it comes into their hands.
func taken(u: Dictionary, gear: bool) -> void:
	_after(Loot.FLY, play.bind("a:take", "hit", Vector2(u.x, u.y), Vector2.INF, 0.0, u, "#ffd98a" if gear else "#9fe9ff"))


## Once for every picture, before anything is drawn: who has just used what, by the name over their head: [[who, skill]].
func look() -> Array[Array]:
	var out: Array[Array] = []
	if not on or not Fray.moves:
		return out
	for u: Dictionary in Fray.R.units:
		var id := Fray.id(u)
		var left := Fray.num(u, "tagT")
		var tag := String(u.get("tag", "")) if left > 0 else ""
		var was: Array = _tags.get(id, ["", 0.0])
		_tags[id] = [tag, left]
		if not tag or (tag == was[0] and left <= was[1]):
			continue
		var name := tag.trim_suffix("!")
		var skill: String = _ids.get(name, "")
		if not skill:
			for n: String in _ids:
				if name.ends_with(" " + n):
					skill = _ids[n]
		if not skill:
			continue
		_used[id] = {id = skill, at = Fray.R.t}
		out.append([u, skill])
		# (the slash's own mark says which way it goes)
		if skill != "c:sweep":
			var at := Vector2(u.x, u.y)
			var way: Variant = SkillMoves.toward(u, skill) if not skill.begins_with("p:") else _battle.fighters.left_of(u)
			play(skill, "cast", at, at + Vector2.from_angle(way if way != null else Fray.num(u, "face")) * 20, 0, u)
	return out


func _near(list: Array, at: Vector2) -> Variant:
	for o: Dictionary in list:
		if not o.dead and absf(o.x - at.x) < 14 and absf(o.y - at.y) < 14:
			return o
	return null


# What the ordinary blow of a monster looks like that has just struck somebody here, and where it goes: a blade's, a
# fist's, or claws.
func _striker(at: Vector2) -> Array:
	for g in Fray.up:
		var way := Vector2(at.x - g.x, at.y - g.y)
		if Fray.R.t - Fray.num(g, "lgAt", -9) < 0.05 and absf(angle_difference(way.angle(), Fray.num(g, "lgA"))) < 0.1:
			var id: String = BLOWS.get(Fray.kind_of(g).get("trick", ""), "")
			return [id if id else "g:claw", at + way.normalized() * 20]
	return ["g:claw", Vector2.INF]


# The champion who has struck somebody at this spot just now, if it was one.
func _slasher(at: Vector2) -> Variant:
	var best: Variant = null
	var near := 60.0
	for u: Dictionary in Fray.R.units:
		var far := at.distance_to(Vector2(u.x, u.y))
		if not u.dead and Fray.R.t - Fray.num(u, "lgAt", -9) < 0.05 and far < near:
			best = u
			near = far
	return best


# Those blows of champions that are at their mark now.
func _strike(dt: float) -> void:
	for b in _blows.duplicate():
		b.left -= dt
		if b.left > 0:
			continue
		_blows.erase(b)
		var f: Fighter = _battle.fighters.body(b.who)
		var from := Vector2(b.who.x, b.who.y)
		var mark: String = f.blow()[1] if f and Fray.R.t - used(b.who).get("at", -9.0) > 0.3 else "a:slash"
		if mark in ["a:slash", "a:back"]:
			play(mark, "hit", from, b.at)
		else:
			play(mark, "hit", b.at, b.at * 2 - from)


# The skill used just now whose name begins so (by u, or by anyone).
func _just(begins: String, within: float, u: Variant = null) -> String:
	var best := ""
	var when := -INF
	for id: Variant in _used:
		var s: Dictionary = _used[id]
		if s.id.begins_with(begins) and Fray.R.t - s.at <= within and s.at > when and (u == null or id == Fray.id(u)):
			best = s.id
			when = s.at
	return best


## A champion's ordinary shot, by what they are.
static func shot(u: Dictionary) -> String:
	if u.c.get("cls") == "Mage":
		return ELEMENTS.get(u.c.get("el"), "a:bolt")
	if u.c.get("cls") == "Necromancer":
		return "a:soul"
	return {healer = "a:light", enhancer = "a:note", sabotager = "a:thorn"}.get(u.c.role, "a:bolt")


func _new(f: Dictionary) -> void:
	var at := Vector2(f.x, f.y)
	var to := Vector2(f.x2, f.y2) if f.get("x2") != null else Vector2.INF
	var id := ""
	var moment := "hit"
	var u: Variant = _near(Fray.R.units, at)
	match f.k:
		"sweep":
			# (the trail itself: scenes/battle/sweep.gd)
			f.own = play("c:sweep", "cast", at, at + Vector2.from_angle(f.a) * 20, f.r, u) or f.get("own", false)
			return
		"bolt":
			moment = "flight"
			if _just("p:firebomb", 0.1, u):  # (a flask thrown: it bursts where it lands)
				f.own = play("p:firebomb", "flight", at, to, 0, u, "", Fx.FLIES)
				return
			if f.get("col") in SPELLS:
				id = _just("m:", 0.2)
			if not id:
				id = shot(u) if u else "g:bolt"
			if id[0] in ["a", "g"]:
				play(id, "cast", at, to, 0, u, f.get("col", ""))
				_soon(id, to, f)
		"arrow":
			moment = "flight"
			id = "a:arrow" if u else ("g:aim" if Fray.num(f, "n") == 3 else "g:arrow")
			if id == "g:aim":
				play(id, "cast", at, to)
			_soon(id, to, f)
		"slash":
			id = "a:slash"
			to = at + Vector2.from_angle(Fray.num(f, "a")) * 20
			var whose: Variant = _slasher(at)
			if whose:
				# (An arc is drawn about whoever strikes; the rest where it goes in. Only by then is it known which blow it is.)
				_blows.append({who = whose, at = at, left = Fx.HITS})
				f.own = true
				return
		"claw":
			var by := _striker(at)
			id = by[0]
			to = by[1]
		"beam":
			moment = "flight"
			id = _just("h:", 5, _healer)
		"heal":
			# (What a potion gives has a light of its own.)
			if _just("p:", 0.1, _near(Fray.R.units, at)):
				f.own = true
				f.shines = "#ff7a5a"
				return
			id = _just("h:", 5, _healer) if _healer else ""
			u = _near(Fray.R.units, at)
		"puff":
			id = _just("d:", 0.1)
			if id in PUFFS:
				f.own = play(id, "puff", at)
			return
		"ring":
			if MARKS.has(f.get("as")):
				_mark(f, MARKS[f["as"]], at, to)
				return
			elif GroundMarks.CAST.has(f.get("as")):
				_mark(f, "s:" + f["as"], at, to)
				return
			elif f.get("col") == "#ff7b22" and _just("p:firebomb", 0.1):
				f.own = _after(Fx.FLIES, play.bind("p:firebomb", "hit", at, Vector2.INF, f.r))
				return
			elif f.get("col") == "#8fd8ff":
				id = "b:bubble"
			elif f.get("col") == "#ffe9a8":
				_mark(f, "k:bash", at, to)
				return
			elif f.get("col") == "#9fc4ff" and _just("s:Vigor", 0.1):
				id = "s:Vigor"
				moment = "friend"
			elif f.get("col") == "#7dffa8" and _healer:
				# (A prayer for all: its light runs out from the healer. For one: it stands in for the ring.)
				id = _just("h:", 5, _healer)
				f.own = lines(id, "hit") != null
				if f.r > 30:
					f.own = play(id, "wide", at, Vector2.INF, f.r, u) or f.own
				return
			elif f.get("as") == "spell":
				id = _just("m:", 0.6)
			elif f.get("col") == "#ffb060":
				id = "g:snare"
			elif f.get("col") == "#ff5a4a":
				id = "g:chant"
				moment = "cast"
			elif u and _just("", 0.1, u):
				id = _just("", 0.1, u)
				moment = "cast"
				# (played already, as its name came up: it only stands in for the ring)
				f.own = lines(id, "cast") != null
				return
	if id:
		# (An arrow or a bolt is there when it is seen to strike; a slash or a claw shows then too.)
		var secs: float = Fx.FLIES if f.k in ["bolt", "arrow"] else f.t
		f.own = _after(Fx.HITS if f.k in ["slash", "claw"] else 0.0, play.bind(id, moment, at, to, Fray.num(f, "r"), u, f.col if f.get("col") else "", secs))


# The mark of a skill of champions: where it strikes ("hit"), what lies there for as long as it works ("stays"), and what
# goes from one spot to another ("flight").
func _mark(f: Dictionary, id: String, at: Vector2, to: Vector2) -> void:
	var r := Fray.num(f, "r")
	var on_whom: Variant = f.get("on") if f.get("on") else _near(Fray.R.units, at)
	var hue: String = f.col if f.get("col") else ""
	# (The arrows of a Volley take that long to come down.)
	var wait: float = Fx.HITS if (SkillMoves.strikes(id) and id != "d:volley") or id in ["k:bash", "d:bleed", "d:finish"] else 0.0
	var played := false
	match f["as"] if f.get("as") else "":
		"blink":
			played = play(id, "cast", at, to, r)
			at = to
		"rush":  # (told where they came from)
			played = play(id, "flight", to, at, r, null, hue, 0.12)
			to = at + (at - to)
		"line":
			played = play(id, "flight", at, to, r, null, hue, 0.2)
			at = to
	if f.get("full") and f.full >= 1:
		played = play(id, "stays", at, to, r, on_whom, hue, f.t) or played
	if Fray.yes(f.get("sure")):
		played = _after(wait, play.bind(id, "sure", at, to, r, on_whom, hue)) or played
	played = _after(wait, play.bind(id, "hit", at, to, r, on_whom, hue)) or played
	f.own = played


# What lies on the ground for a while, and what champions wear while it works on them.
func _lasting() -> void:
	for l: Dictionary in Fray.R.laid:
		if not _laid.any(func(had: Dictionary) -> bool: return is_same(had, l)):
			_laid.append(l)
			play("s:" + String(l.k), "stays", Vector2(l.x, l.y), Vector2.INF, l.r, null, "", l.end - Fray.R.t)
	if Fray.R.laid.is_empty():
		_laid.clear()
	for key: String in _wears.keys():
		var w: Dictionary = _wears[key]
		if w.who.dead or (gathers(w.who) != w.word if w.word in GATHERS else Fray.num(w.who, w.word) <= 0):
			for b: Bit in w.bits:
				b.life = minf(b.life, b.age + 0.3)
				b.bed = {}
			_wears.erase(key)
	for u: Dictionary in Fray.R.units:
		if u.dead:
			continue
		for word: String in WORN:
			if Fray.num(u, word) > 0:
				_wear(u, word, WORN[word])
		var id := gathers(u)
		if id:
			_wear(u, id, id)
	for g in Fray.up:
		var id := gathers(g)
		if id:
			_wear(g, id, id)


func _wear(who: Dictionary, word: String, id: String) -> void:
	var key := "%d %s" % [Fray.id(who), word]
	if _wears.has(key):
		return
	var all: Variant = lines(id, "worn")
	var bits: Array = []
	_of = id
	_moment = "worn"
	for l: Dictionary in all if all else []:
		bits += _sow(l, Vector2(who.x, who.y), Vector2.INF, 0, who, "", 1e6, true)
	_wears[key] = {who = who, word = word, bits = bits}


## Which of GATHERS there is round o now, or "".
static func gathers(o: Dictionary) -> String:
	if o.has("boss"):
		if Fray.yes(o.boss):
			return "g:gather" if o.get("windup") else ""
		return "g:chanting" if o.get("cast") else ""
	return "h:prayer" if o.get("cast") and o.get("beh") == "healer" else ""


## Whether what champion u wears for this word of the rules is drawn here (and so not on the floor).
static func wears(word: String) -> bool:
	return lines(WORN[word], "worn") != null


# What flies lands when it is there.
func _soon(id: String, to: Vector2, f: Dictionary) -> void:
	_later(id, to, Fx.FLIES, 0, null, f.col if f.get("col") else "")


func _later(id: String, to: Vector2, wait: float, reach: float, who: Variant, hue: String) -> void:
	_after(wait, play.bind(id, "hit", to, Vector2.INF, reach, who, hue))


# Plays it so many seconds from now. True if there is something to be played.
func _after(wait: float, what: Callable) -> bool:
	var had := {}
	for b in alive:
		had[b] = true
	if not what.call():
		return false
	if wait:
		for b in alive:
			if not had.has(b):
				b.age -= wait
	return true


## All of a skill for show, one moment after another: from champion u to a spot, or to whoever stands there.
func show_off(id: String, u: Dictionary, to: Vector2, reach := 0.0, who: Variant = null, hue := "") -> void:
	var at := Vector2(u.x, u.y)
	play(id, "cast", at, to, reach, u, hue)
	var there := 0.25 if play(id, "flight", at, to, reach, null, hue) else 0.0
	_later(id, to, there, reach, who, hue)


# ---------- every picture ----------
func step(dt: float) -> void:
	_strike(dt)
	_tips_were = _tips
	_tips = {}
	if on and Fray.moves:
		var here := {}
		for f: Dictionary in Fray.R.fx:
			# (A mark on somebody is a new one in every picture: known by whose it is, and by its time running down.)
			var key: Variant = "%s %d" % [f.get("as"), Fray.id(f.on)] if f.get("on") else Fray.id(f)
			var was: Dictionary = _met.get(key, {})
			if was and f.t <= was.t:
				if was.own:
					f.own = true
			else:
				_new(f)
			here[key] = {t = f.t, own = Fray.yes(f.get("own"))}
		_met = here
		for h in _hits:
			_after(_battle.fx.due(h[0], h[5]), play.bind(h[1], "hit", h[2], h[3], 0, null, h[4]))
		for s in _slams:
			play(s.id, "hit", s.at, Vector2.INF, s.r)
		_lasting()
	elif alive or _wears:
		alive.clear()
		_wears.clear()
	_slams.clear()
	_hits.clear()
	_healer = null
	for c: Flock in _crowds.values():
		c.n = 0
		if _unseen:
			c.buffer.fill(0)
			c.n = 1
	_unseen = maxi(0, _unseen - 1)
	if alive:
		var kept: Array[Bit] = []
		var eye := _battle.camera.global_basis
		for b in alive:
			b.age += dt
			if b.age >= b.life and b.bed:
				b = _anew(b)
			if b and b.age < b.life:
				kept.append(b)
		alive = kept
		# (Smoke first: before a fire it would turn it olive.)
		for smoke: bool in [true, false]:
			for b in alive:
				if b.age >= 0 and (b.solid >= 1 and b.hot <= 0) == smoke:
					_place(b, eye)
	for c: Flock in _crowds.values():
		c.node.visible = c.n > 0
		if c.n:
			c.mesh.buffer = c.buffer
			c.mesh.visible_instance_count = c.n


# Another one like it, somewhere else in the same bed, while that lasts. (Worn by somebody: their pictures are known.)
func _anew(b: Bit) -> Bit:
	var bed := b.bed
	bed.left -= b.life
	if bed.left < b.life * 0.5:
		return null
	var l := b.line
	var at: Vector2 = Vector2(bed.who.x, bed.who.y) if bed.who and l.get("follows") else bed.at
	var next := _bit(l, randi() % LINE, at, Vector2.INF, bed.reach, bed.who, bed.hue, 1, true)
	next.age = -randf() * float(l.again)
	next.bed = bed
	for w: Dictionary in _wears.values():
		var i: int = w.bits.find(b)
		if i >= 0:
			w.bits[i] = next
	return next


func _place(b: Bit, eye: Basis) -> void:
	var c := b.crowd
	if c.n >= MOST:
		return
	var l := b.line
	var k := b.age / b.life
	if b.hand:
		var tip := _tip(b.hand)
		if tip != Vector3.INF:
			b.from = tip
		if l.get("held") is String:  # (left behind where that was: a spark, or a piece of a ribbon)
			b.till = b.from
			if l.held == "edge":
				b.from = _tips_were.get(Fray.id(b.hand), b.from)
				b.from -= (b.till - b.from) * 0.4
			b.from += Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * float(l.get("spread", 0))
			b.hand = null
	var at := b.from + b.way * b.age - Vector3(0, b.fall * b.age * b.age / 2, 0)
	if b.flies:
		at += (b.till - b.from) * k
	elif b.lands:
		at = b.from.lerp(b.till, minf(1, b.age / b.lands))
	elif b.who:
		at += Vector3(b.who.x, 0, b.who.y) * Fray.S
	# Quickly there; then it goes out, coming apart.
	var shown := minf(1, k * 9) * (1 - k * k * k)
	var gone := smoothstep(0.3, 1.0, k)
	if b.flies:
		shown = minf(1, k * 6)
		gone = 0.0
	elif b.holds:
		shown = minf(1, b.age * 6) * clampf((b.life - b.age) * 3, 0, 1)
		gone = 1 - clampf((b.life - b.age) * 3, 0, 1)
	var size := b.size * (lerpf(1, b.grown, 1 - (1 - k) * (1 - k)) if not b.holds else lerpf(0.6, 1, minf(1, b.age * 5)))
	var high := size * b.tall
	if l.get("springs"):  # (up out of the ground, and at the last back into it)
		var up_now := minf(1, b.age * 7)
		high *= minf(1.0 + 0.12 * sin(up_now * PI), up_now * 1.12) * clampf((b.life - b.age) * 5, 0, 1)
		gone *= 0.3
	var turn := b.turn + b.spin * (k if l.get("swings") else b.age)
	if l.get("swings"):
		turn -= b.spin / 2
	var right: Vector3
	var up: Vector3
	if l.get("stretch") or l.get("held") is String and l.held == "edge":
		# From one end to the other, as a ray (or a lane on the ground).
		var way := b.till - at
		up = (Vector3(way.z, 0, -way.x) if l.get("lies") else way.cross(eye.z)).normalized() * size
		at += way / 2
		right = way
		if l.get("lies"):
			at.y = 0.035
	elif l.get("lies"):
		right = Vector3(cos(turn), 0, sin(turn)) * size
		up = Vector3(sin(turn), 0, -cos(turn)) * high
		at.y = maxf(at.y, 0.035)
	else:
		if l.get("turn") in ["way", "out"] or b.lands:
			var to := b.till - b.from if b.lands else Vector3(cos(turn), 0, sin(turn))
			turn = atan2(to.dot(eye.y), to.dot(eye.x))
		right = (eye.x * cos(turn) + eye.y * sin(turn)) * size
		up = (eye.y * cos(turn) - eye.x * sin(turn)) * high
		if l.get("stands"):
			up = Vector3(0, high, 0)
			at.y += high / 2
	if (b.flies and l.get("turn") == "way") or b.lands:
		at -= right * 0.36  # (its head, at the right end of the picture, leads)
	var hue := b.hue.lerp(b.ends, k) if b.changes else b.hue
	hue.a *= shown
	var part := b.place
	if b.frames > 1:
		part.position.x += part.size.x * ((b.frame + int(b.age * b.plays)) % b.frames)
	part.position += Vector2(b.beside.x + 0.5 - b.full.x / 2, 0.5 - b.beside.y - b.full.y / 2) * part.size
	part.size *= b.full
	at += right * b.beside.x + up * b.beside.y
	c.put(right * b.full.x, up * b.full.y, Vector3(gone + b.cut.x, b.solid + b.cut.y, b.hot), at, hue, part)


# Where the end of what a champion holds is in this picture.
func _tip(who: Dictionary) -> Vector3:
	var id := Fray.id(who)
	if not _tips.has(id):
		_tips[id] = _battle.fighters.tip(who)
	return _tips[id]


# Which picture a small one shows, and how.
func _dress(b: Bit, l: Dictionary) -> void:
	b.crowd = _crowd(l)
	var solid: bool = l.get("solid", false)
	b.solid = float(l.get("body", 1.0 if solid else 0.6))
	b.hot = float(l.get("hot", 0.0 if solid else 1.0))
	var p: Variant = _sheet.get(l.picture)
	if p:
		var all := Vector2(b.crowd.node.get_meta("size"))
		b.place = Rect2(Vector2(p[0], p[1]) / all, Vector2(p[2], p[3]) / all)
		b.tall = float(p[3]) / p[2]
		b.full = Vector2(p[7] - p[5], p[8] - p[6])
		b.beside = Vector2(p[7] + p[5] - 1, 1 - p[8] - p[6]) / 2
		b.cut = Vector2(roundf(p[9] * 31), roundf(p[10] * 31)) * 2
		b.frames = int(p[4])
		b.plays = PLAYS.get(l.picture, 0.0)
	else:
		b.frames = maxi(1, int(l.get("frames", 1)))
		b.plays = 12.0
		b.place = Rect2(0, 0, 1.0 / b.frames, 1)
		var size: Vector2 = b.crowd.node.get_meta("size")
		b.tall = size.y / size.x * b.frames


# A place for a picture whose corners and middle can be left out (effects.gdshader): what is empty costs a phone as much
# to paint as what is not.
static func _frame() -> ArrayMesh:
	var spots := PackedVector3Array()
	var index := PackedInt32Array()
	for ring: int in [0, 2]:
		for c: Array in [[1, 1, 0], [1, 1, 1], [-1, 1, 1], [-1, 1, 0], [-1, -1, 0], [-1, -1, 1], [1, -1, 1], [1, -1, 0]]:
			spots.append(Vector3(c[0] * 0.5, c[1] * 0.5, c[2] + ring))
	for i in 8:
		var j := (i + 1) % 8
		index.append_array([i, j, i + 8, j, j + 8, i + 8])
	var all := []
	all.resize(Mesh.ARRAY_MAX)
	all[Mesh.ARRAY_VERTEX] = spots
	all[Mesh.ARRAY_INDEX] = index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, all)
	return out


# Everything of our sheet is drawn in one go (what lies on the ground in another), and each picture of its own in one.
# What lies on the ground goes under the drawn marks, so that nothing of ours hides a red warning.
func _crowd(l: Dictionary) -> Flock:
	if _sheet.is_empty():
		_sheet = JSON.parse_string(FileAccess.get_file_as_string(ART + "sheet.json"))
	var ours := _sheet.has(l.picture)
	var lies: bool = l.get("lies", false) and not l.get("height")
	var key := "%s %s" % ["" if ours else l.picture, lies]
	if _crowds.has(key):
		return _crowds[key]
	var file := ART + String(l.picture) + ".png"
	var pic: Texture2D = sheet() if ours else (load(file) if ResourceLoader.exists(file) else null)
	if not pic:
		push_warning("No picture %s in scenes/effects/art/" % l.picture)
		pic = sheet()
	var m := ShaderMaterial.new()
	m.shader = Paint.file("res://scenes/effects/effects.gdshader")
	m.set_shader_parameter("picture", pic)
	m.set_shader_parameter("plain", not ours)
	m.render_priority = 2 if lies else 6
	var c := Flock.new()
	c.mesh.transform_format = MultiMesh.TRANSFORM_3D
	c.mesh.use_colors = true
	c.mesh.use_custom_data = true
	c.mesh.mesh = _frame()
	c.mesh.instance_count = MOST
	c.mesh.visible_instance_count = 0
	c.mesh.custom_aabb = AABB(Vector3.ONE * -500, Vector3.ONE * 1000)
	c.node.multimesh = c.mesh
	c.node.material_override = m
	c.node.layers = Paint.MAIN
	c.node.set_meta("size", pic.get_size())
	add_child(c.node)
	c.buffer.resize(MOST * 20)
	_crowds[key] = c
	return c
