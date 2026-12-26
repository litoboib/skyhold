# TRIAL (README.md): checks small pieces against today's exact answers, then plays the battles of starts.json.
#   godot --headless --path tools/godot-trial --script trial.gd -- starts|matched part/parts     (run.js does it)
extends SceneTree

const Battle := preload("battle.gd")
const DIST := "../../dist/"


func read(file: String) -> Variant:
	var path := ProjectSettings.globalize_path("res://") + DIST + file
	var got: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if got == null:
		push_error("Cannot read " + path + " (README.md says how to make it)")
		quit(1)
	return got


func _init() -> void:
	var args := OS.get_cmdline_user_args()
	var part := args[1].split("/")
	var tables := {}
	for name: String in ["dungeons", "skills", "monsters"]:
		tables[name] = read("data/" + name + ".json")
	var starts: Array = read("godot-trial/" + args[0] + ".json")
	if part[0] == "1":
		answers(tables, starts[0])
	Battle.matched = args[0] == "matched"
	var out := []
	for i in range(int(part[0]) - 1, starts.size(), int(part[1])):
		out.append(play(tables, starts[i], i))
	var file := FileAccess.open(
		ProjectSettings.globalize_path("res://") + DIST + "godot-trial/%s-%s.json" % [args[0], part[0]], FileAccess.WRITE
	)
	file.store_string(JSON.stringify(out))
	file.close()
	quit()


func play(tables: Dictionary, start: Dictionary, at: int) -> Dictionary:
	var b := Battle.new(tables, start)
	var sums: Array = start.get("sums", [])
	var steps := 0
	var hurt := 0.0
	var parted := -1
	var from := Time.get_ticks_usec()
	var aside := 0  # (time spent comparing, not playing)
	while not b.over and steps < 36000:
		var was := b.units.map(func(u: RefCounted) -> float: return u.hp)
		b.step(0.05)
		for i in b.units.size():
			hurt += maxf(0, was[i] - b.units[i].hp) / b.units[i].top
		if parted < 0 and sums.size():
			var look := Time.get_ticks_usec()
			var sum := 0.0
			for u in b.units:
				sum += u.x + 3 * u.y + 7 * u.hp + 11 * u.mp
			for g in b.gobs:
				sum += g.x + 3 * g.y + 7 * g.hp
			if steps >= sums.size() or absf(sum - sums[steps]) > 1e-6:
				parted = steps
			aside += Time.get_ticks_usec() - look
		steps += 1
	var got := {
		at = at,
		won = b.won,
		deaths = b.units.filter(func(u: RefCounted) -> bool: return u.dead).size(),
		steps = steps,
		killed = b.killed,
		of = b.gobs.size(),
		hurt = hurt,
		ms = (Time.get_ticks_usec() - from - aside) / 1000.0,
		parted = parted,
	}
	b.clear()
	return got


## The questions of `npm run answers` about pieces this trial has.
func answers(tables: Dictionary, start: Dictionary) -> void:
	var asked := {}
	var wrong := {}
	var b := Battle.new(tables, start)
	for q: Dictionary in read("answers.json"):
		var got: Variant = null
		var a: Variant = q.ask
		match q.rule:
			"seededRng":
				var dice := Battle.Dice.new(int(a.seed))
				got = range(int(a.rolls)).map(func(_i: int) -> float: return dice.roll())
			"sort":
				got = Battle.steady(a.list, func(x: Dictionary, y: Dictionary) -> bool: return x.rank < y.rank)
			"levelMap":
				b.w = q.answer.w
				b.h = q.answer.h
				b.cols = int(q.answer.cols)
				b.rows = int(q.answer.rows)
				b.grid = PackedByteArray()
				for ch: String in q.answer.grid:
					b.grid.append(int(ch))
				continue
			"dWalk":
				got = b.d_walk(a[0], a[1])
			"dSnap":
				got = plain(b.d_snap(a[0], a[1]))
			"dClear":
				got = b.d_clear(Battle.Spot.new(a[0].x, a[0].y), Battle.Spot.new(a[1].x, a[1].y))
			"dPath":
				var way := b.d_path(Battle.Spot.new(a[0].x, a[0].y), a[1], a[2])
				got = way.map(plain) if way.size() else null
			"turn":
				got = Battle.turn(a[0], a[1])
			"hitChance":
				var kind: Dictionary = tables.monsters.MONSTER[a.kind]
				var agi: float = kind.get("agi", tables.monsters.FAMILY.Goblins.agi)
				got = maxf(b.RAID.hitMin, a.acc - agi)
			"raidHurtUnit":
				var u := b.units[0]
				u.hp = 500
				u.def = a.def
				u.wall = a.wall
				b.hurt_unit(u, a.blow)
				got = 500 - u.hp
			_:
				continue  # (prices, champions' numbers: not part of a battle)
		asked[q.rule] = asked.get(q.rule, 0) + 1
		if not same(got, q.answer):
			wrong[q.rule] = wrong.get(q.rule, 0) + 1
	b.clear()
	print("Small questions asked: ", asked, "; answered differently: ", wrong if wrong.size() else "none")


func plain(p: RefCounted) -> Variant:
	return {x = p.x, y = p.y} if p else null


func same(a: Variant, b: Variant) -> bool:
	if a is Array and b is Array:
		if a.size() != b.size():
			return false
		for i in a.size():
			if not same(a[i], b[i]):
				return false
		return true
	if a is Dictionary and b is Dictionary:
		return a.size() == b.size() and a.keys().all(func(k: String) -> bool: return b.has(k) and same(a[k], b[k]))
	if a is float and b is float:
		return absf(a - b) <= 1e-9 * maxf(1.0, absf(b))
	return a == b
