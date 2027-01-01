## One part of the walks that today's game walked (walks.js), walked again: the same town, dice and orders.
extends SceneTree

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Burial := preload("res://rules/battle/burial.gd")
const JoinTown := preload("res://rules/battle/jointown.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const Road := preload("res://rules/battle/road.gd")
const Stick := preload("res://rules/battle/stick.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")
const Device := preload("res://rules/town/device.gd")
const Town := preload("res://rules/town/town.gd")
const Play := preload("res://checks/play.gd")


func _init() -> void:
	var name := OS.get_cmdline_user_args()[0]
	Device.folder = "res://user-save-" + name
	JoinTown.join()
	Road.on = true
	Num.matched = true
	var got := []
	for tale: Dictionary in JSON.parse_string(FileAccess.get_file_as_string("res://walks-%s.json" % name)):
		got.append(walked(tale))
	var to := FileAccess.open("res://walks-gd-%s.json" % name, FileAccess.WRITE)
	to.store_string(JSON.stringify(got, "", true, true))
	to.close()
	quit()


func road_do(c: Dictionary) -> Variant:
	match c.k:
		"setout":
			return str(Road.road_try(c.trial) if c.has("trial") else Road.road_set_out(int(c.i)))
		"walk":
			Road.road_walk(c.circle, c.get("east", false), c.get("side", false))
			return null
		"travel":
			return str(Road.road_travel(c.home))
		"shut":
			Raid.raid_close()
			return null
		"day":
			State.S.wt += 86400000.0
			Clock.set_world(State.S.wt)
			return null
		"reopen":
			Hooks.emit("save:prepare")
			_through_text()
			var s: Dictionary = State.S.duplicate(true)
			Raid.raid_forget()
			State.RUN.busy = false
			State.S = s
			var fell: Array = Burial.bury_left()
			Road.road_upgrade()
			Link.back_to_work.call()
			return ",".join(fell + [str(Road.road_resume())])
	return Play.do_it(c)


## The walk in the save is the same after being a text.
func _through_text() -> void:
	var run: Variant = State.S.road.get("run") if State.S.get("road") else null
	if not run:
		return
	var was: Variant = JSON.parse_string(JSON.stringify(run, "", true, true))
	var back: F.Battle = TripSave.unpack(was.battle)
	var why := Play._parted(was.battle, JSON.parse_string(JSON.stringify(TripSave.pack(back), "", true, true)))
	back.clear()
	if why:
		push_error("A walk read back from its text is another walk: " + why)


func road_picture() -> float:
	var R := F.R
	var a: float = R.haul + 3 * R.gear.size() + 7 * R.snares.size() + R.savedAt
	if R.road:
		a += 11 * R.road.i + R.road.chance
	for g in R.gobs:
		a += (1 if g.back else 0) + (5 if g.denSleeper else 0)
		# (What a side path's own are up to: roadside.gd.)
		a += (29 if g.ready else 0) + (31 if g.unready else 0) + (37 if g.sprung else 0)
		a += (41 if g.flee else 0) + (43 if g.fled else 0) + (47 if g.horned else 0)
	for k: Array in [["line", 53], ["arch", 59], ["horn", 61]]:
		if R.side != null and R.side.get(k[0]):
			a += k[1]
	for c: Dictionary in R.map.chests:
		a += (17 if c.open else 0) + (19 if c.get("blocked") else 0)
	return a + 23 * (R.dest.get("bends", []).size() if R.dest else 0)


func town_now() -> Dictionary:
	var s := Play.town()
	if s.get("road"):
		s.road.run = true if s.road.get("run") else false
	return s


func walked(tale: Dictionary) -> Dictionary:
	if DirAccess.dir_exists_absolute(Device.folder):
		for f in DirAccess.get_files_at(Device.folder):
			DirAccess.remove_absolute(Device.folder.path_join(f))
	State.S = tale.before
	State.SET = tale.set
	State.flags = {}
	State.RUN = {busy = false, hold = false, closed = false}
	State.saver = func() -> bool:
		Hooks.emit("save:prepare")
		return true
	Clock.real = func() -> float: return 1.7e12
	Clock.set_world(State.S.wt)
	Stick.steer(null)
	var heard := {}
	var ears := {}
	for name: String in ["sound", "fx", "gear", "loot", "raid:close", "raid:hud"]:
		ears[name] = func(...args: Array) -> void:
			var what: String = args[1].n if name == "gear" else str(int(args[1])) if name == "loot" else str(args[0]) if args else ""
			var key := name + ":" + what
			heard[key] = heard.get(key, 0) + 1
		Hooks.on(name, ears[name])
	ears.redraw = Town.tidy
	Hooks.on("redraw", ears.redraw)
	var out := {steps = [], said = [], answers = [], shown = [], heard = heard}
	Dice.with_dice(int(tale.seed) + 5000000, func() -> void:
		var msg := ""
		var next := 0
		var asked: Array = tale.asked
		for i in int(tale.n) + 1:
			while next < asked.size() and int(asked[next][0]) == i:
				var c: Dictionary = asked[next][1]
				out.answers.append(road_do(c) if F.R or c.k in ["setout", "day", "reopen"] else "no battle")
				next += 1
				if c.k in ["setout", "travel", "reopen", "shut"]:
					out.said.append([i, town_now()])
			if i == int(tale.n):
				break
			if tale.stick and F.R:
				Stick.picture()
			if not F.R:
				out.steps.append([0.0, 0.0, 0.0, 0.0])
				continue
			var over := F.R.over
			if not over:
				RaidFight.raid_step(0.05)
			if F.R.over and not over:
				out.said.append([i, town_now()])
			out.steps.append(Play.picture() + [road_picture()])
			if absf(i - tale.look) < 3:
				out.shown.append([i, Play.everybody()])
			if F.R.msg != msg:
				msg = F.R.msg
				out.said.append([i, msg])
		out.steps.append([Dice.rand(), 0.0, 0.0, 0.0])
	)
	out.end = town_now()
	Raid.raid_forget()
	for name: String in ears:
		Hooks.off(name, ears[name])
	return out
