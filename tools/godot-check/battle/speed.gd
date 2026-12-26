## How long a step of the battle takes: the battles of one of battles.js's files, played again with their orders, and only
## the step itself on the clock.
extends SceneTree

const Play := preload("res://checks/play.gd")
const Clock := preload("res://rules/core/clock.gd")
const Dice := preload("res://rules/core/dice.gd")
const F := preload("res://rules/battle/fight.gd")
const JoinTown := preload("res://rules/battle/jointown.gd")
const Num := preload("res://rules/core/num.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const State := preload("res://rules/core/state.gd")

var took := PackedInt64Array()
var fights := PackedInt64Array()
var threw := 0.0


func _init() -> void:
	var words := OS.get_cmdline_user_args()
	Num.matched = words.size() < 2  # ("plain": as the game itself runs, and then no longer the very same battle)
	JoinTown.join()
	State.saver = Callable()
	var tales: Array = JSON.parse_string(FileAccess.get_file_as_string("res://%s.json" % words[0]))
	for tale: Dictionary in tales:
		Clock.real = func() -> float: return 1.7e12
		State.S = tale.before
		State.SET = tale.set
		State.flags = {skyAuto = 1} if tale.get("auto") else {}
		State.RUN = {busy = false, hold = false, closed = false}
		Clock.set_world(State.S.wt)
		Dice.with_dice(int(tale.seed) + 5000000, one.bind(tale))
		Raid.raid_forget()
	took.sort()
	fights.sort()
	print("SPEED ", JSON.stringify({all = tell(took), fighting = tell(fights), dice = threw}))
	quit()


func one(tale: Dictionary) -> void:
	Play.begin(tale)
	var r := F.R
	var next := 0
	var asked: Array = tale.asked
	var dt: float = tale.how.dt
	for i in int(tale.n):
		while next < asked.size() and int(asked[next][0]) == i:
			Play.do_it(asked[next][1])
			next += 1
		if F.R != r or r.over:
			break
		var from := Time.get_ticks_usec()
		RaidFight.raid_step(dt)
		from = Time.get_ticks_usec() - from
		took.append(from)
		if r.gobs.any(func(g: F.Body) -> bool: return g.aggro and not g.dead):
			fights.append(from)
	threw += Dice.rand()


func tell(all: PackedInt64Array) -> Dictionary:
	var sum := 0
	for v in all:
		sum += v
	var n := all.size()
	return {} if not n else {n = n, mean = sum / float(n), half = all[n / 2], most = all[int(n * 0.95)], worst = all[n - 1]}
