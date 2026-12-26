## People at work and at play in the streets: porters, wood carriers, friends with their ale, children at ball
## (js/square3dresidents.js). Looks only: nobody can talk to them.
class_name Residents
extends Pieces

const ROUTES := {
	inn = ["basket", 0.0, 49.3, 6.3, -0.65],
	east = ["basket", 42.0, 12.6, 5.75, -0.2],
	wood = ["wood", -33.3, -1.2, 0.0, -8.4],
	ale = ["ale", -21.5, -14.5, 3.3, 1.6],
	ale2 = ["ale", -21.6, -13.4, 2.25, 1.3],
}
const GAMES := [[-18.65, 46.26], [-42.24, -21.94]]
const GROWN := 1.8 / 1.43  ## they are made 1.43 tall, and stand as tall as everyone in the streets (Folk.GROWN)
const BOOT := 0x372425
const LINEN := 0xffdb9d

var town: Town
var _time := 0.0


func _init(of: Town) -> void:
	super(Shapes.tube(0.5, 0.5, 1, 8), 320)
	town = of


func step(dt: float) -> void:
	_time += dt
	begin()
	if town.phase == "day":
		for g: Array in GAMES:
			_play(g[0], g[1])
	if town.phase != "night":
		_lane("inn", 0x617248, 1.6)
		_lane("east", 0x943e28, 1.3)
		_lane("wood", 0x406066, 2)
	if town.phase in ["dusk", "night"]:
		_lane("ale", 0x953c29, 1)
		_lane("ale2", 0x6b713c, 2.5)
	done()


func _seen(x: float, z: float, r: float) -> bool:
	return town.sees(Vector3(x, town.ground.height(x, z) + 0.8, z), r)


# Ease into the turn at each end. Keep the stagger perpendicular to the lane.
func _lane(which: String, coat: int, offset: float) -> void:
	var r: Array = ROUTES[which]
	var way := Vector2(r[3], r[4])
	var length := way.length()
	if not _seen(r[1] + way.x / 2, r[2] + way.y / 2, length / 2 + 2):
		return
	var ale: bool = r[0] == "ale"
	var phase := offset + (_time * (1.4 if ale else 2.12)) / length
	var u := (1 - cos(phase)) / 2
	var sway := sin(phase * 5) * 0.18 if ale else 0.0
	_person(
		r[1] + way.x * u - way.y * sway / length,
		r[2] + way.y * u + way.x * sway / length,
		atan2(way.x, way.y) + PI * (1 - clampf(sin(phase) * 4, -1, 1)) / 2,
		coat,
		r[0],
		sin(phase) * sin(_time * 6 / GROWN + offset),
		sway * 0.83,
		0.12 * sin(_time * 2 + offset) if ale else 0.0
	)


func _play(x: float, z: float) -> void:
	if not _seen(x, z, 3.6):
		return
	var phase := fmod(_time * 0.65 + x + 50.5, 2)
	var u := fmod(phase, 1)
	var side := 1 if phase < 1 else -1
	var rise := 0.205 * pow(cos(u * PI), 6)
	for s: int in [-1, 1]:
		_person(x + s * 1.89, z, -s * PI / 2, 0x436675 if s > 0 else 0xae4726, "child", 0.32 * sin(_time * 4), s * 0.055, rise)
	var up := town.ground.height(x, z) + 0.64 * GROWN + 4 * u * (1 - u) * 1.27
	stand(Transform3D(Basis(Vector3.BACK, _time * 4), Vector3(x + side * 1.68 * (2 * u - 1), up, z)))
	piece(0x894223, Vector3.ZERO, Vector3(0.2, 0.17, 0.2))
	piece(LINEN, Vector3.ZERO, Vector3(0.207, 0.021, 0.207))


func _person(x: float, z: float, yaw: float, coat: int, kind: String, stride: float, lean: float, lift: float) -> void:
	if not _seen(x, z, 2) or not town.ground.is_open(x, z):
		return
	var child := kind == "child"
	var ale := kind == "ale"
	var skin := 0xb87853 if kind == "wood" or coat == 0x436675 else 0xecac7c
	var at := Vector3(x, town.ground.height(x, z), z)
	var size := Basis.from_scale(Vector3.ONE * (0.67 if child else 1.0) * GROWN)
	stand(Transform3D(Basis(Vector3.UP, yaw) * size, at))
	piece(0x403336, Vector3(0, 0.025, 0), Vector3(0.61, 0.014, 0.41))
	var bob := 0.025 * absf(stride)
	for s: int in [-1, 1]:
		var step := s * stride
		piece(0x514244, Vector3(s * 0.1, 0.32, 0.085 * step), Vector3(0.154, 0.47, 0.16), -step * 0.4)
		piece(BOOT, Vector3(s * 0.1, 0.12 + 0.04 * maxf(0, step), 0.17 * step + 0.025), Vector3(0.17, 0.18, 0.23))
	stand(Transform3D(Basis(Vector3.UP, yaw) * Basis(Vector3.BACK, lean) * size, at))
	piece(coat, Vector3(0, 0.74 + bob, 0), Vector3(0.43, 0.52, 0.34))
	piece(BOOT, Vector3(0, 0.68 + bob, 0), Vector3(0.444, 0.08, 0.35))
	piece(LINEN, Vector3(0, 0.985 + bob, 0), Vector3(0.36, 0.09, 0.31))
	piece(skin, Vector3(0, 1.16 + bob, 0.025), Vector3(0.335, 0.31, 0.327))
	piece(BOOT, Vector3(0, 1.285 + bob, -0.012), Vector3(0.375, 0.16, 0.36))
	piece(coat, Vector3(0, 1.38 + bob, -0.038), Vector3(0.39, 0.105, 0.38), 0, 0.13)
	for s: int in [-1, 1]:
		piece(BOOT, Vector3(s * 0.068, 1.17 + bob, 0.18), Vector3(0.033, 0.045, 0.035))
		var reach := 0.26 if child else (-0.17 * stride if ale and s < 0 else 0.285)
		var raised := lift if child else (0.12 + lift if ale and s > 0 else 0.0)
		piece(
			coat,
			Vector3(s * 0.242, 0.833 + bob + raised * 0.5, reach / 2),
			Vector3(0.15, 0.365, 0.16),
			-atan2(reach, 0.23 - raised),
			s * 0.08
		)
		piece(skin, Vector3(s * 0.233, 0.727 + bob + raised, reach), Vector3(0.117, 0.13, 0.117))
	if child:
		return
	if ale:
		piece(0x91532c, Vector3(0.24, 0.906 + bob + lift, 0.36), Vector3(0.156, 0.213, 0.156))
		piece(LINEN, Vector3(0.24, 1.02 + bob + lift, 0.36), Vector3(0.16, 0.035, 0.16))
	elif kind == "wood":
		for p: Array in [[0.79, 0.26], [0.79, 0.415], [0.93, 0.34]]:
			piece(0x5b341e, Vector3(0, p[0] + bob, p[1]), Vector3(0.15, 0.78, 0.15), 0, PI / 2)
			for s: int in [-1, 1]:
				piece(0xdf9e58, Vector3(s * 0.39, p[0] + bob, p[1]), Vector3(0.127, 0.012, 0.127), 0, PI / 2)
	else:
		piece(0xb77636, Vector3(0, 0.777 + bob, 0.352), Vector3(0.443, 0.242, 0.334))
		for y: float in [0.69, 0.85, 0.899]:
			piece(0x73401c, Vector3(0, y + bob, 0.352), Vector3(0.46, 0.028, 0.35))
		for s: int in [-1, 0, 1]:
			piece(0xb3321c if s else 0xe7b549, Vector3(s * 0.12, 0.922 + bob, 0.36), Vector3(0.13, 0.105, 0.127))
