## Plays the steps that play.js wrote down from today's game, by the rules of godot/rules/town/.
##   -- <name> sync   before each step the town is set to what it was in today's game
##   -- <name> run    the town is set once, at the start: a whole game must stay the same
extends SceneTree

const Dice := preload("res://rules/core/dice.gd")
const Check := preload("res://rules/town/savecheck.gd")
const Clock := preload("res://rules/town/clock.gd")
const Device := preload("res://rules/town/device.gd")
const St := preload("res://rules/town/state.gd")
const Town := preload("res://rules/town/town.gd")
const Deeds := preload("deeds.gd")

const F := preload("res://rules/battle/fight.gd")
const JoinTown := preload("res://rules/battle/jointown.gd")
const Trip := preload("res://rules/battle/trip.gd")

# (Where a rule stands on both sides, the first of these is the one that is played.)
const FIRST := ["burial", "trip", "mist", "contracts", "wear", "pack", "combat", "tripodds", "tactics", "potions", "defenses"]
const DIRS := ["res://rules/town/", "res://rules/core/", "res://rules/battle/"]

var _fns := {}
var _most := {}  # how many arguments each takes
var _was := {}


func _init() -> void:
	var words := OS.get_cmdline_user_args()
	Device.folder = "res://user-" + words[0] + "-" + words[1]
	# The time zone the web game plays in: { start, zone: [[from this moment, ms from UTC], ...] }.
	var world: Dictionary = plain(JSON.parse_string(FileAccess.get_file_as_string("res://" + words[0] + ".world")))
	Device.offset = func(at: float) -> float:
		var ms := 0.0
		for z: Array in world.zone:
			if at >= z[0]:
				ms = z[1]
		return ms
	Device.clock = func() -> float: return world.start
	Clock.real = Device.clock
	Clock.clock_held(func() -> bool: return true)
	JoinTown.join()
	var files := FIRST.map(func(f: String) -> String: return "res://rules/battle/" + f + ".gd")
	for dir: String in DIRS:
		for f in DirAccess.get_files_at(dir):
			if f.ends_with(".gd") and not files.has(dir + f):
				files.append(dir + f)
	for f: String in files:
		if f:
			var s: GDScript = load(f)
			for m in s.get_script_method_list():
				_most[m.name] = maxi(m.args.size(), _most.get(m.name, 0))
				if not _fns.has(m.name):
					_fns[m.name] = Callable(s, m.name)
				if not _fns.has(f.get_file().get_basename() + "." + m.name):
					_fns[f.get_file().get_basename() + "." + m.name] = Callable(s, m.name)
	for m in (Deeds as GDScript).get_script_method_list():
		_fns["deeds." + m.name] = Callable(Deeds, m.name)
		_most["deeds." + m.name] = m.args.size()
	var from := FileAccess.open("res://" + words[0] + ".steps", FileAccess.READ)
	var to := FileAccess.open("res://" + words[0] + "." + words[1], FileAccess.WRITE)
	var sync := words[1] == "sync"
	St.S = {}
	var js := {}  # the town in today's game, as it was after the last step
	var n := 0
	while not from.eof_reached():
		var line := from.get_line()
		if line == "":
			continue
		var step: Dictionary = plain(JSON.parse_string(line))
		var apart: bool = step.op in ["start", "aside"]  # (what changed is given, not played)
		if sync:
			var run: Variant = St.S.get("mistRun")
			St.S = js.duplicate(true)
			_same_trip(run)
		St.busy = step.get("busy", false)
		if apart:
			if not sync:
				for k: String in step.delta:
					St.S[k] = step.delta[k].duplicate(true) if step.delta[k] is Array or step.delta[k] is Dictionary else step.delta[k]
				for k: String in step.gone:
					St.S.erase(k)
			to.store_line("{}")
		else:
			_was = {}
			for k: String in St.S:
				_was[k] = var_to_bytes(St.S[k])
			to.store_line(JSON.stringify(play(step), "", false, true))
		for k: String in step.delta:
			js[k] = step.delta[k]
		for k: String in step.gone:
			js.erase(k)
		n += 1
		to.flush()
	to.close()
	print("played ", n - 1)
	quit()


## The trip under way goes on with the town that was just set: its party are that town's champions, as when the game is
## opened again (recover_mist).
static func _same_trip(run: Variant) -> void:
	var r := Trip._run
	if not r or r.over or not St.S.has("trip"):
		return
	if run != null:
		St.S.mistRun = run
	Trip._owner = St.S
	for u in r.units:
		var c: Variant = St.champion(u.name)
		if c != null:
			u.c = c


func play(step: Dictionary) -> Dictionary:
	var out := {}
	var name: String = step.op
	if not _fns.has(name):
		return {"why": "no " + name}
	Dice.with_dice(int(step.dice), func() -> void:
		var fn: Callable = _fns[name]
		var args := []
		for a: Variant in step.args:
			args.append(real(a))
		out.ret = fn.callv(args.slice(0, _most[name.get_slice("townplaces.", 1) if name.begins_with("townplaces.") else name]))
		if step.get("tidy"):
			Town.tidy()
		out.last = Dice.rand())
	# (A town the game would not take as sound could not be saved. The version is not in the steps.)
	if not Check.valid_town(St.S.merged({"v": 1.0})):
		out.why = "not a sound town"
	var delta := {}
	for k: String in St.S:
		# (The trip as it lies in the save has each game's own form: files.gd of the battles' check.)
		if k == "mistRun":
			continue
		if not _was.has(k) or var_to_bytes(St.S[k]) != _was[k]:
			delta[k] = St.S[k]
	out.delta = delta
	# Every number of the save is a float (godot/rules/core/README.md): 1 and 1.0 are not equal in a list.
	out.ints = []
	ints(delta, "", out.ints)
	out.gone = _was.keys().filter(func(k: String) -> bool: return not St.S.has(k))
	return out


static func ints(v: Variant, at: String, out: Array) -> void:
	if v is int:
		out.append(at)
	elif v is Array:
		for i in v.size():
			ints(v[i], at + "." + str(i), out)
	elif v is Dictionary:
		for k: Variant in v:
			ints(v[k], at + "." + str(k), out)


## Numbers that text cannot hold come as "~" and the 16 letters of their 8 bytes.
static func plain(v: Variant) -> Variant:
	if v is String:
		return v.substr(1).hex_decode().decode_double(0) if v.begins_with("~") else v
	if v is Array:
		return v.map(plain)
	if v is Dictionary:
		var out := {}
		for k: String in v:
			out[k] = plain(v[k])
		return out
	return v


## What an argument stands for: a champion, an item, a plot...
static func real(a: Variant) -> Variant:
	if a is Array:
		return a.map(real)
	if not a is Dictionary:
		return a
	if a.has("@c"):
		return St.champion(a["@c"])
	if a.has("@stash"):
		return St.S.stash[a["@stash"]]
	if a.has("@bag"):
		return St.champion(a["@bag"][0]).inv[a["@bag"][1]]
	if a.has("@worn"):
		return St.champion(a["@worn"][0]).eq.get(a["@worn"][1])
	if a.has("@plot"):
		return St.S.plots[a["@plot"]]
	if a.has("@guard"):
		return St.S.def.guards[a["@guard"]]
	if a.has("@S"):
		return St.S
	return a
