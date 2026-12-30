## The tank's Sweeping Slash as it is seen: the sword arm carries the blade round the half circle, a dark-rimmed, white-hot
## trail follows it, and where it meets monsters the fight stands still for four pictures, two of them only black and
## white; then they reel back, lit up. The rules strike at once: all this comes a tenth of a second later, together.
## Only to be seen.
class_name Sweep
extends Node3D

const TURNS := [[0.0, 50.0], [0.045, 98.0], [0.1, 0.0], [0.15, -98.0], [0.3, -112.0]]  ## [seconds, how far the blade is from straight ahead, in degrees: on their right first]
const LANDS := 0.1  ## when it meets what stands before them
const LASTS := 0.42  ## until their arm is their own again
const FREE := 0.27  ## from here on it goes back
const FADES := [0.13, 0.36]  ## the trail: from when it fades, and when it is gone
const FRAME := 1.0 / 60
const FREEZE := 3 * FRAME - 0.002  ## how long the fight stands still after the picture it lands in: four in all
const HIGH := [0.86, 0.6]  ## how high the hand is as the blow begins, and as it ends
const FAR := 0.44  ## and how far from the middle of them
const TILT := 0.13  ## how much lower the trail lies where the blow ends
const REEL := 0.42  ## how far back a monster leans, in radians
const REELS := 0.3  ## seconds

var _battle: BattleView
var _met := {}
var _now: Array[Dictionary] = []  # the slashes going on: {u, a, r, t, hit, lead}
var _arc := MeshInstance3D.new()
var _paint := ShaderMaterial.new()
var _ink := 0  # this picture is only black and white: 1 white behind, 2 black behind
var _ink_left := 0.0
var _inked: Array[Fighter] = []
var _back := Color.BLACK
var _unseen := 2  # so many pictures more in which the trail is drawn unseen (a phone stands still for a new shader)


func _init(of: BattleView) -> void:
	_battle = of
	var flat := PlaneMesh.new()
	flat.size = Vector2.ONE * 2
	_paint.shader = load("res://scenes/battle/sweep.gdshader")
	_paint.render_priority = 5
	_arc.mesh = flat
	_arc.material_override = _paint
	_arc.layers = Paint.MAIN | Paint.INK
	_arc.scale = Vector3.ONE * 0.01
	add_child(_arc)


## The slash champion o is at, or {}.
func of(o: Dictionary) -> Dictionary:
	for s in _now:
		if is_same(s.u, o):
			return s
	return {}


# How far the blade is round, from straight ahead, t seconds into the blow (below 0: to their left).
static func _round(t: float) -> float:
	for i in range(1, TURNS.size()):
		if t < TURNS[i][0]:
			return deg_to_rad(remap(t, TURNS[i - 1][0], TURNS[i][0], TURNS[i - 1][1], TURNS[i][1]))
	return deg_to_rad(TURNS[-1][1])


## Where a slash has the hand (from their feet) and which way the blade points, and how much of that their arm does.
static func arm(s: Dictionary) -> Dictionary:
	var off := _round(s.t)
	var way := Vector3(cos(s.a + off), 0, sin(s.a + off))
	var k := Fray.unit((s.t - TURNS[1][0]) / (TURNS[3][0] - TURNS[1][0]))
	return {
		spot = way * FAR + Vector3(0, lerpf(HIGH[0], HIGH[1], k), 0), way = (way + Vector3(0, -0.12, 0)).normalized(), off = off,
		k = smoothstep(0, 0.04, s.t) * (1 - smoothstep(FREE, LASTS, s.t)),
	}


## Before anything else of a picture: slashes that have just begun. (What the rules told since the last one is in fx.)
func look() -> void:
	if _inked:
		for f in _inked:
			if is_instance_valid(f):
				f.ink(0)
		_inked.clear()
		_battle.camera.cull_mask = Paint.MAIN
		_battle.light.env.background_color = _back
	var here := {}
	for f: Dictionary in Fray.R.fx:
		if f.k != "sweep":
			continue
		var key := Fray.id(f)
		here[key] = true
		if not _met.has(key) and Fray.moves and Effects.on:
			_begin(f)
	_met = here


func _begin(f: Dictionary) -> void:
	for u: Dictionary in Fray.R.units:
		if u.dead or absf(u.x - f.x) > 14 or absf(u.y - f.y) > 14:
			continue
		f.own = true
		var had := of(u)
		if had:
			_now.erase(had)
			_battle.fx.land(had.hit)
		var hit := _battle.fx.sent(u, LANDS, true)
		_now.append({u = u, a = f.a, r = f.r, t = 0.0, hit = hit, lead = is_same(u, _battle.watched()[0])})
		return


## dt: seconds of the clock, 0 while the fight stands still.
func step(dt: float, real: float) -> void:
	if not Fray.moves:
		for s in _now:
			_battle.fx.land(s.hit)
		_now.clear()
		_ink = 0
	if _ink:
		_ink_left -= real
		if _ink_left <= 0.001:
			_ink = (_ink + 1) % 3
			_ink_left = FRAME
	for s in _now:
		var was: float = s.t
		s.t += dt
		if was < LANDS and s.t >= LANDS and s.hit:
			# (The blade is where it lands while all stands still, however long the last picture took.)
			s.t = LANDS
			_battle.fx.land(s.hit)
			_battle.fx.shake(2.2)
			if s.lead:
				_battle.fx.freeze(FREEZE)
				_ink = 1
				_ink_left = FRAME
			else:
				_battle.fx.freeze(0.05)
	_now = _now.filter(func(s: Dictionary) -> bool: return s.t < LASTS and not s.u.dead)
	_draw()
	if _ink:
		_only_black_and_white()


func _draw() -> void:
	# (Two at once are rare: the last one shows.)
	var s: Dictionary = _now[-1] if _now else {}
	_unseen = maxi(0, _unseen - 1)
	_arc.visible = _unseen > 0 or (not s.is_empty() and s.t > TURNS[1][0] and s.t < FADES[1])
	if s.is_empty():
		var at := _battle.look
		_arc.position = Vector3(at.x, 0.1, at.z)
		_paint.set_shader_parameter("strong", 0.0)
		return
	var u: Dictionary = s.u
	# It lies as the blade went: high on their right, low on their left.
	var ahead := Vector3(cos(s.a), 0, sin(s.a))
	var left := Vector3(ahead.z, -TILT, -ahead.x).normalized()
	var r: float = s.r * Fray.S * 1.04
	_arc.transform = Transform3D(Basis(ahead * r, left.cross(ahead).normalized() * r, -left * r), Vector3(u.x * Fray.S, (HIGH[0] + HIGH[1]) / 2, u.y * Fray.S))
	_paint.set_shader_parameter("head", -_round(s.t))
	_paint.set_shader_parameter("start", -deg_to_rad(TURNS[1][1]))
	_paint.set_shader_parameter("strong", 1 - smoothstep(FADES[0], FADES[1], s.t))
	_paint.set_shader_parameter("ink", _ink)


# For one picture everybody is a black shape before white, for the next a white one before black.
func _only_black_and_white() -> void:
	_back = _battle.light.env.background_color
	_battle.light.env.background_color = Color.WHITE if _ink == 1 else Color.BLACK
	_battle.camera.cull_mask = Paint.INK
	for f: Node in _battle.fighters.get_children():
		if f is Fighter and f.visible:
			f.ink(_ink)
			_inked.append(f)
