extends RefCounted
## Finding a way through Stonebridge from one point to another, round whatever stands between
## (js/stonebridgeroute.js). A long way takes long to find: Route.new(x0, z0, x1, z1), then look(n) in each picture
## until it says true, spreads it out; `way` is then the answer. route() does it at once.
## The answer: corners [x, z] to head for in turn, the last the goal (or the nearest point to it one can stand on);
## empty when there is no way. It is for the town as it stands while it looks.

const Block = preload("stonebridgeblock.gd")
const Ground = preload("stonebridgeground.gd")
const SB = preload("stonebridge.gd")

const C := Block.STEP
const O := Block.OFF - Block.STEP / 2
const PAD := 24.0

var way: Array = []
var done := false

var _x0: float
var _z0: float
var _x1: float
var _z1: float
var _gx: int
var _gz: int
var _w: int
var _h: int
var _ti: int
var _tj: int
var _goal: int
var _start: int
var _cost := PackedFloat64Array()
var _pri := PackedFloat64Array()
var _shut := PackedByteArray()
var _from := PackedInt32Array()
var _heap := PackedInt32Array()
var _pts: Array = []  # the points of the way found, while its corners are picked out
var _at := 0
var _ax: float
var _az: float


static func route(x0: float, z0: float, x1: float, z1: float) -> Array:
	var r := new(x0, z0, x1, z1)
	while not r.look(1000):
		pass
	return r.way


func _init(x0: float, z0: float, x1: float, z1: float) -> void:
	_x0 = x0
	_z0 = z0
	_x1 = x1
	_z1 = z1
	_gx = floori((minf(x0, x1) - PAD) / C)
	_gz = floori((minf(z0, z1) - PAD) / C)
	_w = ceili((maxf(x0, x1) + PAD) / C) - _gx
	_h = ceili((maxf(z0, z1) + PAD) / C) - _gz
	done = true
	if _w * _h > 200000:
		return
	var si := floori((x0 - O) / C) - _gx
	var sj := floori((z0 - O) / C) - _gz
	_ti = floori((x1 - O) / C) - _gx
	_tj = floori((z1 - O) / C) - _gz
	if Block.blocked(_x(_ti), _z(_tj)) and not _beside():
		return
	if si < 0 or sj < 0 or si >= _w or sj >= _h:
		return
	done = false
	var n := _w * _h
	_cost.resize(n)
	_cost.fill(INF)
	_pri.resize(n)
	_shut.resize(n)
	_from.resize(n)
	_from.fill(-1)
	_goal = _tj * _w + _ti
	_start = sj * _w + si
	_cost[_start] = 0
	_pri[_start] = _est(si, sj)
	_push(_start)


# Points a quarter of a solid square in from the grid's lines, so a way never runs along the very edge of
# something solid.
func _x(i: int) -> float:
	return (_gx + i + 0.5) * C + O


func _z(j: int) -> float:
	return (_gz + j + 0.5) * C + O


# The goal is in something solid: the nearest open square around it. False if there is none.
func _beside() -> bool:
	for r in range(1, 8):
		for di in range(-r, r + 1):
			for dj in range(-r, r + 1):
				if not Block.blocked(_x(_ti + di), _z(_tj + dj)):
					_ti += di
					_tj += dj
					return true
	return false


func _est(i: int, j: int) -> float:
	var di := absi(i - _ti)
	var dj := absi(j - _tj)
	return di + 0.414 * dj if di > dj else dj + 0.414 * di


func _push(k: int) -> void:
	_heap.append(k)
	var i := _heap.size() - 1
	while i > 0:
		var p := (i - 1) >> 1
		if _pri[_heap[p]] <= _pri[k]:
			break
		_heap[i] = _heap[p]
		i = p
		_heap[i] = k


func _pop() -> int:
	var top := _heap[0]
	var last := _heap[_heap.size() - 1]
	_heap.resize(_heap.size() - 1)
	var size := _heap.size()
	if size:
		var i := 0
		while true:
			var l := 2 * i + 1
			var m := i
			var pm := _pri[last]
			if l < size and _pri[_heap[l]] < pm:
				m = l
				pm = _pri[_heap[l]]
			if l + 1 < size and _pri[_heap[l + 1]] < pm:
				m = l + 1
			if m == i:
				break
			_heap[i] = _heap[m]
			i = m
		_heap[i] = last
	return top


## Looks at up to `most` more points. True once the search is over: `way` has the answer.
func look(most: int) -> bool:
	while most > 0 and not done:
		if _pts:
			most -= 20  # (a look along a whole street)
			_corner()
		elif _heap.is_empty():
			_found()
		else:
			var k := _pop()
			if k == _goal:
				_found()
			elif not _shut[k]:
				most -= 1
				_spread(k)
	return done


func _spread(k: int) -> void:
	_shut[k] = 1
	var i := k % _w
	var j := k / _w
	for di in range(-1, 2):
		for dj in range(-1, 2):
			var ni := i + di
			var nj := j + dj
			if (not di and not dj) or ni < 0 or nj < 0 or ni >= _w or nj >= _h:
				continue
			var nk := nj * _w + ni
			var c := _cost[k] + (1.414 if di and dj else 1.0)
			if _shut[nk] or c >= _cost[nk]:
				continue
			# (From where they stand, which is hardly ever a point of the lattice, it is worked out.)
			var open := (
				Block.step_open(_x0, _z0, _x(ni), _z(nj), di != 0 and dj != 0) if k == _start
				else Block.lattice_open(_gx + i, _gz + j, di, dj))
			if not open:
				continue
			_cost[nk] = c
			_from[nk] = k
			_pri[nk] = c + _est(ni, nj)
			_push(nk)


func _found() -> void:
	if _from[_goal] < 0:
		done = true  # (or already on the goal's own square)
		return
	var k := _goal
	while k != _start and k >= 0:
		_pts.append([_x(k % _w), _z(k / _w)])
		k = _from[k]
	_pts.reverse()
	if not Block.blocked(_x1, _z1) and _level(_pts[-1][0], _pts[-1][1]):
		_pts[-1] = [_x1, _z1]
	_ax = _x0
	_az = _z0


func _level(x: float, z: float) -> bool:
	return absf(Ground.height_at(_x1, _z1) - Ground.height_at(x, z)) <= SB.STRIDE


# Keep only the corners: skip every point that can be walked to straight from the last kept.
func _corner() -> void:
	var i := _at
	_at += 1
	if i + 1 < _pts.size() and Block.clear(_ax, _az, _pts[i + 1][0], _pts[i + 1][1]):
		return
	way.append(_pts[i])
	_ax = _pts[i][0]
	_az = _pts[i][1]
	done = _at == _pts.size()
