## How hits, steps and swings feel (js/fx.js, js/hitfx.js): lunges, being knocked back, sparks and blood, a nudge
## of the camera, the glint of a blow and the ground it breaks. Only to be seen.
class_name Fx

var parts: Array[Dictionary] = []
var glints: Array[Dictionary] = []
var slams: Array[Dictionary] = []
var _blows := {}  # the last blow each one took (by Fray.id): whether it was a big one, and when it killed
var _shake := 0.0
var _way := 0.0
var _swung := 0.0
var _hold := 0.0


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
		"burst":
			burst(a[0], a[1], a[2], a[3], a[4], a[5] if a.size() > 5 else null)
		"shake":
			shake(a[0])
		"freeze":
			_hold = maxf(_hold, minf(0.08, a[0]))
		"slam":
			burst(a[0], a[1], "#6d5a48", 14, 120)
			shake(4)
			slams.append({x = a[0], y = a[1], r = a[2], at = Fray.R.t})


# The target is knocked back a touch, and sparks fly.
func _hit(o: Dictionary, from: Variant, col: String, big: Variant) -> void:
	var t: float = Fray.R.t
	var known: bool = from is Dictionary and from.get("x") != null
	o.kbAt = t
	o.kbA = atan2(o.y - from.y, o.x - from.x) if known else randf() * 7
	_blows[Fray.id(o)] = {big = Fray.yes(big), fell = t if o.hp <= 0 else null}
	# (scenes/effects/ may have sparks of its own for it)
	var own: bool = Effects.lines("a:big" if Fray.yes(big) else "a:hit", "hit") != null
	if not own:
		burst(o.x, o.y - 6, "#ffd9a0", 4 if big else 2, 170 if big else 120, o.kbA)
		burst(o.x, o.y - 6, col, 6 if big else 3, 110 if big else 70, o.kbA)
	if big and (o.get("c") or o.get("boss")):
		shake(2.5)
	if own:
		return
	if glints.size() >= 16:
		glints.pop_front()
	glints.append({x = o.x, y = o.y, at = t, big = Fray.yes(big), a = o.kbA if known else 0.6})


## A spray of sparks, mostly away from the blow when a direction is given.
func burst(x: float, y: float, col: String, n: int, speed: float, way: Variant = null) -> void:
	for i in n:
		var a: float = randf() * 7 if way == null else way + (randf() - 0.5) * 1.8
		var v := speed * (0.4 + randf() * 0.8)
		parts.append({x = x, y = y, vx = cos(a) * v, vy = sin(a) * v - 20, t = 0.0, life = 0.2 + randf() * 0.3, c = Pen.hue(col), s = 2 + randf() * 2.5})
	if parts.size() > 240:
		parts = parts.slice(-240)


func shake(v: float) -> void:
	if v > _shake:
		_shake = v
		_swung = 0
		_way = randf() * 7


## A heavy blow lands: whether the fight stands still for this picture, dt seconds long, while the view goes on.
## Whoever moves the fight on asks once a picture, before it does.
func held(dt: float) -> bool:
	if _hold <= 0 or not Fray.moves:
		_hold = 0
		return false
	_hold -= dt
	return true


## The camera's nudge: one push that swings back and settles, never a rattle.
func jolt() -> Vector2:
	return Vector2.from_angle(_way) * _shake * cos(_swung * 34) if _shake >= 0.1 and Fray.moves else Vector2.ZERO


## Where to draw o, from where it stands: its lunge and how it is knocked back.
func offset(o: Dictionary) -> Vector2:
	if not Fray.moves:
		return Vector2.ZERO
	var out := Vector2.ZERO
	var t: float = Fray.R.t
	var p := (t - Fray.num(o, "lgAt", -9)) / 0.2
	if p >= 0 and p < 1:
		out += Vector2.from_angle(o.lgA) * sin(p * PI) * 6
	var blow: Dictionary = _blows.get(o.get("vid"), {})
	if o.dead:
		# Thrown back by the blow that killed it, and there it lies.
		var f := Fray.unit((t - blow.fell) / 0.35) if blow and blow.fell != null else 0.0
		return Vector2.from_angle(Fray.num(o, "kbA")) * 11 * (1 - pow(1 - f, 3))
	var big: bool = blow.get("big", false)
	var q := (t - Fray.num(o, "kbAt", -9)) / (0.2 if big else 0.15)
	if q >= 0 and q < 1:
		out += Vector2.from_angle(o.kbA) * (1 - q) * (6.0 if big else 3.5)
	return out


## How strongly a figure lights up as it is struck, 0 to 1.
static func flash(o: Dictionary) -> float:
	return 0.0 if o.dead or not Fray.moves else Fray.unit((Fray.num(o, "hitT") - 0.04) * 6)


func tick(dt: float) -> void:
	_shake *= pow(0.0004, dt)
	_swung += dt
	var slow := pow(0.05, dt)
	for p in parts:
		p.t += dt
		p.x += p.vx * dt
		p.y += p.vy * dt
		p.vx *= slow
		p.vy = p.vy * slow + 160 * dt
	if parts:
		parts = parts.filter(func(p: Dictionary) -> bool: return p.t < p.life)
