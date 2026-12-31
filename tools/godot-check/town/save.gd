## Saving, loading and the death notes of godot/rules/town/, on real files in a folder of its own:
## what a phone can do to a town (closed at any moment, a damaged file, a full disk, an older copy) and
## that nobody who fell comes back by it. Prints one line for each check; "BAD" where it fails.
extends SceneTree

const Burial := preload("res://rules/battle/burial.gd")
const Clock := preload("res://rules/town/clock.gd")
const Core := preload("res://rules/core/state.gd")
const Device := preload("res://rules/town/device.gd")
const Dice := preload("res://rules/core/dice.gd")
const F := preload("res://rules/battle/fight.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Notes := preload("res://rules/town/deathnote.gd")
const Opening := preload("res://rules/town/opening.gd")
const St := preload("res://rules/town/state.gd")
const Town := preload("res://rules/town/town.gd")
const Units := preload("res://rules/town/units.gd")

var time := 1780304400000.0
var bad := 0
var good := 0
var told := []


func check(what: String, ok: bool) -> void:
	if ok:
		good += 1
	else:
		bad += 1
		print("BAD  ", what)


func _init() -> void:
	Device.folder = "res://user-save"
	Device.offset = func(_at: float) -> float: return 0.0
	Device.clock = func() -> float: return time
	Clock.real = Device.clock
	Clock.clock_held(func() -> bool: return true)
	Dice.seed_with("save")
	Hooks.on("save:warning", func(why: String) -> void: told.append(why))
	Hooks.on("death:unsaved", func(who: String) -> void: told.append("unsaved " + who))
	var first := OS.get_cmdline_user_args()
	if first:
		unjoined(first[0])
	if first and first[0] == "killed":
		return
	for m in [] if first else get_script().get_script_method_list():
		if m.name.begins_with("test_"):
			wipe()
			call(m.name)
	wipe()
	print("%d checks good, %d bad" % [good, bad])
	quit()


## The very first thing this game does with a town that never went through load_town(): somebody dies. The battles have
## not been joined to the town by anybody (a game of its own for each: joined once is joined for good).
func unjoined(how: String) -> void:
	if how == "killed":
		return killed()
	if how == "after":
		return after()
	wipe()
	DirAccess.make_dir_recursive_absolute(Device.folder)
	St.S = St.fresh()
	Opening.found_plain("Aria")
	Town.tidy()
	var c: Dictionary = St.S.champs.back()
	if how == "battle":
		Burial.fell_in_battle(lost("raid", [c]))
	else:
		Burial.die(c, {"L": 1.0, "by": "rite"})
	var said := Notes.read_notes().map(func(d: Dictionary) -> String: return d.n)
	check("a town nobody joined (%s): the death is noted, %s" % [how, said], said == [c.name])
	wipe()


## Somebody dies, and the system kills the game that very moment (no closing, no tidying). after(): the next start.
func killed() -> void:
	wipe()
	found()
	St.save()
	Burial.fell_in_battle(lost("raid", [St.S.champs.back()]))
	OS.kill(OS.get_process_id())


func after() -> void:
	var said := Notes.read_notes().map(func(d: Dictionary) -> String: return d.n)
	reopen()
	var living := said.filter(func(n: String) -> bool: return St.champion(n) != null)
	check("killed as somebody died: noted (%s), and still dead (%s)" % [said, living], said.size() == 1 and not living)
	wipe()


## What goes to the disk, and in which order: the note of a death first, then the town, before it takes its place.
func test_to_disk() -> void:
	found()
	St.save()
	var asked := []
	var was := Device.to_disk
	Device.to_disk = func(at: String) -> bool:
		var town: Variant = Device.read(St.TOWN)
		var mine: PackedByteArray = FileAccess.get_file_as_bytes(at)
		asked.append([at.trim_suffix("/").get_file(), mine.size() > 0, mine != town])
		return true
	fall()
	check("the note of a death is on the disk at once, both copies: %s" % [asked],
		asked.map(func(a: Array) -> String: return a[0]).filter(func(n: String) -> bool: return n != Device.folder.get_file()).slice(0, 3)
		== ["deaths.a.new", "deaths.b.new", St.TOWN + ".new"])
	asked.clear()
	fall()
	check("and the next one's: %s" % [asked],
		asked.map(func(a: Array) -> String: return a[0]).slice(0, 2) == ["deaths.a", "deaths.b"])
	asked.clear()
	St.S.pop += 1
	St.save()
	check("a town is whole on the disk before it takes the old one's place: %s" % [asked],
		asked.any(func(a: Array) -> bool: return a == [St.TOWN + ".new", true, true]))
	check("its second copy is not waited for", not asked.any(func(a: Array) -> bool: return St.GOOD in a[0]))
	wipe()
	asked.clear()
	found()
	St.save()
	check("a first town: its name too: %s" % [asked], asked.any(func(a: Array) -> bool: return a[0] == Device.folder.get_file()))
	Device.to_disk = func(_at: String) -> bool: return false
	St.S.pop += 1
	check("a device that cannot be asked saves all the same", St.save() and not Device.sure)
	Device.to_disk = was


func wipe() -> void:
	Device.refuse = false
	if DirAccess.dir_exists_absolute(Device.folder):
		for f in DirAccess.get_files_at(Device.folder):
			DirAccess.remove_absolute(Device.folder.path_join(f))
	told = []


## A new town with a hero and a few champions, saved.
func found() -> void:
	St.closed = false
	St.busy = false
	St.S = {}
	check("an empty device has no town", St.load_town() == null and St.problem == "")
	St.S = St.fresh()
	Opening.found_plain("Aria")
	Notes.read_notes()
	Town.tidy()
	St.finish_load()
	check("a new town is saved", St.save())


## The game is closed as it stands and opened again, the way a scene does it.
func reopen() -> Array:
	St.S = {}
	St.closed = false
	St.busy = false
	St.hold = false
	Notes._known = false
	Notes._open = []
	Notes._unkept = []
	var s: Variant = St.load_town()
	if s == null:
		return ["no town"]
	St.S = s
	var fell := Burial.bury_left()
	Town.tidy()
	St.finish_load()
	return fell


func bytes(name: String) -> Variant:
	return Device.read(name)


func spoil(name: String) -> void:
	var raw: PackedByteArray = bytes(name)
	raw[raw.size() / 2] ^= 255
	Device.write(name, raw)


func names() -> Array:
	return St.all_c().map(func(c: Dictionary) -> String: return c.name)


func buried(n: String) -> bool:
	return not names().has(n) and St.S.get("fallen", []).filter(
		func(f: Dictionary) -> bool: return f.n == n).size() == 1


## Somebody of the party, and a battle they fell in that is not over.
func fall() -> Dictionary:
	var c: Dictionary = St.S.champs.back()
	Burial.fell_in_battle(lost("raid", [c]))
	return c


## A battle that is not over, in which these have just fallen.
func lost(mode: String, who: Array) -> F.Battle:
	var r := F.Battle.new()
	r.mode = mode
	r.LS = 1.0
	for c: Dictionary in who:
		var u := F.Body.new()
		u.c = c
		u.name = c.name
		u.max = 90.0
		u.dead = true
		u.foe = "gob"
		r.units.append(u)
	return r


func test_round_trip() -> void:
	found()
	St.S.res.wood = 0.1 + 0.2
	St.S.odd = [1.0 / 3.0, 5e-324, 1.7976931348623157e308, -0.0, "Łucja 🦅", null, true, {"a": []}]
	St.save()
	var was := var_to_bytes(St.S)
	reopen()
	St.S.erase("slain")
	check("the same town, to the last digit", var_to_bytes(St.S) == was)
	check("and both copies are alike", bytes(St.TOWN) == bytes(St.GOOD))


# A town kept by trial 36 (version 1): its tanks are handed a shield, once.
func test_old_tanks() -> void:
	found()
	var tanks: Array = St.all_c().filter(func(c: Dictionary) -> bool: return c.role == "tank")
	check("there is a tank", not tanks.is_empty())
	for c: Dictionary in tanks:
		c.eq.erase("off")
		c.inv.fill(null)
	var before := St.S.duplicate(true)
	before.v = 1.0
	Device.write(St.TOWN, St.pack(before))
	var s: Variant = St.unpack(bytes(St.TOWN))
	var now: Array = (s.champs + s.get("bench", [])).filter(func(c: Dictionary) -> bool: return c.role == "tank")
	check("a tank of before has a plain shield", now.all(func(c: Dictionary) -> bool: return c.eq.get("off") == {k = "shield", p = 2.0, n = "Worn Buckler", b = "buckler"}))
	for c: Dictionary in now:
		c.eq.erase("off")
	s.v = 1.0
	check("and nothing else is changed", s == before)
	s.v = float(St.SAVE_V)
	check("one put away since is not given anew", St.unpack(St.pack(s)) == s)


func test_core_saves() -> void:
	found()
	St.S.res.stone = 77.0
	Core.save()
	St.S = {}
	reopen()
	check("the core's save() keeps the town", St.S.res.stone == 77.0)


func test_every_byte() -> void:
	found()
	var raw: PackedByteArray = bytes(St.TOWN)
	var through := 0
	for i in raw.size():
		var r := raw.duplicate()
		r[i] ^= 1 << (i % 8)
		if St.unpack(r) != null:
			through += 1
	for n: int in [0, 1, 7, 39, 40, 41, raw.size() / 2, raw.size() - 1]:
		if St.unpack(raw.slice(0, n)) != null:
			through += 1
	check("no damaged byte goes unnoticed (%d of %d did)" % [through, raw.size()], through == 0)


func test_damaged_town() -> void:
	found()
	var all := names()
	spoil(St.TOWN)
	var damaged: PackedByteArray = bytes(St.TOWN)
	reopen()
	check("the last good copy comes back", names() == all and St.problem == "restored")
	check("the damaged town is set aside", bytes(St.BROKEN) == damaged)
	check("and the town is whole again", St.unpack(bytes(St.TOWN)) != null)


func test_damaged_both() -> void:
	found()
	spoil(St.TOWN)
	spoil(St.GOOD)
	check("both damaged: no town", reopen() == ["no town"] and St.problem == "broken")
	check("and what there was is kept", bytes(St.BROKEN) != null)


func test_lost_town_file() -> void:
	found()
	var all := names()
	Device.remove(St.TOWN)
	reopen()
	check("only the good copy left: the town comes back", names() == all)


func test_death_in_battle() -> void:
	found()
	var c := fall()
	check("the death is in the save at once", St.S.slain.any(
		func(s: Dictionary) -> bool: return s.n == c.name))
	check("closed in the battle: buried at the start", reopen() == [c.name] and buried(c.name))
	check("once", reopen() == [] and buried(c.name))


func test_death_older_copy() -> void:
	# The town and its copy as they were before the battle are put back.
	found()
	var old: PackedByteArray = bytes(St.TOWN)
	var c := fall()
	Device.write(St.TOWN, old)
	Device.write(St.GOOD, old)
	check("an older town put back: the note buries them", reopen() == [c.name] and buried(c.name))


func test_death_damaged_town() -> void:
	# The good copy is from before; the newest is damaged.
	found()
	var old: PackedByteArray = bytes(St.TOWN)
	var c := fall()
	Device.write(St.GOOD, old)
	spoil(St.TOWN)
	check("damaged after a death: still dead", reopen() == [c.name] and buried(c.name))


func test_death_no_notes() -> void:
	# The notes are gone too, but the newest town is readable and only its trip is not.
	found()
	var older: Dictionary = St.S.duplicate(true)
	var c := fall()
	var newer: Dictionary = St.S.duplicate(true)
	St.keep_dead(newer, older)
	check("an older copy takes over the deaths", older.slain.any(
		func(s: Dictionary) -> bool: return s.n == c.name))
	Burial.bury_left()
	St.keep_dead(St.S, older)
	check("each once", older.slain.size() == 1)
	var other: Dictionary = older.duplicate(true)
	other.id = "another town"
	other.erase("slain")
	St.keep_dead(St.S, other)
	check("never into another town", not other.has("slain"))


func test_full_disk() -> void:
	found()
	var old: PackedByteArray = bytes(St.TOWN)
	Device.refuse = true
	var c := fall()
	check("nothing can be written: the fight waits", St.hold)
	check("and the player is told", told.has("unsaved " + c.name))
	Notes.retry_notes()
	check("it waits on", St.hold)
	Device.refuse = false
	Notes.retry_notes()
	check("room again: it goes on", not St.hold)
	Device.write(St.TOWN, old)
	Device.write(St.GOOD, old)
	check("and the death is known", reopen() == [c.name] and buried(c.name))


func test_note_damaged() -> void:
	found()
	var old: PackedByteArray = bytes(St.TOWN)
	var c := fall()
	Device.write(St.TOWN, old)
	Device.write(St.GOOD, old)
	var raw: PackedByteArray = bytes(Notes.FILES[0])
	raw[20] = 33
	Device.write(Notes.FILES[0], raw)
	check("one file of notes damaged: the other tells", reopen() == [c.name])


func test_note_never_kills_another() -> void:
	found()
	var c := fall()
	reopen()
	# Somebody new of the same name, in the same town.
	var d := Units.newcomer()
	d.name = c.name
	St.save()
	check("a new champion of that name lives", reopen() == [] and names().has(c.name))
	# And another town on the same device.
	Device.remove(St.TOWN)
	Device.remove(St.GOOD)
	found()
	check("another town loses nobody", reopen() == [] and St.all_c().size() > 1)


func test_notes_crossed_out() -> void:
	found()
	var c := fall()
	reopen()
	check("a note stays for an hour", Notes.read_notes().size() == 1)
	time += 3.7e6
	St.S.res.wood += 1
	St.save()
	St.S.res.wood += 1
	St.save()
	check("then it is crossed out", Notes.read_notes().is_empty() and buried(c.name))


func test_many_notes() -> void:
	found()
	for i in 6:
		Units.newcomer()
	St.save()
	var old: PackedByteArray = bytes(St.TOWN)
	var all := names()
	Burial.fell_in_battle(lost("defense", St.all_c()))
	Device.write(St.TOWN, old)
	Device.write(St.GOOD, old)
	var fell := reopen()
	fell.sort()
	all.sort()
	check("a whole town falls and stays fallen", fell == all and St.all_c().is_empty())


func test_newer_version() -> void:
	found()
	var raw: PackedByteArray = bytes(St.TOWN)
	raw.encode_u32(4, St.SAVE_V + 1)
	Device.write(St.TOWN, raw)
	check("a newer game's town is not opened", reopen() == ["no town"] and St.problem == "newer")
	St.S = St.fresh()
	check("nor written over", not St.save() and bytes(St.TOWN) == raw)


func test_second_window() -> void:
	found()
	var raw: PackedByteArray = bytes(St.TOWN)
	St.S.res.wood = 5.0
	St.save()
	var other: PackedByteArray = bytes(St.TOWN)
	Device.write(St.TOWN, raw)
	St.S.res.wood = 6.0
	check("another window saved since: this one does not", not St.save() and bytes(St.TOWN) == raw)
	check("(it is told)", told.has("changed") and other != raw)


func test_unsound_town() -> void:
	found()
	var raw: PackedByteArray = bytes(St.TOWN)
	St.S.champs[0].star = 99.0
	check("an unsound town is not saved", not St.save() and bytes(St.TOWN) == raw)


func test_cut_while_writing() -> void:
	# Closed while the new file is half written: the old one is still there.
	found()
	var all := names()
	var raw: PackedByteArray = bytes(St.TOWN)
	var f := FileAccess.open(Device.folder.path_join(St.TOWN + ".new"), FileAccess.WRITE)
	f.store_buffer(raw.slice(0, raw.size() / 2))
	f.close()
	reopen()
	check("half a new file harms nothing", names() == all and St.problem == "")
	check("and the next save works", St.save())


func test_time_zones() -> void:
	# Founded where it is some hour of the day, then taken where it is 8 hours later.
	var zone := [-5 * 3.6e6]
	Device.offset = func(_at: float) -> float: return zone[0]
	found()
	var here := Clock.hour_of(St.S.wt)
	check("a new town has the phone's time of day", here == fposmod(floorf((time + zone[0]) / 3.6e6), 24))
	zone[0] = 3 * 3.6e6
	reopen()
	check("travel: the town follows the phone", Clock.hour_of(St.S.wt) == fposmod(here + 8, 24))
	# Summer time: the device is asked about the moment itself, once for each quarter of an hour.
	Device.offset = Callable()
	var was := Device.ask_zone
	var asked := []
	var turn := 1793512800000.0
	Device.ask_zone = func(at: float) -> Variant:
		asked.append(at)
		return -4 * 3.6e6 if at < turn else -5 * 3.6e6
	var hours := [-3.6e6, -1.0, 0.0, 1.0, 3.6e6].map(func(d: float) -> float: return Clock.hour_of(turn + d))
	check("the night the clocks go back has one hour twice: %s" % [hours], hours == [1.0, 1.0, 1.0, 1.0, 2.0])
	check("asked %d times for 5 moments" % asked.size(), asked.size() == 4)
	Device.ask_zone = func(_at: float) -> Variant: return null
	Device._zones.clear()
	check("a device that cannot say: what it is now", Device.zone(turn) == Time.get_time_zone_from_system().bias * 60000.0)
	Device._zones.clear()
	Device.ask_zone = was
	Device.offset = func(_at: float) -> float: return 0.0
