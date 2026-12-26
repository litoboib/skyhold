# Everyone who is out in Stonebridge besides the player's champion: their way through the town by the hour
# (js/townsfolk.js). Who is out and where they mean to be is the rules' (rules/town/townsfolk.gd); here they
# find their way and walk it. Looks only: nothing here changes the save.
extends RefCounted

const Folk := preload("res://rules/town/townsfolk.gd")
const Places := preload("res://rules/town/townplaces.gd")
const J := preload("res://rules/town/js.gd")
const Stone := preload("res://rules/town/stonebridge.gd")
const Ways := preload("res://ui/real/ways.gd")

const STREETS := [42.0, 88.0, 140.0, 180.0, 228.0, 272.0]
const SQUARE := 20.0
const LOOK := 0.12  # seconds from one search for a way to the next

var ways: Ways
var men: Array[Dictionary] = []  # { c, r, at: Vector2, path, moves, duty, pose, face, wait, memo, goal, stall }
var phase := "day"
var talking: Variant = null  # the one who talks with the player, by name, and where the player stands
var you := Vector2.ZERO
var stalls: Array = []  # [door: Vector2, middle: Vector2, kind]
var _time := 0.0
var _look := 0.0


func _init(of: Ways) -> void:
	ways = of


func _spot(p: Array) -> Vector2:
	return Vector2(p[0], p[1])


## Before a place's door, a little to one side of it.
func door(key: String, side := 0.0) -> Vector2:
	var spots: Dictionary = Places.place_spots(Folk.St.S.plots)
	if not spots.has(key):
		return Vector2(0, 11)
	var d := Places.place_door(spots[key])
	var at := Vector2(d.x + d.fz * side, d.z - d.fx * side)
	return Vector2(d.x, d.z) if side and ways.blocked(at) else at


func anywhere() -> Vector2:
	for i in 40:
		var at := _spot(Places.at.callv(Folk.open_spot(STREETS, SQUARE)))
		if not ways.blocked(at):
			return at
	return Vector2(0, 11)


## Puts everyone in town who should be out: whoever is there already stays where they are.
func gather(as_who: Dictionary) -> void:
	var had := {}
	for m in men:
		had[m.c.name] = m
	men = []
	var out := Folk.visible(as_who)
	if talking and not out.any(func(c: Dictionary) -> bool: return c.name == talking) and had.has(talking) and J.has(Folk.St.all_c(), had[talking].c):
		out.append(had[talking].c)
	for c: Dictionary in out:
		var role := Folk.folk_role(c)
		var sort := "%s %s" % [role.r, role.get("at", "")]
		var m: Dictionary = had.get(c.name, {})
		if m.is_empty() or m.sort != sort:
			var at: Vector2 = m.at if m else door(role.at, role.side) if role.get("at") else anywhere()
			m = {at = at, path = [], moves = false, duty = "", pose = "", face = null, wait = randf() * 3, memo = {}, goal = "", retry = 0.0, stop = -1, sort = sort}
		m.c = c
		m.r = role.r
		men.append(m)


## Something was built: nobody is left standing in it, and every way is looked for again.
func make_room() -> void:
	for m in men:
		m.path = []
		m.erase("search")
		m.goal = ""
		m.erase("stall")
		if ways.blocked(m.at):
			m.at = ways.beside(m.at)


func find(name: String) -> Variant:
	for m in men:
		if m.c.name == name:
			return m
	return null


## Where someone stood is given back to the crowd: the champion the player walked as goes on with their day.
func put_back(c: Dictionary, at: Vector2) -> void:
	var role := Folk.folk_role(c)
	men.append({at = at, path = [], moves = false, duty = "", pose = "", face = null, wait = 1.0, memo = {}, goal = "", retry = 0.0, stop = -1, sort = "%s %s" % [role.r, role.get("at", "")], c = c, r = role.r})


func step(dt: float) -> void:
	_time += dt
	_look -= dt
	for m in men:
		m.face = null
		if talking == m.c.name:
			m.moves = false
			m.pose = ""
			m.face = [you.x, you.y]
			continue
		if m.memo.get("phase", phase) != phase or m.get("phase", phase) != phase:
			m.path = []
			m.erase("search")
			m.wait = 0.0
			m.erase("stall")
		m.phase = phase
		var to := Folk.schedule(m.c, phase)
		if to:
			_keep_to(m, to)
		elif m.goal and m.r == "wander":
			m.goal = ""
		if m.get("search") and m.search.done:
			_found(m)
		if m.path:
			_stride(m, dt)
			continue
		m.moves = false
		if to or m.get("search"):
			continue
		if m.r == "patrol":
			m.duty = "patrol"
		elif m.get("stall") != null:
			var s: Array = stalls[m.stall]
			m.duty = {herbs = "herbs", cloth = "cloth"}.get(s[2], "fruit")
			m.face = [s[1].x, s[1].y]
		elif m.memo.get("errand"):
			m.duty = m.errand[0]
			m.pose = m.errand[1]
		else:
			m.duty = "strolling"
			m.pose = ""
		m.wait -= dt
		if m.wait <= 0 and _look <= 0:
			_next(m)


# Sends m to a spot: they set out once their way is found (ways.gd).
func _send(m: Dictionary, to: Vector2) -> void:
	_look = LOOK
	m.search = ways.find(m.at, to)


# There may be no way there: they think again after a while.
func _found(m: Dictionary) -> void:
	var s: Ways.Search = m.search
	m.erase("search")
	m.path = s.way
	if m.path.is_empty() and m.at.distance_to(s.goal) >= 1:
		m.retry = _time + 5
		m.goal = ""
		m.erase("stall")


# Whoever has a post or a home keeps to it.
func _keep_to(m: Dictionary, to: Dictionary) -> void:
	var key := str(to.get("home", to.get("at"))) + str(to.side) + str(to.has("home"))
	if m.goal != key:
		m.pose = ""
		m.duty = Folk.on_the_way(to)
		if _look > 0 or _time < m.retry:
			return
		var at: Vector2
		if to.has("home"):
			var r: Array = Stone.ROWS[to.home]
			var front: float = 0.401 * r[3] + 0.6
			at = Vector2(r[0], r[1]) + Vector2(sin(r[2]), cos(r[2])) * front + Vector2(cos(r[2]), -sin(r[2])) * to.side
		else:
			at = door(to.at, to.side)
		_send(m, at)
		m.goal = key
	if m.goal == key and m.path.is_empty() and not m.get("search"):
		m.duty = to.duty
		m.pose = to.pose
		if to.has("home"):
			for o in men:
				if o != m and o.goal.begins_with(str(to.home)) and o.goal.ends_with("true") and o.path.is_empty():
					m.face = [o.at.x, o.at.y]


# Someone with nowhere to be picks where to go next.
func _next(m: Dictionary) -> void:
	m.pose = ""
	if m.r == "patrol":
		m.stop = (m.stop + 1) % Folk.BEAT.size()
		var stop: Variant = Folk.BEAT[m.stop]
		_send(m, door(stop) if stop is String else _spot(Places.at.callv(stop)))
		m.wait = 2.0
		return
	var free := []
	for i in stalls.size():
		if not men.any(func(o: Dictionary) -> bool: return o.get("stall") == i) and not ways.blocked(stalls[i][0]):
			free.append(i)
	var to := Folk.stroll(m.memo, m.c, phase, free)
	if to.has("stay"):
		m.wait = to.stay
		return
	m.erase("stall")
	m.duty = "strolling"
	if to.has("at"):
		m.errand = [to.duty, to.pose]
		m.duty = to.duty
		_send(m, door(to.at, to.side))
		m.wait = 45.0 if phase == "night" else 4.0
	elif to.has("stall"):
		_send(m, stalls[to.stall][0])
		m.stall = to.stall
		m.memo.browsed = true
		m.duty = "market"
		m.wait = 4.0 + randf() * 4
	else:
		var at := _spot(Places.at.callv(to.spot)) if to.has("spot") else anywhere()
		_send(m, anywhere() if ways.blocked(at) else at)
		m.wait = 2.0 + randf() * 6


func _stride(m: Dictionary, dt: float) -> void:
	m.moves = true
	m.pose = ""
	m.at = m.at.move_toward(m.path[0], Folk.SPEED * dt)
	if m.at == m.path[0]:
		m.path.pop_front()


## For the 3D town (scenes/town/folk.gd show_people()).
func shown() -> Array:
	return men.map(
		func(m: Dictionary) -> Dictionary:
			return {id = m.c.name, c = m.c, x = m.at.x, z = m.at.y, moves = m.moves, pose = m.pose, face = m.face, duty = m.duty}
	)
