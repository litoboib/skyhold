extends RefCounted
## What the town needs from the device, and nothing else (js/platform.js): the time, numbers never
## given before, and files that outlast the game.

## Where the town's files are. Tests point it somewhere else.
static var folder := "user://town"
## Tests set these: the time in ms, and how far the device's clock is from UTC at a moment, both in ms.
static var clock := Callable()
static var offset := Callable()
## Asks the device how far its clock is from UTC at a moment (ms), summer time and all; null when it cannot say. Tests put
## their own here.
static var ask_zone := _ask_zone
static var numbers := Callable()
## Tests set this to true to act a device that refuses to write.
static var refuse := false

## Has the system put a file (or a folder's list of files) on the disk itself, given its whole path; false when it could
## not. Godot hands bytes to the system and never asks for this: they outlive the game being killed, but not surely the
## phone losing power within the next half minute or so. Android can be asked. Tests put their own here.
static var to_disk := _android_sync
## Whether the last file asked about really reached the disk, as far as the system says.
static var sure := false

static var _crypto := Crypto.new()


## Now, in whole ms since 1970.
static func now() -> float:
	return clock.call() if clock.is_valid() else floorf(Time.get_unix_time_from_system() * 1000)


## The device's own time of day against UTC at a moment, in ms. The town asks many times a second, and the answer never
## changes within a quarter of an hour, so each is asked once, until the phone is in another time zone.
static func zone(at: float) -> float:
	if offset.is_valid():
		return offset.call(at)
	var here := Time.get_time_zone_from_system()
	if here != _here or _zones.size() > 500:
		_here = here
		_zones.clear()
	var part := floorf(at / 900000)
	if not _zones.has(part):
		var got: Variant = ask_zone.call(at)
		# (Godot alone knows only what it is now.)
		_zones[part] = here.bias * 60000.0 if got == null else got
	return _zones[part]


static var _here := {}
static var _zones := {}


# Android by its own java.time (Android 8 and later), a web page by JavaScript.
static func _ask_zone(at: float) -> Variant:
	if OS.has_feature("web") and Engine.has_singleton("JavaScriptBridge"):
		var minutes: Variant = Engine.get_singleton("JavaScriptBridge").eval("new Date(%d).getTimezoneOffset()" % int(at))
		return null if minutes == null else -float(minutes) * 60000
	if not OS.has_feature("android") or not Engine.has_singleton("JavaClassWrapper"):
		return null
	var java := Engine.get_singleton("JavaClassWrapper")
	var instant: Object = java.wrap("java.time.Instant")
	var zones: Object = java.wrap("java.time.ZoneId")
	var dates: Object = java.wrap("java.time.ZonedDateTime")
	if instant == null or zones == null or dates == null:
		return null
	var then: Variant = dates.ofInstant(instant.ofEpochMilli(int(at)), zones.systemDefault())
	if java.get_exception() != null or then == null:
		return null
	return then.getOffset().getTotalSeconds() * 1000.0


## A number never given before, for a town or a champion. Not the game's dice, and not a count,
## which an older save would give out again.
static func new_number() -> String:
	if numbers.is_valid():
		return numbers.call()
	return String.num_int64(int(now()), 36) + _crypto.generate_random_bytes(8).hex_encode()


static func _path(name: String) -> String:
	return folder.path_join(name)


## What was kept under a name: its bytes, null when there is nothing, false when it cannot be read.
static func read(name: String) -> Variant:
	var at := _path(name)
	if not FileAccess.file_exists(at):
		return null
	var f := FileAccess.open(at, FileAccess.READ)
	if f == null:
		return false
	var raw := f.get_buffer(f.get_length())
	return raw if f.get_error() == OK and raw.size() == f.get_length() else false


# Android's own fsync (android.system.Os), through Godot's JavaClassWrapper: nothing to install. Elsewhere false.
static func _android_sync(at: String) -> bool:
	if not OS.has_feature("android") or not Engine.has_singleton("JavaClassWrapper"):
		return false
	var java := Engine.get_singleton("JavaClassWrapper")
	var os: Object = java.wrap("android.system.Os")
	if os == null:
		return false
	# (0: only to read. A folder cannot be opened any other way, and fsync does not mind.)
	var f: Variant = os.open(at, 0, 0)
	if java.get_exception() != null or f == null:
		return false
	os.fsync(f)
	var good: bool = java.get_exception() == null
	os.close(f)
	return good


# A device that cannot be asked, or says no, is no reason to stop the game: the bytes were read back all the same.
static func _settle(at: String) -> void:
	sure = to_disk.is_valid() and to_disk.call(ProjectSettings.globalize_path(at))


## Keeps bytes under a name; false when the device refused. The new file is written whole beside
## the old one, is on the disk (where the device can be asked) and then takes its place in one step, so a phone that dies
## half way still has the old one. spare: a second copy of what is on the disk already, which need not be waited for.
static func write(name: String, raw: PackedByteArray, spare := false) -> bool:
	if refuse:
		return false
	var at := _path(name)
	if DirAccess.make_dir_recursive_absolute(folder) not in [OK, ERR_ALREADY_EXISTS]:
		return false
	var f := FileAccess.open(at + ".new", FileAccess.WRITE)
	if f == null:
		return false
	f.store_buffer(raw)
	f.flush()
	var good := f.get_error() == OK
	f.close()
	if not good:
		return false
	# (A full disk can pass unnoticed until the file is read back.)
	if FileAccess.get_file_as_bytes(at + ".new") != raw:
		return false
	if not spare:
		_settle(at + ".new")
	var first := not FileAccess.file_exists(at)
	if DirAccess.rename_absolute(at + ".new", at) != OK:
		return false
	# (A name that is new must be on the disk too. For one that was there, the old file would do.)
	if first and not spare:
		_settle(folder)
	return true


## Writes over a file's own bytes, so it works with a full disk once the file is there.
static func write_over(name: String, raw: PackedByteArray) -> bool:
	if refuse:
		return false
	var at := _path(name)
	if not FileAccess.file_exists(at):
		return write(name, raw)
	var f := FileAccess.open(at, FileAccess.READ_WRITE)
	if f == null:
		return false
	f.store_buffer(raw)
	f.flush()
	var good := f.get_error() == OK
	f.close()
	if not good or FileAccess.get_file_as_bytes(at).slice(0, raw.size()) != raw:
		return false
	_settle(at)
	return true


static func remove(name: String) -> void:
	if not refuse and FileAccess.file_exists(_path(name)):
		DirAccess.remove_absolute(_path(name))
