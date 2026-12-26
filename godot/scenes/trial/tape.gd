## Plays back something written down from today's game (tools/godot-check/scenes/writer.js): everything once, then what
## changed from moment to moment.
class_name Tape

var root := {}
var n := -1  ## which moment it stands at
var heard: Array = []  ## the signals sent in this moment
var _all: Array[Dictionary] = []
var _whole: Array
var _frames: Array
var _was := {}


func _init(data: Dictionary) -> void:
	_whole = data.whole
	_frames = data.frames
	for i: int in data.all:
		_all.append({})
	root = _all[int(data.root["&"])]


func open(v: Variant) -> Variant:
	if v is Dictionary:
		if v.has("&"):
			return _all[int(v["&"])]
		if v.has("#"):
			var out := PackedByteArray()
			for c: String in v["#"]:
				out.append(1 if c == "1" else 0)
			return out
	if v is Array:
		return v.map(open)
	return v


func size() -> int:
	return _frames.size()


func restart() -> void:
	for i in _all.size():
		_all[i].clear()
	for i in _whole.size():
		for k: String in _whole[i]:
			_all[i][k] = open(_whole[i][k])
	n = -1


## On to the next moment. False: there is none.
func next() -> bool:
	between(1)
	if n + 1 >= _frames.size():
		return false
	n += 1
	_was.clear()
	var f: Array = _frames[n]
	for i: String in f[0]:
		var o := _all[int(i)]
		for k: String in f[0][i]:
			var v: Variant = open(f[0][i][k])
			# (what moves is shown moving on between two moments)
			if k in ["x", "y"] and o.has(k) and v is float:
				_was.get_or_add(int(i), {})[k] = [o[k], v]
			o[k] = v
	heard = f[1].map(open)
	return true


## Stands everyone part of the way (0 to 1) from the moment before to this one.
func between(k: float) -> void:
	for i: int in _was:
		for c: String in _was[i]:
			var v: Array = _was[i][c]
			if absf(v[1] - v[0]) < 25:
				_all[i][c] = lerpf(v[0], v[1], k)
