## One champion or monster of a battle in 3D (js/delve3dfig.js, js/delve3dpose.js, js/delve3dflow.js): their figure, how
## it stands, walks, strikes and falls, and the light on it. Fighters says each frame who there is.
class_name Fighter
extends Node3D

const GAIT := {walk = 48.0, run = 90.0, brisk = 60.0, smooth = 0.12, turn = 8.0, gaze = 2.5, look = 4.5, after = 1.4}
const CHAMPION := 1.15  ## how tall a model is that champions have of their own
const RISEN := Vector3(0.03, 0.17, 0.05)  ## the necromancer's dead have a green light in them

var o: Dictionary
var monster := false
var look := {}  ## how a monster looks (Fray.look_of)
var ring_hue := Color.WHITE
var ringed := false
var _battle: BattleView
var _figure: Figure
var _wears := ""
var _beast: Beast
var light_body := true  ## (if it has one: Fighters says who does not wear it)
var _pack := ""
var _horn: Array[Array] = []  # [what he holds, whether only while he blows his horn]
var _blow := {}  # the warchief's last: {what, end, heads}  # a monster's own model
var _sway := 0.0
var _size := 1.0
var _was := Vector2.ZERO
var _yaw := 0.0
var _speed := 0.0
var _stood := 0.0
const HOLDS := Vector3(0.24, 0.58, 0.2)  ## where the knight's hand is as it guards
const BEFORE := Transform3D(Basis(Vector3.UP, 0.3), Vector3(0.1, 0, 0.06))  ## and its shield from there: to his left, turned out a little
var _now := "idle"
var _struck: Variant = null
var _busy := 0.0
var _swing := 0.0
var _until := 0.0  # until when their feet are planted for that blow (STAND in rules/battle/freeshot.gd; 0: they are not)
var _style := ""
var _ready_k := 0.0  # how far they are on their guard
var _beat := 0  # which one of their blows in a row this is
var _cut := ""  # which of a tank's three swings their last blow was (TankSwings), or ""
var _body := {}  # how their body is turned in it, or still comes back from it
var _from := {}  # and how the swing before left it
var _shot := false  # the last one was from afar
var _quick := 1.0  # how fast its clip goes
var _prayer: Variant = null
var _owed := 0.0
var _dim := 0.0
var _hue := Vector3.ONE  # the colour of a monster with a name of its own, laid over it
var _straw := false  # stands as a scarecrow right now
var _still := false
var _down := false  # fallen, as far as anybody can see (Fx.down())
var _dead_for := 0.0  # seconds since it fell
var _seen_up := false  # they have seen it alive
var _melted := 0.0
var _fresh := true  # nobody has seen it yet
var _woke := INF  # when it noticed the party (-INF: before anybody saw it)
var _spread := Vector2.ZERO  # where their left foot is on their guard, to the left and ahead
var _reeled := false
var _flinched := false
var _falls := ""  # how it falls (Falls.how())
var _fallen := false  # and whether it has come down
var _parts: Array[MeshInstance3D] = []  # all it is made of (found as it first falls apart)
var _recline := -1.0
var _sat := 0.0
var _hops := false  # for joy
var _whirled := false
var _shield: Node3D
var _guards := 1.0  # how far the knight's arm holds its shield up
var _flat := 0.0  # and how far it has come to lie on the ground
var _grip := Transform3D.IDENTITY  # how the shield lies in that hand
var _crown: MeshInstance3D
var _flow: Node3D
var _flows := 0.0
var _lean := Node3D.new()  # what bows and lies down; the ring stays on the ground


static func by_hex(hex: int) -> Color:
	return Color.hex(hex << 8 | 255)


## mon: one of the monsters. (Champions: o.c is who they are.)
func _init(of: BattleView, who: Dictionary, mon: bool) -> void:
	_battle = of
	o = who
	monster = mon
	_was = Vector2(o.x, o.y)
	_struck = o.get("lgAt")
	add_child(_lean)
	if mon:
		_monster()
		if _hue != Vector3.ONE:
			_darken(0)
	else:
		_champion()


## A champion who has changed what they wear gets another figure, where they stand (refit in js/delve3dfig.js).
func dressed() -> void:
	if monster or o.dead or Dress.key(o.c) == _wears:
		return
	var was := _figure
	Paint.night = true
	_champion()
	Paint.night = false
	_figure.yaw = was.yaw
	_figure.transform = was.transform
	_now = "idle"
	was.queue_free()


func _champion() -> void:
	_wears = Dress.key(o.c)
	_figure = Figure.new()
	_figure.fights = true
	_figure.mixed = 0.12
	_lean.add_child(_figure)
	_figure.setup(o.c, Models.rigs())
	ring_hue = Color(o.c.col) if o.c.get("hero") and o.c.get("col") else by_hex(Figure.ROLES[o.c.role])
	ringed = true


func _monster() -> void:
	look = Fray.look_of(o)
	var kind := Fray.kind_of(o)
	var boss: bool = o.get("boss") != null and Fray.yes(o.boss)
	var own_look := Fray.named_look(o)  # (one with a name of its own stands larger than its kind, in its own colour)
	var named := Fray.named(o) != ""
	_size = 1.5 if boss else float(own_look[0])
	if named:
		var c := Color(str(own_look[1])).srgb_to_linear() * 1.25
		_hue = Vector3(c.r, c.g, c.b)
	if look.get("wolf"):
		var own := kind if kind.has("shape") else Fray.family_of(o)
		var shape: String = own["chief" if boss else "shape"]
		_beast = Beast.new(shape)
		_beast.fx = _battle.fx
		_lean.add_child(_beast)
		_size *= Beast.size_of(shape)
		_lean.scale = Vector3.ONE * _size
		return
	if look.get("pack") and Models.rigs().has(look.pack):
		_pack = look.pack
		_figure = Figure.new()
		_figure.mixed = 0.12
		_lean.add_child(_figure)
		var arms := OwnArms.of(_pack).filter(func(a: Dictionary) -> bool: return a.horn == null)
		_figure.setup_own(_pack, Models.rigs()[_pack], float(look.get("tall", CHAMPION)) / CHAMPION * (1.0 if boss else _size), arms, not boss and not named)
		for a in OwnArms.of(_pack).filter(func(a: Dictionary) -> bool: return a.horn != null):
			var paint := Paint.make({picture = a.picture, open = true, glow = Vector3.ONE * 1e-6})
			var hand := _figure.in_hand(a.hand)
			_battle.thing(a.mesh, paint, hand, _figure.lies(a))
			_figure.wears(paint)
			hand.visible = not a.horn
			if not a.horn:
				_figure.ends_at(a.hand, a.mesh, _figure.lies(a))
			_horn.append([hand, a.horn])
		if kind.get("trick") == "shield":
			_board()
		return
	var tall: float = look.get("s", 1.0)
	_figure = Figure.new()
	_figure.mixed = 0.12
	_lean.add_child(_figure)
	_figure.setup_monster(look, tall * _size)
	if kind.get("trick") == "fuse":
		_keg()
	elif kind.get("trick") == "shield":
		_board()
	if boss:
		_crown = _extra(func(s: Shapes) -> void: s.add(_band(), Shapes.hue(0xc9a227)), {both = true, glow = Paint.light(by_hex(0x4a3400))}, _lean)
		_crown.position.y = tall * 1.5 * (1.9 if String(look.body).begins_with("q-") else 3.9)


# A crown: a six-sided band, open above and below.
static func _band() -> Array:
	var c := CylinderMesh.new()
	c.top_radius = 0.16
	c.bottom_radius = 0.13
	c.height = 0.12
	c.radial_segments = 6
	c.rings = 0
	c.cap_top = false
	c.cap_bottom = false
	var a := c.get_mesh_arrays()
	return [a[Mesh.ARRAY_VERTEX], a[Mesh.ARRAY_NORMAL], a[Mesh.ARRAY_INDEX]]


# Something small they carry, made of a few shapes.
func _extra(draw: Callable, more: Dictionary, to: Node3D) -> MeshInstance3D:
	var s := Shapes.new()
	draw.call(s)
	var what := {corners = true, open = true}
	what.merge(more)
	var holder := Node3D.new()
	to.add_child(holder)
	var m := _battle.thing(s.mesh(), Paint.make(what), holder)
	return m


# The powder goblin's keg, on its back: staves, two iron hoops and a fuse.
func _keg() -> void:
	_extra(func(s: Shapes) -> void:
		var at := func(y: float) -> Transform3D: return Transform3D(Basis.IDENTITY, Vector3(0, 0.85 + y, -0.26))
		s.add(Shapes.tube(0.17, 0.17, 0.42, 10), Shapes.hue(0x8a5528), at.call(0.0))
		for y: float in [-0.12, 0.12]:
			s.add(Shapes.tube(0.185, 0.185, 0.05, 10), Shapes.hue(0x2c2a2a), at.call(y))
		s.add(Shapes.tube(0.02, 0.02, 0.16, 5), Shapes.hue(0xe8d8a0), at.call(0.28)), {}, _figure)


# The knight's shield: its own on its left arm (_brace), else one held before it, a big round one of boards with an iron rim and boss.
func _board() -> void:
	if _pack:
		_shield = Node3D.new()
		_figure.add_child(_shield)
		for p in OwnArms.pieces("shield", false):
			var paint := Paint.make({picture = p[2], open = true, glow = Vector3.ONE * 1e-6})
			_battle.thing(p[0], paint, _shield, p[1])
			_figure.wears(paint)
		return
	var m := _extra(func(s: Shapes) -> void:
		for d: Array in [[0.47, 0.06, 0x616c77, 0.0], [0.39, 0.05, 0x5c4026, 0.02], [0.13, 0.1, 0x8f9aa5, 0.05]]:
			s.add(Shapes.tube(d[0], d[0], d[1], 14), Shapes.hue(d[2]), Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(0, 0, d[3]))), {}, _figure)
	_shield = m.get_parent()
	_shield.position = Vector3(0, 0.62, 0.44)


## Whether it is on the screen. One that comes back into sight is first given the time it stood still.
func show_it(on: bool) -> void:
	if on and not visible and _figure:
		_catch_up()
	visible = on


## An ordinary goblin has a body of fewer triangles too, for a crowd.
func has_light_body() -> bool:
	return _figure != null and _figure.has_light_body()


## Whether it wears that one (or the full one).
func wear_light_body(on: bool) -> void:
	_figure.wear_light_body(on)
	light_body = on


## Moves, turns and lights the figure to match o. dt, gone: seconds of the clock, and of the battle.
func step(dt: float, gone: float) -> void:
	_down = _battle.fx.down(o)
	if monster:
		_fall_apart(gone)
	if _still:
		if _down:
			return
		_still = false
	var here := Vector2(o.x, o.y)
	var way := here - _was
	var moved := way.length()
	_was = here
	var off := _battle.fx.offset(o)
	position = Vector3((o.x + off.x) * Fray.S, _start_up() if monster else 0.0, (o.y + off.y) * Fray.S)
	var t: float = Fray.R.t
	# Facing: the way it moves, else toward what it last struck.
	# (A tank stepping into a swing looks where they strike.)
	if moved > 0.05 and not _down and not (o.get("step") != null and t < Fray.num(o, "stand")):
		_yaw = atan2(way.x, way.y)
	elif not _down and _battle.fx.faces(o) != null:
		_yaw = PI / 2 - float(_battle.fx.faces(o))
	if _shield:
		_carry()
	# (An archer aiming along its red line looks down it.)
	if _pack and not _down and OwnMoves.MOVES.get(_pack, {}).get("bow") and o.get("aim"):
		_yaw = PI / 2 - o.aim.a
	if _pack and OwnMoves.is_troll(o):
		_loom(gone)
	elif _pack and OwnMoves.is_chief(o):
		_lead()
	elif _pack and o.get("cast") and o.get("tgt") and not _down:
		_yaw = atan2(o.tgt.x - o.x, o.tgt.y - o.y)
	var body: Node3D = _figure if _figure else _beast
	var slash := {} if monster else _battle.sweep.of(o)
	if slash:
		_yaw = PI / 2 - slash.a
	var calm: bool = not monster and o.get("state") in ["idle", "march", "lead"]
	var to := _yaw if monster else _gaze(gone)
	var left := angle_difference(body.rotation.y, to)
	body.rotation.y += left * minf(1, dt * (GAIT.gaze if to != _yaw else (45.0 if slash else GAIT.turn if calm else 14.0)))
	_shine()
	if monster:
		# A fallen monster darkens a little as it falls, so that the living stand out.
		if _dim and not _down:
			_darken(0)
		elif _down and _dim < 1:
			_darken(minf(1, _dim + gone / 1.2) if Fray.moves else 1.0)
	var settled := _dim >= 1 and absf(left) < 0.001 and Fray.t() - Fray.num(o, "kbAt", -9) > 0.5 and Fray.t() - Fray.num(o, "lgAt", -9) > 0.5
	if _beast:
		var down := _beast.move(o, _size, moved * Fray.S, dt, gone)
		_reel()
		_still = down and settled
		return
	if look.get("ghost"):
		_figure.position.y = 0.2 + sin(t * 2 + Fray.num(o, "wob")) * 0.06
	if _crown:
		_crown.visible = not _down
	_act(moved, gone)
	_flinch()
	if _shield and _pack:
		_brace(gone)
	if monster and _down and settled and (_figure.done() or _falls and _dead_for > Falls.lasts(_falls) + 0.1):
		_still = true
	if monster:
		_reel()
		_topple()
		_scarecrow()
	else:
		_go_down(gone)
		_bow()
		_turn_in(gone)
		_stand_ready(gone)
		_skill()
		_sweep()
		_rest(gone)
	# Whirlwind: round and round, and still again after.
	if o.get("spin") and not _down and Fray.moves:
		_lean.rotation.y = -t * 11
	elif _whirled:
		_lean.rotation.y = 0
	_whirled = Fray.yes(o.get("spin"))


func _carry() -> void:
	if o.get("guard") != null and not _down:
		_yaw = PI / 2 - o.guard
	if _pack:
		return
	# (It is not in a hand: it goes when its bearer falls.)
	_shield.visible = not _down
	_shield.rotation.x = 1.2 if Fray.num(o, "daze") > 0 else 0.0


# The shield on the knight's arm: held up before it, upright, so that its safe side shows; dazed or fallen, the arm goes
# its own way and the shield with it.
func _brace(gone: float) -> void:
	var up := 0.0 if _down or Fray.num(o, "daze") > 0 else 1.0
	_guards = move_toward(_guards, up, gone * 5) if Fray.moves else up
	_figure.reach("off", HOLDS, smoothstep(0, 1, _guards))
	var hand := _figure.hand_at("off")
	if _guards >= 1:
		_grip = hand.affine_inverse() * Transform3D(Basis.IDENTITY, hand.origin) * BEFORE
	_shield.transform = hand * _grip
	# (Fallen, it comes to lie flat under that hand.)
	_flat = move_toward(_flat, 1, gone * 1.2) if _down and Fray.moves else (1.0 if _down else 0.0)
	if _flat:
		var into := _lean.transform * _figure.transform
		var spot := into * hand.origin
		# (thrown over, it lands beside its bearer)
		var a := Fray.num(o, "kbA")
		spot += Vector3(-sin(a), 0, cos(a)) * (0.75 if _falls else 0.0)
		var ground := into.affine_inverse() * Transform3D(Basis(Vector3.RIGHT, -PI / 2), Vector3(spot.x, 0.05, spot.z))
		_shield.transform = _shield.transform.interpolate_with(ground, smoothstep(0, 1, _flat))


# Struck: a monster turns white for a few frames, one of the party has a short warm flash. A cold blue cast while chilled, and the light of a trick.
func _shine() -> void:
	if look.get("ghost"):
		return
	var k := _battle.fx.flash(o)
	var c := 1.0 if WoundMarks.chilled(o) else 0.0
	var own := TrickMarks.glow(o) if monster else (RISEN if o.get("minion") else Vector3.ZERO)
	var w := k * 0.9 if monster else 0.0
	var by := Vector3(maxf(w, k * 0.42), maxf(w, k * 0.16) + c * 0.022, maxf(w, k * 0.1) + c * 0.06) + own
	if _beast:
		_beast.paint.set_shader_parameter("glow", by + (Vector3.ZERO if _down else _beast.glow))
	else:
		_figure.gleam(by)


# A goblin that stands as a scarecrow (the rules' "hidden", step 1 of the first zone): the colour of straw, its arms
# held out to both sides, until it stirs.
func _scarecrow() -> void:
	var is_one: bool = o.get("hidden") == "scarecrow" and not _down and _figure != null
	if is_one != _straw:
		_straw = is_one
		_figure.tint(Vector4(1.5, 1.2, 0.62, 1) if is_one else Vector4(_hue.x, _hue.y, _hue.z, 1))
	if is_one:
		var top := _figure.head()
		if top != Vector3.INF:
			for side: Array in [["main", -1.0], ["off", 1.0]]:
				_figure.reach(side[0], Vector3(side[1] * 0.9 * _figure.scale.x, top.y - 0.2, 0), 1.0)


## A monster that falls lies a moment, then falls apart into sparks and leaves a crystal (the owner's wish, 27 December
## 2026). [when it begins, how long that takes], and the same for a boss, in seconds.
const APART := [[0.9, 1.1], [1.9, 1.8]]


static func _apart_of(g: Dictionary) -> Array:
	return APART[1 if Fray.yes(g.get("boss")) else 0]


## So long after it fell the crystal shows.
static func crystal_after(g: Dictionary) -> float:
	var a := _apart_of(g)
	return a[0] + a[1] * 0.6 if Fray.moves else 0.3


## Nothing of it is left.
func is_gone() -> bool:
	return _melted >= 1


func _fall_apart(gone: float) -> void:
	if not _down:
		if _melted:
			_melt(0)
		_seen_up = true
		_dead_for = 0
		return
	if _melted >= 1:
		return
	# (Found lying there: it fell where nobody saw it.)
	if not _seen_up:
		_melt(1)
		return
	var a := _apart_of(o)
	if not _dead_for:
		_battle.over.loot.leave(o, crystal_after(o))
	var was := _dead_for
	_dead_for += maxf(gone, 1e-4)
	if was < a[0] and _dead_for >= a[0]:
		_battle.effects.play("g:gone-boss" if Fray.yes(o.get("boss")) else "g:gone", "hit", _lies_at())
	var to := Fray.unit((_dead_for - a[0]) / a[1])
	if to:
		_melt(to if Fray.moves else 1.0)


# Where the middle of it lies, once it has fallen.
func _lies_at() -> Vector2:
	return Vector2(o.x, o.y) + _battle.fx.offset(o) + Vector2.from_angle(Fray.num(o, "kbA")) * (0.55 / Fray.S if _falls else 0.0)


# A champion sinks to the ground as their clip has it; what is seen as they lie there.
func _go_down(gone: float) -> void:
	_dead_for = _dead_for + gone if _down else 0.0
	if not _down:
		_seen_up = true
		_fallen = false
	elif not _fallen and _seen_up and Fray.moves and _dead_for >= (Falls.HERO.own if _figure.grounded else Falls.HERO.usual):
		_fallen = true
		_battle.effects.play("a:fall", "hit", Vector2(o.x, o.y), Vector2.INF, 0.0, o)


# It goes over the way the blow went (Falls); all of them raise some dust as they come down.
func _topple() -> void:
	if not _down:
		if _fallen or _falls:
			_lean.transform = Transform3D.IDENTITY
		_fallen = false
		_falls = ""
		return
	if not _seen_up or not Fray.moves:
		return
	var way := _battle.fx.fatal(o)
	if _falls:
		var its := Falls.at(_falls, _dead_for, 1.0 if int(o.get("vid", 0)) % 2 else -1.0)
		var tall := _figure.tall_now()
		var over := Vector3(sin(way.a), 0, -cos(way.a))
		_lean.basis = Basis(over, its.tip) * Basis(Vector3.UP, its.turn)
		_lean.position = Vector3.UP * (its.up + Falls.THICK * tall * sin(its.tip))
		var into := _lean.transform * _figure.transform
		var on := Vector3(cos(way.a), 0, sin(way.a))
		for side: Array in [["main", -1.0], ["off", 1.0]]:
			if side[0] == "off" and _shield:
				continue
			# (flung up as it goes; then on the ground beside it, however it has been turned)
			var flung: Vector3 = into * (Falls.FLUNG * Vector3(side[1], 1, 1) * tall / 1.3)
			var beside := signf((into.basis * Vector3(side[1], 0, 0)).dot(over))
			var lies := (on * Falls.LIES.y + over * Falls.LIES.x * beside + Vector3.UP * Falls.LIES.z) * tall / 1.3
			var spot := flung.lerp(lies, its.lie)
			spot.y = maxf(spot.y, Falls.LIES.z)
			_figure.reach(side[0], into.affine_inverse() * spot, lerpf(0.85, 1, its.lie) * its.arms)
		# (In whatever step it was struck: no foot goes into the ground as it tips over.)
		for toe in _figure.toes():
			_lean.position.y += maxf(0, -0.03 - (_lean.transform * (_figure.transform * toe)).y)
	if not _fallen and _dead_for >= (Falls.THROWN[_falls].tip if _falls else Falls.lands(_pack)):
		_fallen = true
		var big: bool = Fray.yes(o.get("boss")) or _pack == "goblin-knight"
		_battle.effects.play("g:fall-big" if big else "g:fall", "hit", _lies_at())
		if Fray.yes(o.get("boss")):
			_battle.fx.shake(3)


func _melt(to: float) -> void:
	_melted = to
	if _parts.is_empty():
		for m: MeshInstance3D in find_children("*", "MeshInstance3D", true, false):
			_parts.append(m)
	for m in _parts:
		if m.material_override == Paint.shade():
			m.visible = to < 0.5
		else:
			(m.material_override as ShaderMaterial).set_shader_parameter("melt", to)


func _darken(to: float) -> void:
	_dim = to
	var k := 1 - (0.75 if _beast else 0.55) * to
	if _beast:
		_beast.paint.set_shader_parameter("over", Vector4(k * _hue.x, k * _hue.y, k * _hue.z, 1))
	else:
		_figure.tint(Vector4(k * _hue.x, k * _hue.y, k * _hue.z, 1))


# Where a champion looks once they have stood a while with nothing to do: at the leader, ahead, or a little to
# either side, each in their own time.
func _gaze(gone: float) -> float:
	var R := Fray.R
	var glad: bool = _battle.fighters.won < 2.6 and o.get("state") == "idle" and _busy <= 0
	if (Fray.yes(R.get("rest")) or glad) and not _down and R.units.size() > 1:
		# (Sitting, or glad of a place won, they all look to the middle of their circle.)
		var mid := Vector2.ZERO
		for u: Dictionary in R.units:
			mid += Vector2(u.x, u.y) / R.units.size()
		return atan2(mid.x - o.x, mid.y - o.y)
	if _ready_k and _now == "idle" and _busy <= 0 and not _down:
		# (On their guard: at whoever they fight, else at the nearest that comes for the party.)
		_stood = 0
		if Fray.R.t - Fray.num(o, "lgAt", -9) < 1.6:
			return _yaw
		var best := INF
		var way := _yaw
		for g: Dictionary in R.gobs:
			if not g.dead and Fray.yes(g.get("aggro")) and Fray.apart(g, o) < best:
				best = Fray.apart(g, o)
				way = atan2(g.x - o.x, g.y - o.y)
		return way
	_stood = _stood + gone if o.get("state") == "idle" and not _down and _busy <= 0 else 0.0
	if _stood < GAIT.after or not R.get("ex") or not R.get("lead"):
		return _yaw
	var i := _nth()
	var n := floori(R.t / GAIT.look + i * 0.37)
	var which := (n * 7 + i * 3 + ((n * n) % 5)) % 5
	var leads := Fray.leads(o)
	if not leads and which < 2:
		return atan2(R.lead.x - o.x, R.lead.y - o.y)
	return atan2(R.dir.x, R.dir.y) + [0, 0, 0, 0.6, -0.6][which] * (0.6 if leads else 1.0)


# Feet keep step with the ground: the walk when slow, the run when fast, each at the right pace.
func _stride(moved: float, gone: float) -> Array:
	if gone > 0:
		var v := moved / gone
		_speed = _speed + (v - _speed) * minf(1, gone / GAIT.smooth) if moved > 0.05 and _speed else v
	if moved <= 0.05:
		return ["idle", 1.0]
	var k := "walk" if _speed < (GAIT.brisk + 8 if _now == "walk" else GAIT.brisk) and _figure.knows("walk") else "run"
	return [k, clampf(_speed / GAIT[k], 0.6, 1.35)]


## Where in its clip an arm that strikes begins, and where it is at the mark, in seconds (of the clip each kind of body
## has for it): so that it is there as the blow is seen to land (Fx.HITS), or as an arrow or a bolt leaves (LEAVES).
const STRIKES := {
	attack = [0.27, 0.4], Right_Hand_Sword_Slash = [0.42, 0.57], Charged_Spell_Cast_1 = [1.8, 1.93], monster = [0.32, 0.45],
}
const LEAVES := 0.06


## The blow a champion strikes now: [its move, its mark] (SkillMoves.BLOWS).
func blow() -> Array:
	if _cut:
		return ["", TankSwings.MARKS[_cut]]
	var all: Array = SkillMoves.BLOWS.get(_style, SkillMoves.BLOWS.slash)
	return all[_beat % all.size()]


# How a champion swings what they hold.
func _way_to_strike() -> String:
	var eq: Variant = o.c.get("eq") if o.get("c") else null
	var main: Variant = eq.get("main") if eq else null
	var key: String = "" if not main else String(main.b if main.get("b") else main.k)
	if key == "knuckles":
		return "punch"
	if key.ends_with("dagger") or key == "spear":
		return "thrust"
	for k: String in ["axe", "hammer", "mace", "great"]:
		if key.contains(k):
			return "chop"
	if key.contains("staff") or key.contains("wand"):
		return "cast"
	return "draw" if key.contains("bow") else "slash"


func _act(moved: float, gone: float) -> void:
	var want := _now
	var speed := 1.0
	var again := false
	var from := 0.0
	if _down:
		want = "death"
		speed = Falls.HERO.pace if not monster and _figure.grounded else 1.0
	elif o.get("lgAt") != null and (_struck == null or o.lgAt != _struck):
		_catch_up()
		# (One blow after the other; after a while they begin again from the first.)
		_beat = _beat + 1 if _struck != null and Fray.num(o, "lgAt") - _struck < 2.5 else 0
		_struck = o.lgAt
		_style = _way_to_strike()
		# (A tank's three swings have a look of their own, whatever the weapon.)
		_cut = "" if monster else TankSwings.of(o)
		_from = _body
		_busy = {thrust = 0.28, chop = 0.6}.get(_style, 0.45)
		_until = Fray.num(o, "stand") if Fray.num(o, "stand") > Fray.R.t else 0.0
		# (Between two steps the whole blow fits into the time they stand.)
		if _until and _now in ["walk", "run"]:
			_busy = _until - Fray.R.t
		if _cut:
			_busy = TankSwings.HOLD
		_swing = _busy
		_shot = Fx.shoots(o)
		want = "shoot" if _shot else "attack"
		again = true
		if _cut:
			want = TankSwings.move(_cut, _figure.knows("shove"))
			_quick = 1.0
		elif not _pack:
			var clip := _figure.clip_of(want)
			var at: Array = STRIKES.monster if clip == "attack" and monster and not String(look.body).begins_with("q-") else STRIKES.get(clip, [0.0, 0.0])
			_quick = (at[1] - at[0]) / (LEAVES if _shot else Fx.HITS) if at[1] else 0.45 / _swing
			speed = _quick
			from = at[0]
	else:
		_busy -= gone
		# (One who walks on does not stay in a swing; the step of the swing itself is no walk.)
		if _cut and _busy > 0 and moved > 0.05 and Fray.t() >= Fray.num(o, "stand"):
			_busy = 0
		# (Their feet are free again: off they go. Until they do, they stay as the blow left them for a moment.)
		if _until and moved > 0.05 and Fray.t() >= _until:
			_busy = 0
			_until = 0
		if _busy > 0 or (_until and moved <= 0.05 and Fray.t() < _until + 0.1):
			speed = _quick
		elif monster:
			want = "walk" if moved > 0.05 else "idle"
		else:
			var s := _stride(moved, gone)
			want = s[0]
			speed = s[1]
	if _pack:
		return _act_own(want, moved, gone)
	var prayer := HealMarks.pose(o) if not monster else {}
	if prayer:
		want = "heal" if _figure.knows("heal") else "shoot"
		again = _prayer == null or not is_same(prayer.id, _prayer)
		_prayer = prayer.id
		_busy = 0
	else:
		_prayer = null
	if want != _now or again:
		_catch_up()
		_now = want
	if from:
		_figure.mixed = LEAVES if _shot else 0.08
	_figure.pace(want, again, speed)
	if from:
		_figure.mixed = 0.12
		_figure.hold(from)
	_owed += gone
	if not monster or visible:
		_catch_up()
	# (Again with every picture: the clip stands where the swing is, at the swing's own pace.)
	if _swings():
		var at := TankSwings.clip_at(_figure.clip_of(_now), _cut, _swing - _busy)
		if at >= 0:
			_figure.stay(at)


# Whether they are in one of a tank's three swings.
func _swings() -> bool:
	return _cut != "" and _busy > 0 and not _down


# Their body turns into such a swing, and back out of it once it is over; the shield arm punches.
func _turn_in(gone: float) -> void:
	var b := {}
	if _swings() and Fray.moves:
		var s := _swing - _busy
		b = TankSwings.body(_cut, s, _now == "shove")
		# (However the last swing left them, they go on from there; and from standing as always, without a jump.)
		var k := Fray.unit(s / TankSwings.BLEND)
		if k < 1:
			for n: String in TankSwings.PARTS:
				b[n] = lerpf(_from.get(n, 0.0), b[n], k)
		_body = b
	elif _body:
		var k := 0.0 if _down or not Fray.moves else exp(-TankSwings.EASE * gone)
		b = _body.duplicate()
		for n: String in TankSwings.PARTS:
			b[n] *= k
		_body = b if absf(b.turn) + absf(b.lean) + b.arm > 0.02 else {}
	else:
		return
	_lean.basis = Basis.from_euler(Vector3(b.lean * cos(_yaw), b.turn, -b.lean * sin(_yaw)), EULER_ORDER_XYZ)
	_lean.position.y = b.rise
	if b.arm <= 0.01:
		return
	# The shield arm: drawn in to the chest, then out at what they face, the flat of the shield first.
	_figure.reach("off", TankSwings.CHEST.lerp(TankSwings.OUT, b.push) * _figure.tall(), b.arm)
	_figure.cover((_lean.basis * _figure.basis).orthonormalized().inverse() * Vector3(sin(_yaw), 0, cos(_yaw)), b.arm)


# The same for a monster with a model of its own, which has moves of its own too.
func _act_own(want: String, moved: float, gone: float) -> void:
	if gone > 0:
		# (Put down somewhere else, it did not run there.)
		var v := minf(moved * Fray.S / gone, 2.3 * 1.5)
		_speed = _speed + (v - _speed) * minf(1, gone / GAIT.smooth) if _speed else v
	var move := OwnMoves.now(o, _pack, want, _speed, _blow)
	if want == "death" and _seen_up and Fray.moves:
		if not _falls and _now != "death":
			_falls = Falls.how(o, _pack, _battle.fx.fatal(o).heavy)
		if _falls:
			move = {what = "death", at = Falls.LIMP}
	if move.what != _now:
		_catch_up()
	if move.what != "walk" and move.what != "run":
		_speed = 0
	if move.has("at") or move.what == "death":
		_busy = 0
	var fresh: bool = move.what != _now
	_now = move.what
	# (What is thrown leaves at once: so must the arm be up.)
	_figure.mixed = LEAVES if move.what == "shoot" else 0.12
	_figure.pace(move.what, false, move.get("speed", 1.0))
	if fresh and move.has("from"):
		_figure.hold(move.from)
	_owed += gone
	if move.has("at"):
		_figure.hold(move.at, _owed)
	if visible:
		_catch_up()


# The Granary Troll faces what he is about to do, and sways when he is dazed.
func _loom(gone: float) -> void:
	if OwnMoves.set_on(o):
		_yaw = PI / 2 - o.heads
	var to := OwnMoves.lean(o)
	_sway += (to - _sway) * (minf(1, gone * OwnMoves.LEAN.pace) if Fray.moves else 1.0)
	_lean.basis = Basis.from_euler(Vector3(_sway * cos(_yaw), 0, -_sway * sin(_yaw)), EULER_ORDER_XYZ)


# The warchief faces what he strikes at, until the blow has gone through; and what he holds goes from hand to hand.
func _lead() -> void:
	for h in _horn:
		h[0].visible = Fray.yes(o.get("cast")) == h[1]
	OwnMoves.strike(o, _blow)
	if not _down and OwnMoves.striking(o, _blow):
		_yaw = PI / 2 - _blow.heads


# A figure off the screen does not move its limbs: the time that goes by is kept, and made up for in one go.
func _catch_up() -> void:
	if _owed:
		_figure.move(_owed)
	_owed = 0


# The whole of them leans into a blow.
func _bow() -> void:
	if not _swing:
		if not _down:
			_lean.basis = Basis.IDENTITY
		return
	# (deepest as it lands)
	var since := _swing - _busy
	var lands := minf(LEAVES if _shot else Fx.HITS, _swing / 2)
	var phase := 0.0 if _down or _busy <= 0 else sin(PI / 2 * since / lands) if since < lands else cos(PI / 2 * (since - lands) / (_swing - lands))
	var power: float = phase * {thrust = 0.28, chop = 0.19, draw = -0.09, cast = -0.16}.get(_style, 0.06)
	var turned: float = {slash = 0.42, draw = -0.28}.get(_style, 0.0) * phase
	_lean.basis = Basis.from_euler(Vector3(power * cos(_yaw), turned, -power * sin(_yaw)), EULER_ORDER_XYZ)
	_lean.position.y = 0.11 * phase if _style == "cast" else 0.0


# On their guard between two blows, while a monster is after them: the arms, over the clip they stand in.
func _stand_ready(gone: float) -> void:
	var on := _battle.fighters.on_guard and _now == "idle" and _busy <= 0 and not _down and _prayer == null
	if not on and not _ready_k:
		return
	_figure.brace(0)
	_ready_k = clampf(_ready_k + gone * (5.0 if on else -14.0), 0, 1)
	if _down or not _battle.sees(global_position, 1.5):
		return
	# Their feet are apart across the screen, whichever way they face: the left one to the left or ahead of the other.
	var wide := _battle.camera.global_basis.x
	var by := _figure.global_basis.orthonormalized()
	var left := Vector2(wide.dot(by.x), wide.dot(by.z))
	left *= -1 if left.x + left.y * 0.5 < 0 else 1
	left = Vector2(maxf(0.07, left.x * 0.18), left.y * 0.2)
	_spread = left if _ready_k < 0.2 else _spread.lerp(left, minf(1, gone * 9))
	_figure.brace(smoothstep(0, 1, _ready_k), _spread)
	var style := _style if _style else _way_to_strike()
	if style == "chop" and o.beh not in ["melee", "tank"]:
		style = "cast"
	_hold(SkillMoves.guard(style, Fray.R.t + _nth() * 1.3), smoothstep(0, 1, _ready_k))


# Their arms and their back as a move has them (k: how much of it), out of how they are.
func _hold(its: Dictionary, k: float) -> void:
	var tall := _figure.tall()
	if its.lean or its.turn:
		_lean.basis = _lean.basis.slerp(Basis.from_euler(Vector3(its.lean * cos(_yaw), its.turn, -its.lean * sin(_yaw)), EULER_ORDER_XYZ), k)
	if its.bow:
		_figure.draw_bow(its.main * tall, its.way, its.off * tall, k)
		return
	_figure.wield(its.main * tall, its.way, Vector3.UP if absf(its.way.y) < 0.9 else Vector3.BACK, k)
	if its.off:
		_figure.reach("off", its.off * tall, k)
	if its.get("shield"):
		_figure.cover((_lean.basis * _figure.basis).orthonormalized().inverse() * Vector3(sin(_yaw), 0, cos(_yaw)), k)


# A skill's own move, or how one holds a bow or a mace that shoots (skill_moves.gd): over whatever their legs do.
func _skill() -> void:
	if _down or not Fray.moves:
		return
	var its := {}
	var used := _battle.effects.used(o)
	var struck := Fray.num(o, "lgAt", -9)
	if _prayer != null:
		if used and used.id.begins_with("h:"):
			its = SkillMoves.at(used.id, HealMarks.since(o))
		if not its:
			return
	elif used and used.at >= struck and not used.id.begins_with("h:"):
		its = SkillMoves.at(used.id, Fray.t() - used.at)
	# (Bows are drawn: all else that shoots is pointed.)
	if not its and _shot and _style == "draw":
		its = SkillMoves.hold("bow", Fray.t() - struck)
	elif not its and _shot:
		its = SkillMoves.hold("flick" if _beat % 2 else "point", Fray.t() - struck)
	elif not its and not _shot and _struck != null and blow()[0]:
		its = SkillMoves.hold(blow()[0], Fray.t() - struck)
	if not its and _busy <= 0 and _battle.fighters.won < 3:
		its = SkillMoves.joy(_nth(), _battle.fighters.won)
	if its.has("up") or _hops:
		_hops = its.has("up")
		_lean.position.y = its.get("up", 0.0)
	if not its:
		return
	_hold(its, its.k)


# The Sweeping Slash: their arm carries what they hold round the half circle, and the whole of them turns with it.
func _sweep() -> void:
	var s := _battle.sweep.of(o)
	if s.is_empty() or _down:
		return
	var arm := Sweep.arm(s)
	_lean.basis = Basis(Vector3.UP, -arm.off * 0.32 * arm.k) * Basis(Vector3(sin(s.a), 0, -cos(s.a)), -0.14 * arm.k)
	_lean.position.y = 0
	var into := (_lean.transform * _figure.transform).affine_inverse()
	_figure.wield(into * (arm.spot as Vector3), (into.basis * (arm.way as Vector3)).normalized(), (into.basis * Vector3.UP).normalized(), arm.k)


# Struck by that slash, a monster reels back. (The troll sways in his own way.)
func _reel() -> void:
	if OwnMoves.is_troll(o):
		return
	var k := _battle.fx.reels(o) if not _down else 0.0
	var a := Fray.num(o, "kbA")
	var much := Sweep.REEL * k * (0.4 if Fray.yes(o.get("boss")) else 1.0)
	if not k and _pack and not _down and Fray.moves:
		# (The arrow gone, whoever drew the bow rocks back.)
		k = OwnMoves.kick(o, _pack)
		a = -_yaw - PI / 2
		much = k
	if not k and not _down and Fray.moves and Fray.num(o, "daze") > 0:
		# (Dazed, they sway round and round.)
		k = minf(1, Fray.num(o, "daze") / 0.25)
		a = Fray.R.t * 4.6
		much = (0.06 if Fray.yes(o.get("boss")) else 0.17) * k
	if not k and not _reeled:
		return
	_reeled = k > 0
	_lean.basis = Basis(Vector3(sin(a), 0, -cos(a)), much) * Basis.from_scale(Vector3.ONE * (_size if _beast else 1.0))


## Where its head is in the level, or Vector3.INF.
func head() -> Vector3:
	var at := _figure.head() if _figure else Vector3.INF
	return _figure.global_transform * at if at != Vector3.INF else at


## How long ago it noticed the party, in seconds of the battle (INF: long ago, or not yet).
func noticed() -> float:
	var since: float = Fray.R.t - _woke
	return since if since >= 0 and since < Startle.LASTS and not _down and Fray.moves else INF


# Noticing the party, a monster gives a start: a hop, before it comes. (Not a troll or a chief: nothing startles them.)
func _start_up() -> float:
	if not Fray.yes(o.get("aggro")):
		_woke = INF
	elif _woke == INF:
		var big: bool = Fray.yes(o.get("boss")) or OwnMoves.is_troll(o)
		_woke = -INF if _fresh or big else Fray.R.t + Startle.wait(o)
	_fresh = false
	return Startle.hop(noticed()) * _size


# Struck, they flinch: over whatever they do, and under what their arms are at (a skill, a slash, a shield held up). A boss
# hardly does, and not at all while about to strike.
func _flinch() -> void:
	var k := 0.0 if _down else _battle.fx.flinch(o)
	if k and Fray.yes(o.get("boss")):
		k = 0.0 if o.get("windup") or o.get("cast") or o.get("charge") or o.get("aim") else k * 0.45
	if not k and not _flinched:
		return
	_flinched = k != 0
	var a := _battle.fx.flinch_way(o) if k else 0.0
	_figure.flinch(Vector3(cos(a), 0, sin(a)).rotated(Vector3.UP, -_figure.rotation.y), k)


## A shape of one colour: 1 black, 2 white, 0 themself again.
func ink(how: int) -> void:
	if _beast:
		_beast.ink(how)
	else:
		_figure.ink(how)


# Lying asleep in the Mist, or sitting down for a rest.
func _rest(gone: float) -> void:
	var R := Fray.R
	var mist: Variant = R.get("mist")
	var until := Fray.num(mist, "sleepUntil") if mist else 0.0
	var sleeping: bool = until > 0 and not R.get("over") and not _down
	if _recline < 0:
		_recline = 1.0 if sleeping and until - R.t < 3 else 0.0
	var nth := _nth()
	var how := nth % 3
	# (Each in their own time: nobody sits down, lies down or gets up on the same beat as the others.)
	var own := 1.0 - 0.17 * (nth % 4)
	_recline = clampf(_recline + gone * (0.95 * own if sleeping else -3.4), 0, 1)
	# They sit down first, and lie down from there.
	var tilt := smoothstep(0.38, 1, _recline)
	if tilt > 0:
		_figure.rotation.y = lerp_angle(_figure.rotation.y, [0.0, -1.25, 1.25][how], tilt)
		# (Their heads lie each another way, about the fire.)
		var turn := Basis(Vector3.UP, [0.45, 1.25, -1.15][how] * tilt)
		_lean.basis = turn * Basis(Vector3.RIGHT, -tilt * 1.52)
		_lean.position = turn * Vector3(0, 0, tilt * 0.66)
	elif _lean.position.z:
		_lean.transform = Transform3D.IDENTITY
	_figure.put_away(tilt >= 0.45)
	ringed = not _down and not sleeping
	var sits: bool = Fray.yes(R.get("rest")) and not _down and o.get("state") != "march"
	_sat = clampf(_sat + gone * (1.9 * own if sits else -4.0 * own), 0, 1)
	var down := maxf(smoothstep(0, 1, _sat), smoothstep(0, 0.36, _recline) * (1 - tilt) if sleeping else 0.0)
	_figure.sit(down, how)
	_figure.curl(tilt, how)
	if tilt > 0:
		# (Their hips stay by the ground all the way down.)
		var high := lerpf(_figure.SEAT, [0.13, 0.17, 0.17][how], tilt) * _figure.tall() + 0.014 * tilt * sin(R.t * 2.2 + o.x)
		_lean.position.y += high - (_lean.transform * (_figure.transform * _figure.hips())).y
	if down <= 0 and tilt <= 0:
		return
	# Their hands rest on their knees, and what they fight with lies across their lap; asleep, one is under the head.
	var tall := _figure.tall()
	if down > 0:
		_figure.reach("off", [Vector3(0.3, 0.23, 0.24), Vector3(0.17, 0.42, 0.22), Vector3(0.14, 0.42, 0.24)][how] * tall, down)
		_figure.wield([Vector3(-0.16, 0.27, 0.26), Vector3(-0.16, 0.27, 0.26), Vector3(-0.3, 0.12, 0.12)][how] * tall, ([Vector3(1, 0.05, 0.25), Vector3(1, 0.12, 0.3), Vector3(-0.1, -0.02, 1)][how] as Vector3).normalized(), Vector3.UP, down)
	if tilt > 0:
		_figure.reach("off", [Vector3(0.05, 0.58, 0.13), Vector3(-0.07, 0.98, 0.11), Vector3(0.13, 1.03, 0.08)][how] * tall, tilt)
		_figure.reach("main", [Vector3(-0.07, 0.63, 0.13), Vector3(-0.13, 1.03, 0.08), Vector3(0.07, 0.98, 0.11)][how] * tall, tilt)


# Which one of the party they are.
func _nth() -> int:
	var i := 0
	while i < Fray.R.units.size() and not is_same(Fray.R.units[i], o):
		i += 1
	return i


## Faint while they hide, or while a heal being aimed does not reach them.
func fade(much: float) -> void:
	_figure.fade(much)


## The green flow round a champion while a heal over time works on them.
## first: there at once, too faint to see (fighters.gd).
func flow(dt: float, first := false) -> void:
	var left := 0.0
	for h: Dictionary in Fray.list(o, "hots"):
		left = maxf(left, h.left)
	var want := 0.0 if _down else minf(1, left / 2)
	_flows = 0.021 if first else _flows + (want - _flows) * minf(1, dt * 4)
	if _flows <= 0.02:
		if _flow:
			_flow.visible = false
		return
	if not _flow:
		_flow = HealFlow.new()
		add_child(_flow)
	_flow.visible = true
	(_flow as HealFlow).step(_flows, dt)


## Seen as a ghost of a champion: a shadow clone, or one of the dead that fights for the party.
func ghostly(tint: Color) -> void:
	var c := tint.srgb_to_linear()
	_figure.fade(0.55)
	_figure.tint(Vector4(c.r, c.g, c.b, 1))
	ring_hue = Color("#9dff9a" if o.get("minion") else "#b69cff")
