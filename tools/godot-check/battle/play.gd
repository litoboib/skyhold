## Plays in Godot what today's game played (fights.js): the same town, the same dice, the same orders at the same steps.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Dash := preload("res://rules/battle/dash.gd")
const Delve := preload("res://rules/battle/delve.gd")
const FreeShot := preload("res://rules/battle/freeshot.gd")
const Gather := preload("res://rules/battle/gather.gd")
const Burial := preload("res://rules/battle/burial.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const JoinTown := preload("res://rules/battle/jointown.gd")
const Town := preload("res://rules/town/town.gd")
const Mist := preload("res://rules/battle/mist.gd")
const MistFoes := preload("res://rules/battle/mistfoes.gd")
const Text := preload("res://rules/core/text.gd")
const TripOdds := preload("res://rules/battle/tripodds.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")
const FindAsk := preload("res://rules/battle/findask.gd")
const Finds := preload("res://rules/battle/finds.gd")
const OpeningStreet := preload("res://rules/battle/openingstreet.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidDefense := preload("res://rules/battle/raiddefense.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const RaidRest := preload("res://rules/battle/raidrest.gd")
const Stick := preload("res://rules/battle/stick.gd")
const Trip := preload("res://rules/battle/trip.gd")
const TripGear := preload("res://rules/battle/tripgear.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")
## The clocks that picture() counts.
const UNIT_CLOCKS := [
	"hitT", "calm", "hgcd", "wcd", "ccd", "bcd", "kcd", "rcd", "scd", "wall", "hid", "sh", "grit", "face"
]
const PATH_CLOCKS := ["bar", "barT", "bells", "reprise", "blows", "wins", "reckon"]
const GOB_CLOCKS := ["cd", "hitT", "slow", "taunt", "daze", "mire", "feeble", "pin", "fury", "snared", "face"]


static func do_it(c: Dictionary) -> Variant:
	var R := F.R
	var u: F.Body = R.units[int(c.u)] if R and c.has("u") else null
	match c.k:
		"cast":
			return RaidOrders.raid_cast(
				u, c.id, c.get("dir", NAN), R.units[int(c.to)] if c.has("to") else null, c.get("at")
			)
		"tap":
			Delve.delve_tap(c.x, c.y, c.get("things", false))
			return null
		"dash":
			var did := Dash.steer_dash(u, c.get("dir"))
			if did == "dash":
				Stick.go_on()
			return did
		"stick":
			Stick.steer(c.dir)
			return null
		"fire":
			FreeShot.raid_fire(c.on, c.get("a", NAN))
			return null
		"swing":
			RaidOrders.raid_attack(u, c.get("a", NAN))
			return null
		"gather":
			Gather.raid_gather()
			return null
		"rest":
			RaidRest.raid_rest()
			return null
		"item":
			return RaidOrders.raid_use_item(u, int(c.i))
		"move":
			RaidOrders.raid_order_move(u, c.x, c.y)
			return null
		"attack":
			# (Battles that have parted may not have called as many goblins: the check says so, and goes on.)
			u.order = {k = "attack", g = R.gobs[mini(int(c.g), R.gobs.size() - 1)]}
		"stance":
			u.stance = c.to
		"manual":
			u.manual = c.on
		"lead":
			RaidOrders.raid_select(u)
		"hurt":
			u.hp = minf(u.hp, 1)
			return null
		"camp":
			Trip.raid_camp()
			return null
		"look":
			return str(Trip.trip_look())
		"back":
			Trip.trip_leave()
			return null
		"reopen":
			Hooks.emit("save:prepare")
			_through_text()
			var said := _fitting()
			Trip.recover_mist()
			return said
		"answer":
			return str(FindAsk.ask_choose(R if R else Trip.trip(), c.to))
		"alone":
			TripMind.by_itself(R, c.on)
			return null
		"far":
			Finds.set_far(R if R else Trip.trip(), c.to)
			return null
		"craft":
			return Pack.craft(R, c.id, int(c.n))
		"pack":
			TripGear.pack_wait(R, c.on)
			return null
		"puton":
			return TripGear.trip_equip(R, u, int(c.i))
		"takeoff":
			return TripGear.trip_unequip(R, u, c.slot)
		"take":
			return TripGear.take_found(R, u, int(c.i), c.on)
		"leave":
			return TripGear.leave_found(R, u, int(c.i))
		"go":
			R.brief = ""
			R.speed = 1.0
	return ""


static func picture() -> Array:
	var R := F.R
	var a := 0.0
	var b := float(R.fx.size())
	for u in R.units:
		a += u.x + 3 * u.y + 7 * u.hp + 11 * u.calm + 13 * u.cd + 17 * (u.blow.i + 1 if u.blow else 0.0) + 19 * (u.step.left if u.step else 0.0)
	for g in R.gobs:
		a += g.x + 3 * g.y + 7 * g.hp + (5.0 if g.aggro else 0.0)
	for k in R.clones:
		a += k.x + 3 * k.y + 7 * k.hp
	for s: Dictionary in R.txt:
		b += s.y
	if R.mist:
		var m: Dictionary = R.mist
		b += m.fatigue + 3 * m.crystals + 7 * m.askIn + 11 * (m.wood + m.kits)
	# Everybody's clocks, and what works on all.
	var c: float = R.mist.rations + R.mist.hunt / 1e6 if R.mist else 0.0
	for u in R.units:
		for k: String in UNIT_CLOCKS:
			c += u.get(k) if is_finite(u.get(k)) else 0.0
		if R.mist:
			c += u.hunger
		for k: String in u.hcd:
			c += u.hcd[k]
	for g in R.gobs:
		for k: String in GOB_CLOCKS:
			c += g.get(k)
		c += g.dots.size() + g.threat.size()
	for k in R.clones:
		c += k.cd + k.hitT
	for all: Dictionary in [R.buff, R.debuff]:
		for k: String in all:
			c += all[k]
	# What a Guardian's path keeps (pathfight.gd).
	for u in R.units:
		for k: String in PATH_CLOCKS:
			c += float(u.get(k))
		for x: Dictionary in u.debt:
			c += x.amt + x.left
		for k: String in ["fort", "firm", "pact", "refuse"]:
			var o: Variant = u.get(k)
			if o:
				c += o.left + o.get("room", 0.0)
		if u.brace:
			c += u.brace.n + u.brace.primed
	for g in R.gobs:
		c += g.drag + g.cowed + g.marked
	# A Mage's path: chains, the false name, hits towards crumbling, strikes to come (pathspells.gd).
	for u in R.units:
		c += u.shots + (u.chains.left + 3 * u.chains.on.size() + 5 * u.chains.echoes if u.chains else 0.0)
		c += u.lit.left + u.lit.at + 3 * u.lit.hit.size() if u.lit else 0.0
	for g in R.gobs:
		if g.crumbs:
			for n: float in g.crumbs.values():
				c += 7 * n
	for x: Dictionary in R.strikes:
		c += x.at + x["pow"]
	for x: Dictionary in R.tolls:
		c += x.at
	# A healer's path: the march, buds and flowers, veins, candles, bells and beats to come (pathheals.gd).
	for u in R.units:
		c += (u.march.left if u.march else 0.0) + u.growth + (11 + u.bud.left if u.bud else 0.0)
		c += u.bloom.amt + 3 * u.bloom.ticks + u.bloom.next if u.bloom else 0.0
	for g in R.gobs:
		c += 13 + g.vein.left + g.vein.paid.size() if g.vein else 0.0
	for x: Dictionary in R.candles:
		c += x.left + x.x
	for x: Dictionary in R.peals:
		c += x.left + x.next
	for x: Dictionary in R.hearts:
		c += x.left + x.next
	return [a, b, c]


## What a trip has gathered and noted.
static func trail(m: Dictionary) -> Dictionary:
	var got := {}
	for k: String in [
		"crystals", "wood", "stone", "herbs", "ore", "rations", "kits", "fatigue", "region", "weather", "auto", "log",
		"gear", "boxes", "met", "last", "answered", "grief", "lantern", "far"
	]:
		got[k] = m.get(k)
	got.finds = m.finds.size()
	var job: Variant = m.get("contract")
	got.job = {title = job.title, done = job.done, reward = job.reward} if job else null
	return got


## Everybody, for finding out where two battles part.
static func everybody() -> Array:
	var R := F.R
	var all := []
	all.append_array(R.units)
	all.append_array(R.gobs)
	all.append_array(R.clones)
	var out := []
	for i in all.size():
		var o: F.Body = all[i]
		out.append([
			o.name if o.name else o.k if o.k else "shadow", i, o.x, o.y, o.hp, o.calm, o.cd, o.scd, o.state, o.tag,
			1 if o.aggro else 0, R.units.find(o.tgt) if o.tgt else -9, R.gobs.find(o.fights) if o.fights else -9, o.taunt,
			o.slow, o.hid, o.ails.size(), o.dots.size(), 1 if o.windup else 0, o.lurk, o.wall, o.bub, 1 if o.dead else 0
		])
	return out


static func town() -> Dictionary:
	var all := State.S.duplicate(true)
	all.erase("mistRun")
	return all


## What the screens ask of a battle now and then, and of a trip before it begins.
static func glance() -> Array:
	var R := F.R
	var S := State.S
	var odds := []
	for one: Array in [["near", 7.0], ["half", 5.0], ["far", 2.0]]:
		var odd := TripOdds.trip_odds(S.champs, one[0], one[1])
		odd.p = roundf(odd.p * 1e6)
		odds.append(odd)
	var out := [
		R.gobs.filter(Delve.delve_shown).size(), odds, TripOdds.far_start(S), Trip.trip_why(State.all_c()),
		Contracts.board(S, "woods"), Contracts.board(S, "frost"),
		Mist.shortage(
			S, Mist.expedition_plan(S.champs.size(), {kits = 3.0, lantern = true, frame = true, fed = 7.0})
		)
	]
	if not R.mist:
		return out
	var all := Mist.mist_status(R)
	out.append_array([
		{left = all.left, day = all.day, night = all.night, foodDays = all.foodDays, rank = all.rank},
		FindAsk.ask_view(R), Contracts.contract_view(R), Pack.field_recipes(R, 2), Pack.kits_most(R), Pack.load_info(R),
		Text.joined(R.gobs.map(MistFoes.foe_activity), ","),
		R.units.map(func(u: F.Body) -> String: return TripGear.change_why(R, u)), Mist.can_build_tower(S)
	])
	return out


## Whether the trip fits its town, also if somebody were missing from the town, or the trip damaged.
static func _fitting() -> String:
	var s: Dictionary = State.S.duplicate(true)
	var names := func() -> String:
		var all: Array = s.champs + s.get("bench", [])
		return ",".join(all.map(func(c: Dictionary) -> String: return c.name))
	var said := [TripSave.trip_fits(s)]
	var gone: String = s.trip.team[0]
	s.champs = s.champs.filter(func(c: Dictionary) -> bool: return c.name != gone)
	said.append(TripSave.trip_fits(s))
	TripSave.mend_trip(s)
	said.append_array([names.call(), TripSave.trip_fits(s)])
	s.mistRun = {id = 0, list = []}
	said.append(TripSave.trip_fits(s))
	TripSave.mend_trip(s)
	said.append_array([not s.has("trip") and not s.has("mistRun"), names.call()])
	return " ".join(said.map(str))


## The trip comes back whole from the text of a save.
static func _through_text() -> void:
	var was: Variant = JSON.parse_string(JSON.stringify(TripSave.pack(Trip.trip()), "", true, true))
	var back: F.Battle = TripSave.unpack(was)
	var why := _parted(was, JSON.parse_string(JSON.stringify(TripSave.pack(back), "", true, true)))
	back.clear()
	if why:
		push_error("A trip read back from its text is another trip: " + why)


## Where two pieces of plain data part, or "". (Godot reads a number of many digits with the last one off now and then.)
static func _parted(a: Variant, b: Variant) -> String:
	if a is float and b is float:
		return "" if is_equal_approx(a, b) else "%s is %s" % [a, b]
	if typeof(a) != typeof(b) or not (a is Dictionary or a is Array):
		return "" if typeof(a) == typeof(b) and a == b else "%s is %s" % [a, b]
	if a.size() != b.size():
		return "%d and %d of them" % [a.size(), b.size()]
	for k: Variant in a if a is Dictionary else a.size():
		var why := "%s is missing" % k if b is Dictionary and not b.has(k) else _parted(a[k], b[k])
		if why:
			return "%s: %s" % [k, why]
	return ""


static func begin(tale: Dictionary) -> void:
	match tale.kind:
		"defense":
			RaidDefense.start_defense()
		"street":
			OpeningStreet.start_street()
		"mist", "trip", "home":
			Raid.start_dungeon(1, tale.how.pack)
		_:
			Raid.start_dungeon(1)


## Some time goes by: a few pictures in the field, five seconds in town.
## (Every other trip does it in pieces of a single step, as a phone does that catches up over many pictures.)
static func _on_the_clock(i: int, ms: float) -> void:
	if i % 25 == 24:
		State.S.wt += 30000 * 24.0
	if F.R:
		State.S.wt += 300 * 24.0
		Trip.trip_run(true, ms)
		while Trip.catching_up():
			Trip.trip_run(true, ms)
		return
	State.S.wt += 5000 * 24.0
	while true:
		Trip.trip_tick(ms)
		while Trip.catching_up():
			Trip.trip_tick(ms)
		if not Trip.trip() or Trip.trip().mist.owed <= 0.1:
			break


static func played(tale: Dictionary) -> Dictionary:
	Num.matched = true
	JoinTown.join()
	State.saver = Callable()  # (nothing here is ever loaded again)
	State.S = tale.before
	State.SET = tale.set
	State.flags = {skyAuto = 1} if tale.get("auto") else {}
	State.RUN = {busy = false, hold = false, closed = false}
	Clock.real = func() -> float: return 1.7e12
	Clock.set_world(State.S.wt)
	Stick.steer(null)
	var heard := {}
	var ears := {}
	for name: String in ["sound", "fx", "gear"]:
		ears[name] = func(...args: Array) -> void:
			var key: String = name + ":" + (args[1].n if name == "gear" else str(args[0]))
			heard[key] = heard.get(key, 0) + 1
		Hooks.on(name, ears[name])
	# (Every drawing of a screen sets the town right, as tidy() does in tests/rules/world.js.)
	ears.redraw = Town.tidy
	Hooks.on("redraw", ears.redraw)
	var out := {steps = [], said = [], answers = [], shown = [], heard = heard}
	Dice.with_dice(int(tale.seed) + 5000000, func() -> void:
		begin(tale)
		var r := F.R
		var msg := ""
		var met := []
		var marks: Array[Dictionary] = []
		var next := 0
		var asked: Array = tale.asked
		for i in int(tale.n):
			while next < asked.size() and int(asked[next][0]) == i:
				out.answers.append(do_it(asked[next][1]))
				next += 1
				if tale.how.get("clock") and Trip.trip() and Trip.trip() != r:
					r.clear()
					r = Trip.trip()
			if tale.how.get("clock"):
				_on_the_clock(i, 0.0001 if int(tale.seed) % 2 else 0.0)
			elif F.R != r or r.over:
				break
			else:
				if tale.how.get("stick"):
					Stick.picture()
				RaidFight.raid_step(tale.how.dt)
			if r.mist and r.mist.get("met", 0) > met.size():
				met.append(r.mist.last)
			var keep := func() -> void:
				for f: Dictionary in r.fx:
					if marks.any(func(m: Dictionary) -> bool: return is_same(m, f)):
						continue
					var words := [f.k, f.get("as"), f.get("col"), f.get("el"), "foe" if f.get("foe") else ""]
					var key := "mark:" + ",".join(words.map(func(v: Variant) -> String: return str(v) if v else ""))
					heard[key] = heard.get(key, 0) + 1
				marks.assign(r.fx)
				out.steps.append(picture())
				if i % (20 if tale.how.get("clock") else 250) == 0:
					out.said.append([i, glance()])
				if absf(i - tale.look) < 3:
					out.shown.append([i, everybody()])
			F.with_battle(r, keep)
			if r.msg != msg:
				msg = r.msg
				out.said.append([i, msg])
		out.steps.append([Dice.rand(), 0.0, 0.0])
		var dead := []
		for u in r.units:
			if u.dead:
				dead.append([u.name, u.foe, u.diedAt])
		out.end = {
			over = r.over, won = r.won, t = r.t, result = r.result, killed = r.killed, healed = r.healed,
			regained = r.regained, missed = r.missed, broken = r.broken, breached = r.breached, casts = r.casts, used = r.used, saves = r.saves,
			met = met, mist = trail(r.mist) if r.mist else null,
			seen = r.fog.seen.count(1) if r.fog else 0, dead = dead, town = town(),
		}
	)
	# The game was closed in a battle where two of the living had fallen, and opens again.
	if not Trip.trip():
		State.S.slain = []
		for c: Dictionary in State.all_c().slice(0, 2):
			State.S.slain.append({
				n = c.name, L = 1.0, by = "defence" if State.S.slain else "fight", at = 1.0, with = [],
			})
			# (In a Normal town every other save knows only that they were hurt: rules/battle/burial.gd.)
			if State.S.get("mode") == "normal" and int(tale.seed) % 2:
				State.S.slain[-1].soft = 1.0
		out.end.left = Dice.with_dice(int(tale.seed) + 7000000, Burial.bury_left)
		out.end.after = town()
	Raid.raid_forget()
	for name: String in ears:
		Hooks.off(name, ears[name])
	return out


## Plays every battle of one part's file and writes down what came of them.
static func file(name: String) -> void:
	var tales: Array = JSON.parse_string(FileAccess.get_file_as_string("res://%s.json" % name))
	var got := []
	for tale: Dictionary in tales:
		got.append(played(tale))
	var to := FileAccess.open("res://" + name.replace("fights-", "fights-gd-") + ".json", FileAccess.WRITE)
	to.store_string(JSON.stringify(got, "", true, true))
	to.close()
