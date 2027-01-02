extends RefCounted
## The save S: everything the player has (its shape: types/save.d.ts, "how it is kept" in
## README.md), saving and loading it (js/core.js). Permadeath rests on this file and on
## deathnote.gd: there are no slots, no export, and an older copy is only used when the newest one
## is damaged, with every death since counted in it.

const J = preload("js.gd")
const D = preload("data.gd")
const Core = preload("res://rules/core/state.gd")
const Hooks = preload("res://rules/core/hooks.gd")
const Device = preload("device.gd")
const Check = preload("savecheck.gd")

## The version of the save's layout. A town of the Godot game starts at 1: old web saves are not
## read (the owner's answer in docs/proposals/GODOT_MOVE.md). When the layout changes, add a step to
## _upgrade(); a step never gives anything and never makes the game easier.
const SAVE_V := 5

## The files, in the device's folder: the town, the last copy that was good, and a damaged town set
## aside.
const TOWN := "town.sav"
const GOOD := "town-good.sav"
const BROKEN := "town-broken.sav"

## The save, and what is going on that is not saved (busy, hold, closed): the core's own.
static var S: Dictionary:
	get:
		return Core.S
	set(v):
		Core.S = v
static var busy: bool:
	get:
		return Core.RUN.busy
	set(v):
		Core.RUN.busy = v
static var hold: bool:
	get:
		return Core.RUN.hold
	set(v):
		Core.RUN.hold = v
static var closed: bool:
	get:
		return Core.RUN.closed
	set(v):
		Core.RUN.closed = v
## The battle on the screen, or null (rules/battle/jointown.gd sets it). The trip under way is Trip.trip() of
## rules/battle/trip.gd.
static var battle: Variant = null
## Why the save could not be used as it is: "", "newer" (made by a newer version: never written
## over), "broken" (unreadable; set aside) or "restored" (the last good copy was brought back).
static var problem := ""
## The battle side sets these, for the trip it keeps in the save (S.mistRun): whether a town's trip
## is whole and its party is this town's, and what can be saved of one that is not.
static var trip_fits := Callable()
static var mend_trip := Callable()

# The bytes this game last saw in the town's file (null: none; false: unreadable).
static var _primary: Variant = null
static var _archive: Variant = null
static var _loading := false
static var _dirty := false
static var _warning := ""


# Whatever the core or a battle saves goes through save() here.
static func _static_init() -> void:
	Core.saver = save


static func set_s(v: Dictionary) -> void:
	S = v


## A town not founded yet. Its clock starts at the phone's own time of day (clock.gd).
static func fresh() -> Dictionary:
	var s := Core.fresh()
	s.erase("climbV")
	s.v = float(SAVE_V)
	s.wt = Device.now()
	return s


static func all_c() -> Array:
	return Core.all_c()


static func champion(name: Variant) -> Variant:
	for c in all_c():
		if c.name == name:
			return c
	return null


static func afford(c: Dictionary) -> bool:
	return Core.afford(c)


# ---------- a town as bytes ----------
# "SKYT", the layout's version, a checksum of the rest, then the town itself. Bytes and not text:
# Godot's text gets the last digit of some numbers wrong, and a damaged file is known at once.

static func pack(s: Dictionary) -> PackedByteArray:
	var body := var_to_bytes(s)
	var head := "SKYT".to_ascii_buffer()
	head.resize(8)
	head.encode_u32(4, int(s.get("v", 0)))
	return head + _sum(body) + body


static func _sum(body: PackedByteArray) -> PackedByteArray:
	var h := HashingContext.new()
	h.start(HashingContext.HASH_SHA256)
	h.update(body)
	return h.finish()


## The version written on a file, or -1.
static func _version(raw: Variant) -> int:
	if not raw is PackedByteArray or raw.size() <= 40 or raw.slice(0, 4) != "SKYT".to_ascii_buffer():
		return -1
	return raw.decode_u32(4)


## The town in a file's bytes, or null when they are damaged.
static func unpack(raw: Variant) -> Variant:
	var v := _version(raw)
	if v < 0 or v > SAVE_V or _sum(raw.slice(40)) != raw.slice(8, 40):
		return null
	var s: Variant = bytes_to_var(raw.slice(40))
	if not Check.valid_town(s):
		return null
	return _upgrade(s, v)


static func _upgrade(s: Dictionary, from: int) -> Dictionary:
	# (Version 1 is the first. Steps go here, in order, one for each version since.)
	if from < 2:
		load("res://rules/town/oldtanks.gd").hand_shields(s)
	# 2 to 3: a Guardian can choose a path (c.path, rules/core/guardpath.gd). Nothing to reshape and nothing given: those
	# from before have none and fight as they did, until the player chooses. The new version is there so that an older
	# copy of the game, which would not read it, leaves the town alone.
	# 3 to 4: the town's mode (S.mode, rules/battle/mode.gd; the owner, 31 December 2026). A town where anybody has lived
	# is Hardcore, as it always was. One not founded yet has none, and chooses before the first bells.
	if from < 4:
		if s.get("started") or s.get("champs") or s.get("bench") or s.get("fallen"):
			s.mode = "hardcore"
		else:
			s.erase("mode")
			if s.get("opening") is Dictionary and s.opening.get("step") == "choose":
				s.opening.step = "bells"
	# 4 to 5: there is no mana any more (the owner, 1 January 2027), nor potions for it: the town is paid for those it had.
	if from < 5:
		load("res://rules/town/oldmana.gd").drop_mana(s)
	s.v = float(SAVE_V)
	return s


# ---------- loading ----------

static func _warn(reason: String) -> bool:
	if _warning != reason:
		_warning = reason
		Hooks.emit("save:warning", reason)
	return reason == ""


static func _is_newer(raw: Variant) -> bool:
	return _version(raw) > SAVE_V


static func _put_aside() -> bool:
	if _archive == null:
		return true
	if not Device.write(BROKEN, _archive):
		return false
	_archive = null
	return true


static func _fits(s: Dictionary) -> bool:
	if not s.has("trip") and not s.has("mistRun"):
		return true
	if trip_fits.is_valid():
		return trip_fits.call(s)
	return s.has("trip") and s.has("mistRun")


static func _mend(s: Dictionary) -> void:
	if mend_trip.is_valid():
		mend_trip.call(s)
		load("res://rules/town/oldmana.gd").drop_mana(s)  # (theirs, if they set out with any: paid for as the town's were)
	elif not _fits(s):
		s.erase("trip")
		s.erase("mistRun")


## The town kept on the device, or null: there is none, or it cannot be used (problem says why).
static func load_town() -> Variant:
	# (Without it nobody would write down who falls in a battle, and a trip in the save would be thrown away.)
	load("res://rules/battle/jointown.gd").join()
	_loading = true
	problem = ""
	_dirty = false
	_archive = null
	_primary = Device.read(TOWN)
	if _primary is bool:
		_warn("read")
		return null
	if _is_newer(_primary):
		problem = "newer"
		return null
	var backup: Variant = Device.read(GOOD)
	# A copy from a newer version may know of deaths this town does not: playing on would write over
	# it.
	if _is_newer(backup):
		problem = "newer"
		return null
	var current: Variant = unpack(_primary)
	if current != null and _fits(current):
		return current
	if backup is bool:
		_primary = false
		_warn("read")
		return null
	if _primary == null and backup == null:
		return null
	var other: Variant = unpack(backup)
	if current != null and not (other != null and _fits(other)):
		# No copy is better: the newest town, with what can be saved of its trip.
		_archive = _primary
		if not _put_aside():
			_warn("write")
		_mend(current)
		_numbers(current)
		_dirty = true
		return current
	if other != null:
		if current != null:
			keep_dead(current, other)
		if not _fits(other):
			_mend(other)
		_numbers(other)
	problem = "restored" if other != null else "broken"
	_archive = _primary if _primary != null else null if other != null else backup
	if not _put_aside():
		_warn("write")
	return other


## An older copy of the town takes the place of one that shows deaths since: they count in it too,
## as fallen in a battle that was cut short (burial.gd: bury_left).
static func keep_dead(newer: Dictionary, older: Dictionary) -> void:
	if newer.get("id") != older.get("id"):
		return
	var alive := func(s: Dictionary, n: String) -> bool:
		return (s.champs + s.get("bench", [])).any(func(c): return c.name == n)
	var graves := func(s: Dictionary, n: String) -> int:
		return s.get("fallen", []).filter(func(f): return f.n == n).size()
	# (A Normal town that has become Hardcore since: rules/battle/mode.gd.)
	if older.get("mode") == "normal" and newer.get("mode") != "normal":
		older.mode = "hardcore"
		if newer.get("hardened") != null:
			older.hardened = newer.hardened
	# (And whoever is in bed since then is in this copy too.)
	for c in newer.champs + newer.get("bench", []):
		var found: Array = (older.champs + older.get("bench", [])).filter(func(x): return x.get("id") == c.get("id"))
		var until: Variant = c.get("hurtUntil")
		if found.is_empty() or not until or until <= found[0].get("hurtUntil", 0.0):
			continue
		var o: Dictionary = found[0]
		o.hurtUntil = until
		older.champs = older.champs.filter(func(x): return not is_same(x, o))
		older.bench = older.get("bench", []).filter(func(x): return not is_same(x, o)) + [o]
		if older.get("trip"):
			older.trip.team = older.trip.team.filter(func(n): return n != o.name)
	var dead: Array = newer.get("slain", []).duplicate()
	for f in newer.get("fallen", []):
		if not alive.call(newer, f.n) and graves.call(newer, f.n) > graves.call(older, f.n):
			var how: Dictionary = f.duplicate(true)
			how.L = f.L if J.is_whole(f.get("L")) else 1.0
			how.erase("who")
			dead.append(how)
	for d in dead:
		if alive.call(older, d.n) and not older.get("slain", []).any(
				func(o): return o.n == d.n and (d.get("soft") or not o.get("soft"))):
			older.slain = older.get("slain", []).filter(func(o): return o.n != d.n) + [d]


# The town and everyone in it have a number of their own, never given twice (a name may come back):
# deathnote.gd goes by it.
static func _numbers(s: Dictionary) -> void:
	for x in [s] + s.champs + s.get("bench", []):
		if not x.get("id") is String:
			x.id = Device.new_number()


## Whether the town in this window is the one on the device: not when another window has saved
## since, nor while its file cannot be used.
static func owns_town() -> bool:
	var now: Variant = Device.read(TOWN)
	return (
		not closed
		and problem != "newer"
		and not _primary is bool
		and (now is bool or _same(now, _primary))
	)


static func _same(a: Variant, b: Variant) -> bool:
	return typeof(a) == typeof(b) and a == b


## This window plays no longer: what it holds is never saved again.
static func close_town() -> void:
	closed = true
	_warn("changed")


# ---------- saving ----------

## The start went well (catching up, the first draw): from here on the town is saved.
static func finish_load() -> void:
	_loading = false
	if _dirty or problem == "restored":
		save()
	elif problem == "" and _primary != null and not _same(Device.read(GOOD), _primary):
		if not _same(Device.read(TOWN), _primary):
			_warn("changed")
		else:
			_mirror(_primary)


# Once the town is saved, an older copy could bring a fallen champion back: if it cannot be
# replaced it is taken away.
static func _mirror(raw: PackedByteArray) -> bool:
	if Device.write(GOOD, raw, true):
		return _warn("")
	if _same(Device.read(TOWN), raw):
		Device.remove(GOOD)
	_warn("backup")
	return false


static func save() -> bool:
	if problem == "newer":
		return false
	if closed:
		return _warn("changed")
	if _loading:
		_dirty = true
		return false
	if _primary is bool:
		return _warn("read")
	var actual: Variant = Device.read(TOWN)
	if actual is bool:
		return _warn("write")
	if not _same(actual, _primary):
		return _warn("changed")
	if not _put_aside():
		return _warn("write")
	_numbers(S)
	Hooks.emit("save:prepare")
	if not Check.valid_town(S):
		return _warn("invalid")
	var raw := pack(S)
	var changed := not _same(raw, _primary)
	if changed and not Device.write(TOWN, raw):
		return _warn("none" if _primary == null else "write")
	_primary = raw
	if changed or not _same(Device.read(GOOD), raw):
		_mirror(raw)
	else:
		_warn("")
	Hooks.emit("save:done")
	return true
