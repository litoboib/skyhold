## The trip into the Mist as it lies in the save (js/mistpack.js and js/mistrecovery.js): written in the same go as the
## town's own things. Everybody and everything that is known from several sides (a target, whoever angered a monster) is
## written once and comes back as one. (Godot's own form: a trip saved by today's game cannot be read here, nor the other
## way round.) js/mistpack.js also judges whether a damaged trip can go on; that is not here yet.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
## What only a screen needs of a battle, and what is made again from the map.
const PASSING := ["fx", "txt", "sel", "packing", "hot", "grid", "dcell", "cols", "rows", "walled", "w", "h", "halls"]

static var _last := 0.0
static var _fought := false
## on: a picture of the battle is being made. owed: a save waits for its end.
static var picture := {on = false, owed = false}


static func began(at := 0.0) -> void:
	_last = at


## The save is about to be written.
static func prepare(r: F.Battle) -> void:
	if r:
		State.S.mistRun = pack(r)
		_last = r.t
	else:
		State.S.erase("mistRun")


## Every couple of seconds in a fight, and as one begins, so closing the game takes back little of it; a death is saved at
## once (trip.gd). A calm party is saved less often. While a picture is being made it is only asked for (picture.owed),
## and the battle's screen sees to it as soon as the picture is done (save_owed).
static func step(r: F.Battle) -> void:
	if not r:
		return
	var fight := r.gobs.any(func(g: F.Body) -> bool: return g.aggro and not g.dead)
	if (fight and not _fought) or r.t - _last >= (Tables.TRIP.save.fight if fight else Tables.TRIP.save.calm):
		if picture.on:
			picture.owed = true
		else:
			State.save()
	_fought = fight


## Whether a save waits for the picture's end; it is the caller's to make now.
static func save_owed() -> bool:
	var owed: bool = picture.owed
	picture.on = false
	picture.owed = false
	return owed


## What a battle, a body or a fog is made of.
class Shape:
	extends RefCounted
	static var _fields := {}  # {"Body": {field: its first value}}

	static func make(kind: String) -> RefCounted:
		return F.Battle.new() if kind == "Battle" else F.Body.new() if kind == "Body" else F.Fog.new()

	static func fresh(kind: String) -> Dictionary:
		if not _fields.has(kind):
			var one := make(kind)
			var got := {}
			for p: Dictionary in one.get_property_list():
				if p.usage & PROPERTY_USAGE_SCRIPT_VARIABLE and not (kind == "Battle" and PASSING.has(p.name)):
					got[p.name] = one.get(p.name)
			_fields[kind] = got
		return _fields[kind]


## The battle as plain data.
static func pack(r: F.Battle) -> Variant:
	return Packer.new().put(r)


class Packer:
	extends RefCounted
	var _ids := {}  # {a body: its number, or the look of a list or table: [[it, its number], ...]}
	var _n := 0

	func put(v: Variant) -> Variant:
		match typeof(v):
			TYPE_FLOAT:
				return v if is_finite(v) else {num = str(v)}
			TYPE_STRING_NAME:
				return str(v)
			TYPE_PACKED_BYTE_ARRAY:
				return {bytes = Marshalls.raw_to_base64(v)}
			TYPE_PACKED_INT32_ARRAY, TYPE_PACKED_FLOAT64_ARRAY:
				return {id = _next(), list = Array(v)}
			TYPE_OBJECT:
				return _body(v)
			TYPE_ARRAY, TYPE_DICTIONARY:
				return _many(v)
			TYPE_CALLABLE:
				return null
		return v

	func _next() -> int:
		_n += 1
		return _n

	func _body(v: Variant) -> Variant:
		if v == null:
			return null
		if _ids.has(v):
			return {ref = _ids[v]}
		var id := _next()
		_ids[v] = id
		var kind := "Battle" if v is F.Battle else "Body" if v is F.Body else "Fog"
		var first := Shape.fresh(kind)
		# (A list, not a table: the order must last, and some ways of writing a table to a file sort its names.)
		var got := []
		for k: String in first:
			var now: Variant = v.get(k)
			# (What is as it was at first need not be said. A list or a table is, unless it is empty: it may be shared.)
			if typeof(now) >= TYPE_DICTIONARY and now or typeof(now) < TYPE_DICTIONARY and not is_same(now, first[k]):
				got.append([k, put(now)])
			elif now == null and first[k] != null:
				got.append([k, null])
		return {id = id, of = kind, has = got}

	func _many(v: Variant) -> Variant:
		var look := hash(v)
		var alike: Array = _ids.get_or_add(look, [])
		for one: Array in alike:
			if is_same(one[0], v):
				return {ref = one[1]}
		var id := _next()
		alike.append([v, id])
		if v is Array:
			return {id = id, list = v.map(put)}
		var pairs := []
		for k: Variant in v:
			pairs.append([put(k), put(v[k])])
		return {id = id, pairs = pairs}


## The battle in such data, which may have been a text in between.
static func unpack(data: Variant) -> Variant:
	return Unpacker.new().take(data)


class Unpacker:
	extends RefCounted
	var _refs := {}

	func take(v: Variant) -> Variant:
		if not v is Dictionary:
			return v
		if v.has("ref"):
			return _refs[int(v.ref)]
		if v.has("num"):
			return NAN if v.num == "nan" else INF if v.num == "inf" else -INF
		if v.has("bytes"):
			return Marshalls.base64_to_raw(v.bytes)
		var id := int(v.id)
		if v.has("list"):
			var list := []
			_refs[id] = list
			for x: Variant in v.list:
				list.append(take(x))
			return list
		if v.has("pairs"):
			var table := {}
			_refs[id] = table
			for x: Array in v.pairs:
				var k: Variant = take(x[0])
				table[k] = take(x[1])
			return table
		var one := Shape.make(v.of)
		_refs[id] = one
		for pair: Array in v.has:
			var k: String = pair[0]
			var x: Variant = take(pair[1])
			if x is Array and one.get(k) is Array[F.Body]:
				one.get(k).assign(x)
			else:
				one.set(k, x)
		return one
