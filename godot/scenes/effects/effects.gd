## The effects of skills: small pictures at the caster (cast), on the way (flight) and where it lands (hit), as the
## table effects.json says (README.md here tells how to add one). The rules know nothing of them: which skill was used
## is told by the name it puts over its champion's head, and the marks today's game draws ("fx") say where. A mark that
## an effect stands in for gets the field `own`, and is then not drawn.
class_name Effects
extends Node3D

const TABLE := "res://scenes/effects/effects.json"
const ART := "res://scenes/effects/art/"
const MOST := 96  ## so many small pictures at once; more push out the oldest
const LINE := 16  ## so many from one line of the table
const LONG := 1.5  ## no small picture stays longer (seconds)
const LARGE := 6.0  ## nor is one larger (metres; a champion stands 1.4 high)
const SPELLS := ["#ff7b22", "#4fb3ff", "#b08a5a", "#bfe8d0", "#ffe14d"]  ## the colours of the five elements' bolts


## One small picture in the air.
class Bit:
	var line: Dictionary
	var age := 0.0
	var life := 1.0
	var from := Vector3.ZERO
	var till := Vector3.ZERO
	var flies := false
	var way := Vector3.ZERO
	var fall := 0.0
	var size := 1.0
	var grown := 1.0
	var turn := 0.0
	var spin := 0.0
	var hue := Color.WHITE
	var frame := 0
	var who: Variant = null


static var on := true  ## the trial's Effects button
static var _table := {}
static var _ids := {}  # by name

var alive: Array[Bit] = []
var _battle: BattleView
var _crowds := {}  # by picture and kind: a MultiMesh, its buffer and how many
var _used := {}  # by Fray.id: the last skill each one used {id, at}
var _tags := {}
var _met := {}  # the marks met already, by identity
var _healer: Variant = null
var _hits: Array[Array] = []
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
	for l: Dictionary in all:
		_sow(l, at, to, reach, who, hue, time if moment == "flight" else 0.0)
	return true


func _sow(l: Dictionary, at: Vector2, to: Vector2, reach: float, who: Variant, hue: String, flight: float) -> void:
	var up := Vector3(0, float(l.get("height", 0.0 if l.get("lies") else 0.75)), 0)
	var here := Vector3(at.x, 0, at.y) * Fray.S + up
	var there := here if to == Vector2.INF else Vector3(to.x, 0, to.y) * Fray.S + up
	var toward := atan2(to.y - at.y, to.x - at.x) if to != Vector2.INF else 0.0
	var spread := float(l.get("spread", 0))
	var n := clampi(int(l.get("count", 1)), 1, LINE)
	for i in n:
		var b := Bit.new()
		b.line = l
		b.age = -float(l.get("wait", 0)) - float(l.get("apart", 0)) * i
		b.life = minf(LONG, float(l.get("time", flight if flight else 0.4)))
		var a := TAU * (i + randf()) / n if not l.has("cone") else toward + (randf() - 0.5) * TAU * float(l.cone)
		var side := Vector3(cos(a), 0, sin(a))
		b.from = here + side * spread * randf() + Vector3(0, spread * randf() * 0.5, 0)
		if flight:
			b.flies = not l.get("stretch") and not l.get("along")
			b.till = there
			b.life = flight if b.flies else b.life
			if l.get("along"):
				b.from += (there - here) * (i + 0.5) / n
				b.age -= flight * (i + 0.5) / n
		b.way = side * float(l.get("speed", 0)) * randf_range(0.6, 1.2) + Vector3(0, float(l.get("rise", 0)) * randf_range(0.7, 1.2), 0)
		b.fall = float(l.get("fall", 0))
		b.size = minf(LARGE, reach * Fray.S * 2 * float(l.get("reach", 1)) if l.has("reach") and reach else float(l.get("size", 0.5))) * (1 if n == 1 else randf_range(0.7, 1.15))
		b.grown = float(l.get("grow", 1))
		b.spin = float(l.get("spin", 0)) * TAU
		b.turn = float(l.get("lean", 0)) * TAU
		match l.get("turn", ""):
			"way":
				b.turn += toward
			"out":
				b.turn += a
			"any":
				b.turn += randf() * TAU
		b.hue = Pen.hue(hue if hue and l.get("color") == "skill" else ("#ffffff" if l.get("color", "skill") == "skill" else l.color))
		b.hue.a *= float(l.get("strong", 1))
		b.frame = i
		b.who = who if l.get("follows") else null
		if b.who:
			b.from -= Vector3(who.x, 0, who.y) * Fray.S
		alive.append(b)
	if alive.size() > MOST:
		alive = alive.slice(-MOST)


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
			play(skill, "cast", Vector2(u.x, u.y), Vector2.INF, 0, u)
	return out


func _near(list: Array, at: Vector2) -> Variant:
	for o: Dictionary in list:
		if not o.dead and absf(o.x - at.x) < 14 and absf(o.y - at.y) < 14:
			return o
	return null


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
			if f.get("col") in SPELLS:
				id = _just("m:", 0.2)
			if not id:
				id = "a:bolt" if u else "g:bolt"
			if id == "a:bolt" or id == "g:bolt":
				play(id, "cast", at, to, 0, u, f.get("col", ""))
				_soon(id, to, f)
		"arrow":
			moment = "flight"
			id = "a:arrow" if u else ("g:aim" if Fray.num(f, "n") == 3 else "g:arrow")
			_soon(id, to, f)
		"slash":
			id = "a:slash"
			to = at + Vector2.from_angle(Fray.num(f, "a")) * 20
		"claw":
			id = "g:claw"
		"beam":
			moment = "flight"
			id = _just("h:", 5, _healer)
		"heal":
			id = _just("h:", 5, _healer) if _healer else ""
			u = _near(Fray.R.units, at)
		"ring":
			if f.get("as") == "spell":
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
	if on and Fray.moves:
		var here := {}
		for f: Dictionary in Fray.R.fx:
			var key := Fray.id(f)
			here[key] = true
			if not _met.has(key):
				_new(f)
		_met = here
		for h in _hits:
			_after(_battle.fx.due(h[0], h[5]), play.bind(h[1], "hit", h[2], h[3], 0, null, h[4]))
		for s in _slams:
			play(s.id, "hit", s.at, Vector2.INF, s.r)
	_slams.clear()
	_hits.clear()
	_healer = null
	for c: Dictionary in _crowds.values():
		c.n = 0
		if _unseen:
			(c.buffer as PackedFloat32Array).fill(0)
			c.n = 1
	_unseen = maxi(0, _unseen - 1)
	if alive:
		var kept: Array[Bit] = []
		var eye := _battle.camera.global_basis
		for b in alive:
			b.age += dt
			if b.age < b.life:
				kept.append(b)
				if b.age >= 0:
					_place(b, eye)
		alive = kept
	for c: Dictionary in _crowds.values():
		var mm: MultiMesh = c.mesh
		c.node.visible = c.n > 0
		if c.n:
			mm.buffer = c.buffer
			mm.visible_instance_count = c.n


func _place(b: Bit, eye: Basis) -> void:
	var l := b.line
	var k := b.age / b.life
	var c: Dictionary = _crowd(l)
	if c.n >= MOST:
		return
	var at := b.from + b.way * b.age - Vector3(0, b.fall * b.age * b.age / 2, 0)
	if b.flies:
		at += (b.till - b.from) * k
	elif b.who:
		at += Vector3(b.who.x, 0, b.who.y) * Fray.S
	var size := b.size * lerpf(1, b.grown, 1 - (1 - k) * (1 - k))
	var high: float = size * c.tall
	var turn := b.turn + b.spin * (k if l.get("swings") else b.age)
	if l.get("swings"):
		turn -= b.spin / 2
	var right: Vector3
	var up: Vector3
	if l.get("lies"):
		right = Vector3(cos(turn), 0, sin(turn))
		up = Vector3(sin(turn), 0, -cos(turn))
		at.y = maxf(at.y, 0.035)
	elif l.get("stretch"):
		# From one end to the other, as a ray.
		var way := b.till - at
		right = way.normalized()
		up = right.cross(eye.z).normalized() * size
		at += way / 2
		right = way
		high = 1
		size = 1
	else:
		if l.get("turn") in ["way", "out"]:
			var to := Vector3(cos(turn), 0, sin(turn))
			turn = atan2(to.dot(eye.y), to.dot(eye.x))
		right = eye.x * cos(turn) + eye.y * sin(turn)
		up = eye.y * cos(turn) - eye.x * sin(turn)
		if l.get("stands"):
			up = Vector3(0, 1, 0)
			at.y += high / 2
	right *= size
	up *= high
	if b.flies and l.get("turn") == "way":
		at -= right * 0.36  # (its head, at the right end of the picture, leads)
	# Quickly there, slowly gone.
	var shown := minf(1, k * 8) * (1 - k * k) if not b.flies else minf(1, k * 6)
	var buffer: PackedFloat32Array = c.buffer
	var i: int = c.n * 20
	c.n += 1
	var frames: int = c.frames
	var one := 1.0 / frames
	var part := (b.frame + int(b.age * 12)) % frames
	for v: float in [right.x, up.x, 0.0, at.x, right.y, up.y, 0.0, at.y, right.z, up.z, 1.0, at.z, b.hue.r, b.hue.g, b.hue.b, b.hue.a * shown, part * one, 0.0, one, 1.0]:
		buffer[i] = v
		i += 1
	c.buffer = buffer


# Everything that shows the same picture is drawn in one go.
func _crowd(l: Dictionary) -> Dictionary:
	var solid: bool = l.get("solid", false)
	var key := "%s %s %s" % [l.picture, solid, l.get("lies", false)]
	if _crowds.has(key):
		return _crowds[key]
	var file := ART + String(l.picture) + ".png"
	var pic: Texture2D = load(file) if ResourceLoader.exists(file) else null
	if not pic:
		push_warning("No picture %s in scenes/effects/art/" % l.picture)
		pic = load(ART + "glow.png")
	var m := ShaderMaterial.new()
	m.shader = _shader(solid)
	m.set_shader_parameter("picture", pic)
	m.render_priority = 4 if l.get("lies") else 6 - int(solid)
	var frames := maxi(1, int(l.get("frames", 1)))
	var mm := MultiMesh.new()
	mm.transform_format = MultiMesh.TRANSFORM_3D
	mm.use_colors = true
	mm.use_custom_data = true
	mm.mesh = QuadMesh.new()
	mm.instance_count = MOST
	mm.visible_instance_count = 0
	mm.custom_aabb = AABB(Vector3.ONE * -500, Vector3.ONE * 1000)
	var node := MultiMeshInstance3D.new()
	node.multimesh = mm
	node.material_override = m
	node.layers = Paint.MAIN
	add_child(node)
	var buffer := PackedFloat32Array()
	buffer.resize(MOST * 20)
	_crowds[key] = {mesh = mm, node = node, buffer = buffer, n = 0, frames = frames, tall = float(pic.get_height()) / pic.get_width() * frames}
	return _crowds[key]


static var _shaders := {}


# Light is added to what is behind it; smoke and burnt ground cover it (solid).
static func _shader(solid: bool) -> Shader:
	if not _shaders.has(solid):
		var s := Shader.new()
		s.code = (load("res://scenes/effects/effects.gdshader") as Shader).code
		if not solid:
			s.code = s.code.replace("blend_mix", "blend_add")
		_shaders[solid] = s
	return _shaders[solid]
