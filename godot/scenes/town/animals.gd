## The market's animals: cats on carts and stalls, birds that fly up as you come, hounds at someone's heel
## (js/square3dpets.js). Looks only.
class_name Animals
extends Pieces

const CARTS := [[2.45, 12.6, -2.806, -0.43, 0xcb6835], [-16.0, 3.0, 1.926, 0.43, 0x302830]]
const BIRDS := [[0.0, 7.0], [0.65, 7.46], [-0.58, 7.6], [-1.0, 6.76], [-6.0, -2.0], [-6.4, -2.48], [6.0, 2.0], [6.57, 1.6]]
const PIGEON := 0.6  ## how large they are next to how they are made: a third of a metre from beak to tail
const CREAM := 0xffe2af
const DARK := 0x302830

var town: Town
var _time := 0.0
var _cats: Array[Array] = []
var _birds: Array[Dictionary] = []
var _hounds := {}


func _init(of: Town) -> void:
	super(Shapes.ball(1, 6, 4), 256)
	town = of
	for c: Array in CARTS:
		var a: float = c[2]
		_cats.append([Vector3(c[0] + c[3] * cos(a) - 1.17 * sin(a), 0.795, c[1] - c[3] * sin(a) - 1.17 * cos(a)), a + 2, c[4]])
	for m: Array in town.data.placed["market-stall"]:
		if m[9] >= 8 and m[9] <= 9:
			var top: float = m[10] + m[4] * town.data.models["market-stall"].box[4] - 0.04
			_cats.append([Vector3(m[9], top, m[11]), -1.9, DARK if m[11] > 8 else 0xd08b52])
	for i in BIRDS.size():
		_birds.append({at = Vector2(BIRDS[i][0], BIRDS[i][1]), yaw = i * 2.4, flight = 0.0, way = Vector2.ZERO})


func _stand(at: Vector3, yaw: float, size := 1.0) -> bool:
	stand(Transform3D(Basis(Vector3.UP, yaw) * Basis.from_scale(Vector3.ONE * size), at))
	return town.sees(at + Vector3.UP * 0.3, 1)


func step(dt: float) -> void:
	_time += dt
	begin()
	for c in _cats:
		_cat(c[0], c[1], c[2])
	_follow(dt)
	_flock(dt)
	done()


func _cat(at: Vector3, yaw: float, coat: int) -> void:
	if not _stand(at, yaw):
		return
	var sway := sin(_time * 1.8 + at.x) * 0.05
	piece(coat, Vector3(0, 0.19, -0.045), Vector3(0.16, 0.225, 0.17))
	piece(CREAM, Vector3(0, 0.21, 0.065), Vector3(0.105, 0.18, 0.08))
	piece(coat, Vector3(0, 0.42, 0.09), Vector3(0.148, 0.135, 0.128))
	for s: int in [-1, 1]:
		piece(coat, Vector3(s * 0.088, 0.53, 0.085), Vector3(0.05, 0.1, 0.05), 0, -s * 0.16)
		piece(0xffd85a, Vector3(s * 0.053, 0.43, 0.202), Vector3(0.018, 0.015, 0.015))
		piece(CREAM, Vector3(s * 0.068, 0.04, 0.11), Vector3(0.053, 0.043, 0.075))
	piece(coat, Vector3(0.145, 0.065, -0.125), Vector3(0.05, 0.05, 0.175))
	piece(CREAM, Vector3(0.165 + sway, 0.066, 0.088), Vector3(0.045, 0.045, 0.104))


# A hound keeps the same owner when the camera turns. If the corner is tight it waits for a clear approach
# instead of walking through the wall.
func _follow(dt: float) -> void:
	var shown := 0
	for who: Variant in _hounds.keys():
		if not town.folk.shows(who):
			_hounds.erase(who)
	for who: Variant in town.folk.walkers():
		var f: Figure = town.folk.figure(who)
		var m := Vector2(f.position.x, f.position.z)
		var dog: Dictionary = _hounds.get(who, {})
		if dog.is_empty() or m.distance_to(dog.at) > 3:
			var at := m - Vector2(sin(f.yaw + 0.54), cos(f.yaw + 0.54)) * 0.93
			if not town.ground.clear(m, at):
				continue
			dog = {at = at, yaw = f.yaw + 0.54, coat = 0x956243 if m.x < 0 else 0xcd9659}
			_hounds[who] = dog
		var way: Vector2 = m - dog.at
		var r := way.length()
		var go := minf(dt * 2.8, maxf(0, r - 0.88))
		if go > 0 and town.ground.clear(dog.at, dog.at + way * go / r):
			dog.at += way * go / r
			dog.yaw = atan2(way.x, way.y)
		shown += 1
		if shown > 2:
			break
		if r >= 0.48 and _stand(Vector3(dog.at.x, town.ground.height(dog.at.x, dog.at.y), dog.at.y), dog.yaw):
			_hound(dog.coat, sin(_time * 15) * 0.42 if go > 0 else 0.0)


func _hound(coat: int, stride: float) -> void:
	piece(coat, Vector3(0, 0.34, 0), Vector3(0.17, 0.17, 0.35))
	piece(CREAM, Vector3(0, 0.39, 0.215), Vector3(0.144, 0.194, 0.122))
	piece(coat, Vector3(0, 0.545, 0.27), Vector3(0.17, 0.17, 0.17))
	piece(CREAM, Vector3(0, 0.5, 0.417), Vector3(0.1, 0.084, 0.113))
	piece(DARK, Vector3(0, 0.524, 0.514), Vector3(0.053, 0.047, 0.04))
	for s: int in [-1, 1]:
		piece(DARK, Vector3(s * 0.137, 0.532, 0.23), Vector3(0.054, 0.145, 0.09), 0, s * 0.21)
		piece(DARK, Vector3(s * 0.073, 0.571, 0.413), Vector3(0.024, 0.024, 0.021))
		for e: int in [-1, 1]:
			piece(coat, Vector3(s * 0.09, 0.171, e * 0.193), Vector3(0.06, 0.19, 0.065), stride * s * e)
	piece(coat, Vector3(0.06 * sin(_time * 9), 0.455, -0.352), Vector3(0.058, 0.205, 0.052), -0.66)


func _flock(dt: float) -> void:
	var you := Vector2(town.hero.x, town.hero.z)
	for b in _birds:
		var at: Vector2 = b.at
		if not town.ground.is_open(at.x, at.y):
			continue
		var off := at - you
		if not b.flight and off.length() < 2.35:
			for turn: float in [0.0, 0.7, -0.7, 1.4, -1.4]:
				var a := atan2(off.x, off.y) + turn
				var way := Vector2(sin(a), cos(a)) * 2.8
				if town.ground.clear(at, at + way):
					b.merge({way = way, yaw = a, flight = 0.001}, true)
					break
		if b.flight:
			b.flight = minf(1, b.flight + dt * 1.3)
			if b.flight == 1:
				b.at += b.way
				b.flight = 0.0
		var f: float = b.flight
		var here: Vector2 = b.at + b.way * f
		if _stand(Vector3(here.x, town.ground.height(here.x, here.y) + sin(f * PI) * 1.55, here.y), b.yaw, PIGEON):
			_bird(f > 0, 0.0 if f else pow(maxf(0, sin(_time * 3 + b.yaw)), 6))


func _bird(flies: bool, peck: float) -> void:
	piece(0x8892a7, Vector3(0, 0.134, 0), Vector3(0.109, 0.108, 0.195), -0.2)
	piece(0x376468, Vector3(0, 0.245 - 0.1 * peck, 0.117 + 0.055 * peck), Vector3(0.078, 0.104, 0.077))
	piece(0xf3ad66, Vector3(0, 0.232 - 0.112 * peck, 0.203 + 0.055 * peck), Vector3(0.03, 0.026, 0.056))
	piece(0x424760, Vector3(0, 0.17, -0.175), Vector3(0.091, 0.035, 0.123), 0.23)
	var a := sin(_time * 32) * 1.05
	for s: int in [-1, 1]:
		if flies:
			piece(0xa0aaca, Vector3(s * (0.064 + 0.16 * cos(a)), 0.174 + 0.16 * sin(a), 0), Vector3(0.193, 0.028, 0.11), 0, s * a)
		else:
			piece(0x555e79, Vector3(s * 0.082, 0.147, -0.034), Vector3(0.047, 0.077, 0.142), 0.22)
