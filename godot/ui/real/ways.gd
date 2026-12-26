# Walking in Stonebridge for the screens: the rules' own (rules/town/stonebridge*.gd), with spots as Vector2(x, z).
# A whole way is looked for a little in each picture, the player's first, so that no phone stands still for it.
extends RefCounted

const Block := preload("res://rules/town/stonebridgeblock.gd")
const Route := preload("res://rules/town/stonebridgeroute.gd")
const Walk := preload("res://rules/town/stonebridgewalk.gd")

const MINE := 5000  # how long a picture may look for the player's way, in millionths of a second
const THEIRS := 1500  # and for everyone else's

var _slip := {}
var _mine: Search
var _theirs: Array[Search] = []


## A way being looked for: once `done`, `way` has the corners to head for in turn, the last the goal (or the nearest
## spot to it one can stand on); none when there is no way.
class Search:
	var done := false
	var way: Array[Vector2] = []
	var goal: Vector2
	var _route: Route

	func _init(from: Vector2, to: Vector2) -> void:
		goal = to
		_route = Route.new(from.x, from.y, to.x, to.y)

	func look(most: int) -> void:
		var end := Time.get_ticks_usec() + most
		while not done and Time.get_ticks_usec() < end:
			if _route.look(40):
				done = true
				way.assign(_route.way.map(func(p: Array) -> Vector2: return Vector2(p[0], p[1])))


func _init() -> void:
	Block.warm()


## Whenever what is built changes.
func standing(plots: Array) -> void:
	Block.standing(plots)


func blocked(p: Vector2) -> bool:
	return Block.blocked(p.x, p.y)


## The nearest open ground.
func beside(p: Vector2) -> Vector2:
	for r in range(1, 40):
		for i in 16:
			var at := p + Vector2.from_angle(TAU * i / 16) * r * 0.25
			if not blocked(at):
				return at
	return p


## One move: straight on if it can, else sliding along whatever is in the way.
func walk(from: Vector2, by: Vector2) -> Vector2:
	var p := Walk.walk(from.x, from.y, by.x, by.y)
	return Vector2(p[0], p[1])


## One move by the stick: caught on something small it goes round it.
func steer(at: Vector2, by: Vector2) -> Vector2:
	var p := Walk.steer(at.x, at.y, by.x, by.y, _slip)
	_slip = p.slip
	return Vector2(p.x, p.z)


## Looks for the player's way (the last one asked for is the only one), or for someone else's.
func find(from: Vector2, to: Vector2, mine := false) -> Search:
	var s := Search.new(from, to)
	if mine:
		_mine = s
	else:
		_theirs.append(s)
	return s


## Goes on looking; once in each picture.
func look() -> void:
	if _mine:
		_mine.look(MINE)
		if not _mine.done:
			return
		_mine = null
	while _theirs and (_theirs[0].done or _theirs[0].get_reference_count() < 2):
		_theirs.pop_front()  # (found, or nobody waits for it any more)
	if _theirs:
		_theirs[0].look(THEIRS)
