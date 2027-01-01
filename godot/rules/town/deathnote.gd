extends RefCounted
## The death notes (js/deathnote.js). The moment a champion falls, one short line is written down:
## which town, which champion, how and where. Each time the game opens the notes are read, and
## whoever is named in one but alive in the saved town is buried (burial.gd). So the fallen stay
## dead even when the save itself was refused, came too late or was replaced by an older copy.
##
## The same lines go into two files, one after the other, each with room kept free: written over in
## place, that works with a full disk, and a phone that dies while writing one still has the other.
##
## A living champion must never die by mistake. A note counts only for the one champion with the
## same number and name in the town with the same number. A damaged note is ignored.
##
## A Normal town (rules/battle/mode.gd) that becomes Hardcore is written down the same way, once, in a note that names
## nobody: an older copy of it is Hardcore too. A Normal town writes no other note.
##
## While no file has taken the note, nor the save the death, the fight waits (St.hold).

const J = preload("js.gd")
const St = preload("state.gd")
const Hooks = preload("res://rules/core/hooks.gd")
const Device = preload("device.gd")

const FILES := ["deaths.a", "deaths.b"]
const ROOM := 16384  ## bytes kept free: some 40 notes
const KEEP := 3600000  ## a note stays at least this long (ms): the save may be on its way to the disk

static var _open := []
static var _known := false
static var _unkept := []
static var _told := false
static var _listening := false


static func _sum(s: String) -> String:
	return s.sha256_text().left(16)


static func _seal(d: Dictionary) -> String:
	var s := Marshalls.raw_to_base64(var_to_bytes(d))
	return s + "#" + _sum(s)


static func _unseal(line: String) -> Variant:
	var i := line.rfind("#")
	if i < 1 or _sum(line.left(i)) != line.substr(i + 1):
		return null
	var d: Variant = bytes_to_var(Marshalls.base64_to_raw(line.left(i)))
	if d is Dictionary and d.get("t") is String and d.get("c") is String and d.get("n") is String:
		return d if d.get("how") is Dictionary and J.is_num(d.get("at")) else null
	return null


## The living champion of this town the note names, if there is exactly one; else null.
static func named(d: Dictionary) -> Variant:
	if d.t == "" or d.c == "" or St.S.get("id") != d.t:
		return null
	var who := St.all_c().filter(func(c): return c.get("id") == d.c and c.name == d.n)
	return who[0] if who.size() == 1 else null


# Whether this town, in a save, still has them among the living (or is still Normal).
static func _lives_in(s: Variant, d: Dictionary) -> bool:
	if not s is Dictionary or s.get("id") != d.t:
		return false
	if d.c == "":
		return s.get("mode") == "normal"  # (the note that the town is Hardcore)
	return (
		(s.champs + s.get("bench", [])).any(func(c): return c.get("id") == d.c)
		and not s.get("slain", []).any(func(x): return x.n == d.n and not x.get("soft")))


static func _wait() -> void:
	St.hold = _unkept.size() > 0
	if not St.hold and _told:
		_told = false
		Hooks.emit("death:unsaved", "")


# Whether at least one of the files has all the open notes.
static func _write() -> bool:
	var raw := "\n".join(_open.map(_seal)).to_ascii_buffer()
	raw.append(10)
	while raw.size() < ROOM:
		raw.append(32)
	var kept := false
	for f in FILES:
		if Device.write_over(f, raw):
			kept = true
	return kept


## Reads the notes, as the game opens.
static func read_notes() -> Array:
	if not _listening:
		_listening = true
		Hooks.on("save:done", _saved)
	_known = true
	_unkept = []
	_open = []
	var seen := {}
	for f in FILES:
		var raw: Variant = Device.read(f)
		if not raw is PackedByteArray:
			continue
		for line in raw.get_string_from_ascii().split("\n"):
			var d: Variant = _unseal(line.strip_edges())
			if d != null and not seen.has(d.t + " " + d.c):
				seen[d.t + " " + d.c] = true
				_open.append(d)
	_wait()
	return _open.duplicate()


# Crossed out once the save and its good copy both show the death, and an hour has gone by.
static func _saved() -> void:
	_unkept = []
	_wait()
	if _open.is_empty():
		return
	var old := Device.now() - KEEP
	if not _open.any(func(d): return d.at < old):
		return
	var good: Variant = Device.read(St.GOOD)
	if good != null and (good is bool or good != Device.read(St.TOWN)):
		return
	var left := _open.filter(func(d): return d.at >= old or _lives_in(St.S, d))
	if left.size() < _open.size():
		_open = left
		_write()


## Champion c has died: the note is written before anything else happens. again: they have a note
## already. A window whose town is no longer the saved one writes nothing.
static func note_death(c: Dictionary, how: Dictionary, again := false) -> void:
	if not St.S.get("id") is String or not c.get("id") is String or not St.owns_town():
		return
	if not _known:
		read_notes()
	if again and _open.any(func(o): return o.t == St.S.id and o.c == c.id):
		return
	# (A short line: of a whole town defending itself, two names will do.)
	var short := how.duplicate()
	if short.has("with"):
		short.with = short.with.slice(0, 2)
	var d := {"t": St.S.id, "c": c.id, "n": c.name, "at": Device.now(), "how": short}
	if not _open.any(func(o): return o.t == d.t and o.c == d.c):
		_open.append(d)
	if not _write():
		# Where no town was ever saved there is nothing to go back to: the fight goes on.
		if Device.read(St.TOWN) != null:
			_unkept.append(d)
			_told = true
			Hooks.emit("death:unsaved", ", ".join(_unkept.map(func(o): return o.n)))
	_wait()


## This town is Hardcore from now on: written down before the save says so. (Refused by both files and by the save, it
## never happened, and the first death says it again.)
static func note_hard() -> void:
	if not St.S.get("id") is String or not St.owns_town():
		return
	if not _known:
		read_notes()
	_open.append({"t": St.S.id, "c": "", "n": "", "at": Device.now(), "how": {"L": 0.0}})
	_write()


## The player has made room: tries again.
static func retry_notes() -> void:
	if _unkept.is_empty():
		return
	if _write():
		_unkept = []
	_wait()
