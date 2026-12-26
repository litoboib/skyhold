## Battles and trips with the town's real files (rules/town/state.gd, deathnote.gd): the game is closed in the middle, files
## are damaged or an older copy is put back, and it opens again. Nobody who fell may come back. A line for each "BAD".
extends SceneTree

const Clock := preload("res://rules/core/clock.gd")
const Dice := preload("res://rules/core/dice.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Burial := preload("res://rules/battle/burial.gd")
const F := preload("res://rules/battle/fight.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const Trip := preload("res://rules/battle/trip.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")
const Device := preload("res://rules/town/device.gd")
const Notes := preload("res://rules/town/deathnote.gd")
const Opening := preload("res://rules/town/opening.gd")
const St := preload("res://rules/town/state.gd")
const Town := preload("res://rules/town/town.gd")

var time := 1780304400000.0
var bad := 0
var good := 0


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
	for m in get_script().get_script_method_list():
		if m.name.begins_with("test_"):
			Dice.seed_with(m.name)
			wipe()
			call(m.name)
			close()
	wipe()
	print("%d checks good, %d bad" % [good, bad])
	quit()


func wipe() -> void:
	Device.refuse = false
	if DirAccess.dir_exists_absolute(Device.folder):
		for f in DirAccess.get_files_at(Device.folder):
			DirAccess.remove_absolute(Device.folder.path_join(f))


func close() -> void:
	Raid.raid_forget()
	if Trip.trip():
		Trip.trip().clear()
	St.battle = null
	St.S = {}


## The game is closed as it stands and opened again, in the order jointown.gd tells.
func reopen() -> Array:
	close()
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
	Trip.recover_mist()
	Town.tidy()
	St.finish_load()
	return fell


func found() -> void:
	St.closed = false
	St.busy = false
	St.load_town()
	St.S = St.fresh()
	Opening.found_plain("Aria")
	St.S.res.food = 400.0
	St.S.res.wood = 400.0
	St.S.manaCrystals = 9999.0
	Notes.read_notes()
	Town.tidy()
	St.finish_load()
	St.save()


func go_out() -> F.Battle:
	Raid.start_dungeon(1, {region = "woods", fed = 3, kits = 0, lantern = false, frame = true, far = "near"})
	for i in 200:
		RaidFight.raid_step(0.05)
	return F.R


func names() -> Array:
	return St.all_c().map(func(c: Dictionary) -> String: return c.name)


func graves(n: String) -> int:
	return St.S.get("fallen", []).filter(func(f: Dictionary) -> bool: return f.n == n).size()


func files() -> Array:
	return [Device.read(St.TOWN), Device.read(St.GOOD)]


func put_back(was: Array) -> void:
	Device.write(St.TOWN, was[0])
	Device.write(St.GOOD, was[1])


func places(r: F.Battle) -> Array:
	return (r.units + r.gobs).map(func(o: F.Body) -> Array: return [o.name, o.x, o.y, o.hp, o.dead])


## The last of the party falls to the first monster's blows, as in any battle, and the fight goes on.
func strike(r: F.Battle) -> String:
	var u: F.Body = r.units.back()
	for i in 100:
		if u.dead:
			break
		RaidHits.raid_hurt_unit(u, 999.0, r.gobs[0])
	RaidFight.raid_step(0.05)
	return u.name if u.dead else ""


func test_trip_goes_on() -> void:
	found()
	var r := go_out()
	check("the party is out", r != null and r.mist and St.S.has("trip"))
	St.save()
	var was := places(r)
	var t := r.t
	check("nobody fell by closing", reopen() == [] and St.problem == "")
	var back := Trip.trip()
	check("the trip goes on where it was", back != null and back.t == t and places(back) == was)
	check("the town is as it was", back.units.all(func(u: F.Body) -> bool: return is_same(u.c, St.champion(u.name))))
	for i in 5:
		time += 5000
		St.S.wt += 5000 * 24.0
		Trip.trip_tick()
	check("and time passes on it", Trip.trip() != null and Trip.trip().t > t)


func test_catching_up() -> void:
	found()
	var r := go_out()
	Trip.trip_leave()
	St.save()
	var held: Callable = Clock._holds.pop_front()  # (this once the world's clock runs)
	Clock.world_now()
	r.mist.at = St.S.wt
	time += 30000
	Trip.trip_tick(0.0001)
	check("the party catches up in pieces", Trip.catching_up())
	var at: float = St.S.wt
	time += 5000
	Clock.world_now()
	check("and the world waits for them", St.S.wt == at)
	var t := r.t
	var owed: float = r.mist.owed
	St.save()
	reopen()
	check("closed there, nothing is lost", owed > 20 and Trip.trip().t == t and is_equal_approx(Trip.trip().mist.owed, owed))
	check("nor is anything still held", not Trip.catching_up())
	for i in 9999:
		Trip.trip_tick(0.0001)
		if not Trip.catching_up():
			break
	check("they go on where they were", not Trip.trip() or Trip.trip().mist.owed < 0.05 and Trip.trip().t > t + 20)
	at = St.S.wt
	time += 1000
	Clock.world_now()
	check("and the world goes on too", St.S.wt == at + 24000)
	Clock._holds.push_front(held)


func test_a_death_out_there() -> void:
	found()
	var r := go_out()
	St.save()
	var older := files()
	var n := strike(r)
	check("one fell on the trip and is buried at once", n and not names().has(n) and graves(n) == 1)
	reopen()
	check("still gone", not names().has(n) and graves(n) == 1)
	check("and in the trip too", Trip.trip().units.any(func(u: F.Body) -> bool: return u.name == n and u.dead))
	put_back(older)
	check("an older copy does not bring them back", reopen() == [n] and not names().has(n) and graves(n) == 1)
	check("nor on its trip", Trip.trip().units.any(func(u: F.Body) -> bool: return u.name == n and u.dead))
	check("whose others go on", Trip.trip().units.any(func(u: F.Body) -> bool: return not u.dead))


func test_a_death_in_a_battle() -> void:
	found()
	var older := files()
	Raid.start_dungeon(1)
	check("the town knows of the battle", is_same(St.battle, F.R))
	var n := strike(F.R)
	check("one fell in a battle that goes on", n and not F.R.over and St.S.slain.size() == 1)
	check("closed there: they are buried", reopen() == [n] and not names().has(n) and graves(n) == 1)
	check("and nobody else", St.S.fallen.size() == 1 and not St.S.has("slain"))
	put_back(older)
	check("an older copy does not bring them back", reopen() == [n] and not names().has(n) and graves(n) == 1)


func test_a_full_disk() -> void:
	found()
	Raid.start_dungeon(1)
	Device.refuse = true
	var n := strike(F.R)
	var t := F.R.t
	RaidFight.raid_step(0.05)
	check("a death that cannot be written down stops the battle", n and St.hold and F.R.t == t)
	Device.refuse = false
	Notes.retry_notes()
	RaidFight.raid_step(0.05)
	check("until there is room", not St.hold and F.R.t > t)
	check("and then they are buried", reopen() == [n] and graves(n) == 1)


func test_a_damaged_trip() -> void:
	found()
	var r := go_out()
	var all := names()
	St.save()
	var gone: String = r.units.back().name
	var s: Dictionary = St.S.duplicate(true)
	s.champs = s.champs.filter(func(c: Dictionary) -> bool: return c.name != gone)
	check("a town that misses one of the party does not fit its trip", not TripSave.trip_fits(s))
	St.S.mistRun = {id = 0.0, of = "Battle", has = []}
	var raw := St.pack(St.S)
	put_back([raw, raw])
	check("a broken trip is over and nobody dies of it", reopen() == [] and not St.S.has("trip") and names() == all)
	check("the party can go again", go_out() != null)
