# A trial build's big fight test (start.gd), asked for in the settings: the largest band of the goblin road awake round the
# party, beside a hedge, while all three use one skill after another, each as soon as the last is done. Nobody falls and nobody
# moves from the spot. The speed test (speed.gd) then tells what such a fight costs on this very phone, and by itself what the
# skills' effects do. All of it happens in a copy of the town, as in the test room.
extends "res://ui/start/testroom.gd"

const Orders := preload("res://rules/battle/raidorders.gd")
const RoadLand := preload("res://rules/battle/roadland.gd")
const Walk := preload("res://rules/battle/delvewalk.gd")

const AREA := 1  # the Wood: its band is the larger one
const HEDGE := Vector2(1350, 1950)  # where they stand in it
const EACH := 0.8  # seconds from one skill of a champion to the next
const WARM := 3.0  # seconds before anything is measured
const TOUGH := 1.0e6

var speed: Node  # the speed test
var used := {}  # how often each skill was used
var _spots := {}  # where each champion stands
var _next := {}  # when each of them uses a skill again, and which


func _init(game: Node, test: Node) -> void:
	super(game)
	speed = test
	called = "The big fight"
	_leave.text = "Leave the big fight"


## Goes in, waits until it is in full swing, measures, and comes back once the table was read.
func test() -> void:
	enter()
	if not room:
		return
	var mine := room
	await get_tree().create_timer(WARM).timeout
	if room == mine and play.stage.over == null:
		await speed.run(true)
	if room == mine:
		leave()


func _battle(_who: Dictionary) -> F.Battle:
	var S := St.S
	while S.champs.size() < 3 and S.bench:
		S.champs.append(S.bench.pop_front())
	if not S.get("road"):
		S.road = {circles = [], version = 2.0}
	S.road.erase("run")
	var map := RoadLand.road_land(1, AREA)
	map.start = {x = HEDGE.x, y = HEDGE.y}
	Road._wire()
	Raid.start_town(1.0, null, {
		map = map, road = {i = float(AREA), seed = 1.0, layout = Road.trail().areas[AREA], chance = 0.0}, carry = [],
		tougher = Road.trail().foes[AREA],
	})
	var R := F.R
	R.auto = true
	R.fog.seen.fill(1)
	var spots: Array[Vector2] = [HEDGE, HEDGE + Vector2(-30, 40), HEDGE + Vector2(40, 40)]
	for i in R.units.size():
		var u: F.Body = R.units[i]
		u.max *= 20  # (their health is filled up in every picture: no one blow may fell them)
		u.x = spots[i].x
		u.y = spots[i].y
		_spots[u] = spots[i]
		_next[u] = {at = EACH * i / 3, n = 0}
	# The largest band, round them; the others are not there.
	var bands: Array = map.camps.map(func(k: Dictionary) -> Array: return R.gobs.filter(func(o: F.Body) -> bool: return o.camp == k.i))
	bands.sort_custom(func(a: Array, b: Array) -> bool: return a.size() > b.size())
	R.gobs.assign(bands[0])
	var who: Array = R.gobs.duplicate()
	for i in 400:
		var s := HEDGE + Vector2.from_angle(i * 2.4) * (40 + i * 0.6)
		if who and Walk.d_walk(s.x, s.y) and spots.all(func(o: Vector2) -> bool: return o.distance_to(s) > 26):
			spots.append(s)
			var g: F.Body = who.pop_front()
			g.denSleeper = false
			g.x = s.x
			g.y = s.y
			g.hx = s.x
			g.hy = s.y
			g.max = TOUGH
			g.aggro = true
	return R


func _dress() -> void:
	pass


func _process(_dt: float) -> void:
	_leave.visible = room != null and not speed.running
	if not room:
		return
	if F.R != room:
		return _home()
	for g in room.gobs:
		g.hp = g.max
		g.aggro = true
	for u in room.units:
		u.hp = u.max
		u.mp = u.mmax
		u.x = _spots[u].x
		u.y = _spots[u].y
		var turn: Dictionary = _next[u]
		if room.t < turn.at or u.cast:
			continue
		for k: String in ["ccd", "kcd", "rcd", "scd", "hgcd", "wcd", "bcd"]:
			u.set(k, 0.0)
		u.hcd.clear()
		var all := Orders.raid_abilities(u)
		# (One that cannot be used now makes way for the next.)
		for i in all.size():
			var a: Dictionary = all[int(turn.n) % all.size()]
			turn.n += 1
			if Orders.raid_cast(u, a.id) == "":
				used[a.id] = used.get(a.id, 0) + 1
				break
		turn.at = room.t + EACH


func _home() -> void:
	super()
	_spots.clear()
	_next.clear()
