## A trip into the Mist, from the step through the portal to the report at home (js/trip.js). There is one trip at a time
## and one state behind it: the battle raid.gd makes (its `mist` holds what is the trip's own).
##
## The trip runs on the world clock (core/clock.gd), whoever is looking. In the field, each picture runs the steps owed
## since the last one (trip_run(true)); with the player in town, a timer does (trip_tick), using the very same battle rules
## with nothing drawn or heard. So it makes no difference to the party whether anyone watches, and closing the game stops
## the trip like everything else.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Rel := preload("res://rules/core/relationships.gd")
const AfterBattle := preload("res://rules/battle/afterbattle.gd")
const Burial := preload("res://rules/battle/burial.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Mode := preload("res://rules/battle/mode.gd")
const Camping := preload("res://rules/battle/camping.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const FindLast := preload("res://rules/battle/findlast.gd")
const Finds := preload("res://rules/battle/finds.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Mist := preload("res://rules/battle/mist.gd")
const MistFoes := preload("res://rules/battle/mistfoes.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")
const Wear := preload("res://rules/battle/wear.gd")
const DAY := 864e5  # a game day, in world time
const SPEED := 24.0  # the world clock's (CLOCK.speed)

static var _run: F.Battle = null
## The save the trip belongs to: a new game leaves its trip behind.
static var _owner := {}
static var _unseen := false  # true while its steps run with the player elsewhere
static var _wired := false
static var _late := {}  # a run of steps that is not done yet: {left, smooth, dt, more} (trip_run)


## The trip under way, or null.
static func trip() -> F.Battle:
	return _run if _run and not _run.over and is_same(_owner, State.S) else null


## Whether the trip is what is on screen.
static func watching() -> bool:
	return _run != null and F.R == _run and not _unseen


## (Once: the trip is in every save, is saved as it goes, and pausing the field stops the world, so the town cannot get
## ahead of the party.)
static func _wire() -> void:
	if _wired:
		return
	_wired = true
	Clock.clock_held(func() -> bool: return catching_up() or (watching() and not _run.over and not _run.speed))
	Hooks.on("save:prepare", func() -> void: TripSave.prepare(trip()))
	Hooks.on("mist:step", func() -> void: TripSave.step(trip()))


# ---------- who can go ----------
## Game days, or hours, until champion c has rested from their last trip; '' when they have.
static func rest_left(c: Dictionary) -> String:
	var ms: float = c.get("restUntil", 0.0) - Clock.world_now()
	return Mist.span(ms / 36e5) if ms > 0 else ""


## Whether this champion is out on the trip.
static func in_mist(name: String) -> bool:
	return State.S.get("trip") != null and State.S.trip.team.has(name)


## Why this party cannot step into the Mist now, or ''.
static func trip_why(team: Array) -> String:
	if State.S.get("trip"):
		return Text.t("trip.why.one")
	var tired := []
	for c: Dictionary in team:
		var left := rest_left(c)
		if left:
			tired.append("%s (%s)" % [c.name, left])
	return Text.t("trip.why.rest", {names = Text.joined(tired)}) if tired else ""


# ---------- setting out, looking in, going back to the town ----------
static func _own(r: F.Battle) -> void:
	_wire()
	_late = {}
	_run = r
	_owner = State.S
	r.mist.at = Clock.world_now()


## The party is through the portal.
static func trip_start(r: F.Battle) -> void:
	_own(r)
	r.mist.owed = 0.0
	TripSave.began()
	State.S.trip = {team = r.units.map(func(u: F.Body) -> String: return u.name)}
	State.S.erase("tripReport")


## The trip in the save, if there is one, carries on where it stood; nothing is paid for twice (as the game opens).
static func recover_mist() -> void:
	var S := State.S
	if not S.get("mistRun"):
		S.erase("trip")
		return
	var r := TripSave.unpack(S.mistRun) as F.Battle
	r.ground(r.map)
	load("res://rules/town/oldmana.gd").mana_gone(r)
	for u in r.units:
		# The dead keep the copy in the trip: they are gone from the town.
		var c: Variant = F.first(State.all_c(), func(x: Dictionary) -> bool: return x.name == u.name)
		if c:
			u.c = c
		elif not u.dead:
			Burial.lie_down(u)  # (buried since that save: the party goes on without them)
	_own(r)
	TripSave.began(r.t)
	r.speed = 1.0
	TripMind.by_itself(r, true)
	S.trip = {team = Finds.living(r).map(func(u: F.Body) -> String: return u.name)}


## Shows the party in the field; false when a battle is on or nobody is out.
static func trip_look() -> bool:
	if not trip() or State.RUN.busy or F.R or _late:
		return false
	Raid.show_battle(_run)
	return true


## Back to the town, while the party carries on by itself.
static func trip_leave() -> void:
	if not watching() or _run.over or _late:
		return
	_run.speed = 1.0
	_run.sel = null
	_run.packing = false
	TripMind.by_itself(_run, true)
	State.RUN.busy = false
	State.save()
	Raid.raid_close()


# ---------- the clock ----------
## Runs the steps the party is owed since the last time. smooth: in the field, where a step is as short as the picture;
## elsewhere they are all TRIP.step long, and what is left waits.
##
## ms: about how long this may take. After a jump in time there are hundreds of steps to do, which would freeze a phone.
## With ms given it stops in between, and the next call goes on with the very next step: the same steps and dice in the
## same order as in one go. Until then catching_up() is true, the world's clock stands still, and nothing else may be done
## to the game: no orders, nothing in town. (0: all in one go.)
static func trip_run(smooth := false, ms := 0.0) -> void:
	var r := _run
	var m: Dictionary = r.mist
	var TRIP := Tables.TRIP
	var from := Time.get_ticks_usec()
	var late := _late
	if not late:
		# Paused in the field, or until a death is written down: what is owed waits too.
		if (watching() and not r.speed) or State.RUN.hold:
			return
		var now := Clock.world_now()
		m.owed = m.get("owed", 0.0) + maxf(0, now - m.at) / 1000 / SPEED
		m.at = now
		late = {left = int(TRIP.burst), smooth = smooth, dt = 0.0, more = 0}
	var did := false
	while true:
		# Asleep, or on a long way round (findmore.gd), several steps go by in the time of one, until the moment something
		# wakes them or comes after them.
		if late.more and ((not m.get("sleepUntil") and not FindLast.going_round(r)) or r.over):
			late.more = 0
		if not late.more and (
			not late.left or r.over or State.RUN.hold or not m.owed > 1e-6
			or (not late.smooth and m.owed < TRIP.step - 1e-6)
		):
			break
		# (Asked only while there is a step to do: a slow phone that has done them all is not behind the clock.)
		if ms and did and Time.get_ticks_usec() - from >= ms * 1000:
			_late = late
			return
		did = true
		if late.more:
			RaidFight.raid_step(late.dt)
			late.more -= 1
		else:
			late.left -= 1
			late.dt = minf(TRIP.step, m.owed)
			m.owed -= late.dt
			RaidFight.raid_step(late.dt)
			late.more = int(TRIP.sleepSpeed) - 1
	if _late:
		Clock.world_now()  # (what went by meanwhile does not count: the world stood still)
		_late = {}


## Whether the party is still catching up with the clock (trip_run).
static func catching_up() -> bool:
	return not _late.is_empty() and trip() != null


## The trip's timer, for while the player is not in the field.
static func trip_tick(ms := 0.0) -> void:
	if not trip() or watching():
		return
	_unseen = true
	F.with_battle(_run, func() -> void: Hooks.hush(func() -> void: trip_run(false, ms)))
	_unseen = false
	if _run.over and not _late:
		Hooks.emit("trip:home")


# ---------- ambushes ----------
## Rolls for an ambush each hour, and sends the hunters when it comes.
static func trip_ambush(r: F.Battle, alive: Array) -> void:
	var m: Dictionary = r.mist
	var A: Dictionary = Tables.TRIP.ambush
	if r.t >= m.rollAt:
		m.rollAt += m.hour
		var chance: float = (
			(A.night if Mist.night_at(r) else A.day) * (A.asleep if m.get("sleepUntil") else 1.0) * FindLast.hunt_mul(r)
		)
		# Some time within the hour, with room for the watchtower's warning.
		if Dice.rand() < chance:
			m.hunt = r.t + 5 + Dice.rand() * (m.hour - 10)
	if r.t < m.hunt:
		return
	var count := Camping.hunters_at(r, m.hunt)
	m.hunt = 1e9
	var hunters := MistFoes.dispatch_hunt(r, alive, count).size()
	if hunters:
		RaidFight.raid_toast(Text.t("raid.mist.hunt2" if hunters == 2 else "raid.mist.hunt1"))


## From the watchtower the party hears of a hunt a few seconds before it comes.
static func tower_warns(r: F.Battle) -> void:
	var m: Dictionary = r.mist
	if (
		State.S.get("watchtower") and m.hunt < m.duration and r.t >= m.hunt - 4 and r.t < m.hunt
		and m.warned != m.hunt
		and r.gobs.any(func(g: F.Body) -> bool: return not g.dead and not g.aggro and not g.boss)
	):
		m.warned = m.hunt
		RaidFight.raid_toast(Text.t(
			"raid.mist.tower2" if Camping.hunters_at(r, m.hunt) == 2 else "raid.mist.tower1",
			{left = ceilf(m.hunt - r.t)}
		))


## Makes camp, breaks it up, or goes back to bed: the player's button.
static func raid_camp() -> void:
	var R := F.R
	if not R or not R.mist or R.over or not R.speed:
		return
	if R.mist.get("sleepUntil"):
		TripMind.by_itself(R, false)
	RaidFight.raid_toast(Camping.toggle_camp(R))
	Hooks.emit("mist:step")


# ---------- death, and coming home ----------
## The dead are gone from the town at once, whatever becomes of the trip: their name joins the fallen and their friends
## grieve. What they wore may still be found when the trip ends.
static func bury_fallen(r: F.Battle) -> void:
	var dead := r.units.filter(func(u: F.Body) -> bool: return u.dead and not u.buried)
	if not dead:
		return
	var how := {}
	for u: F.Body in dead:
		how[u.name] = Burial.fell_how(r, u)
	var gone := Burial.bury(
		dead.map(func(u: F.Body) -> Dictionary: return u.c), func(c: Dictionary) -> Dictionary: return how[c.name]
	)
	for u: F.Body in dead:
		u.buried = true
		# (Nobody mourns someone who lives, hurt: a Normal town.)
		if gone.any(func(d: Dictionary) -> bool: return d.name == u.name):
			r.mist.grief = (r.mist.get("grief", []) + Rel.grief_for(u.name, 1)).slice(0, 3)
		else:
			Wear.wear_home(r, u)
		# (Someone who starved has already been told of.)
		if not u.hunger <= 0:
			Mist.note(r, Text.t("raid.fell", {name = u.name}))
	State.save()


static func _names(r: F.Battle, dead: bool) -> Array:
	var out := []
	for u in r.units:
		if u.dead == dead:
			out.append(u.name)
	return out


## The trip is over (raid_finish): the time is up, or nobody is left.
static func trip_finish(win: bool) -> void:
	var r := _run
	var m: Dictionary = r.mist
	var S := State.S
	var seen := watching()
	r.over = true
	r.won = win
	bury_fallen(r)
	Wear.wear_party(r)
	var contract := Contracts.settle_contract(S, r, win)
	var home := _names(r, false)
	# Who is paid: whoever walked home, and in a Normal town those a monster struck down as well (the owner, 1 January
	# 2027); hunger sends home empty-handed (the owner, 31 December 2026).
	var paid := r.units.filter(func(u: F.Body) -> bool:
		return not u.dead or (Mode.NORMAL.purse and not u.hunger <= 0 and Hurt.woke([u]).size() > 0))
	var share := 0.0
	if win:
		m.gear += Finds.open_boxes(r)
		Pack.repack(r)
		share = Link.trip_pay.call(m.crystals, paid.map(func(u: F.Body) -> Dictionary:
			var own: Variant = F.first(State.all_c(), func(c: Dictionary) -> bool: return c.name == u.name)
			return own if own else u.c))
		for k: String in ["wood", "stone", "herbs", "ore"]:
			S.res[k] += m[k]
		for it: Dictionary in m.gear:
			Inventory.stash_add(it)
	# (In a Normal town whoever fell out there lives: hurt.gd.)
	var hurt := Hurt.woke(r.units.filter(func(u: F.Body) -> bool: return u.dead)).map(
		func(u: F.Body) -> String: return u.name)
	var after := AfterBattle.run_result(
		win,
		r.units.map(func(u: F.Body) -> Dictionary: return {name = u.name, c = u.c, hp = 0.0 if u.dead else u.hp}), 1,
		true
	)
	for c: Dictionary in State.all_c():
		if home.has(c.name) or hurt.has(c.name):
			c.restUntil = Clock.world_now() + Tables.TRIP.rest * DAY
	# Each new level of the inn asks for trips brought home.
	if win:
		S.tripsHome = S.get("tripsHome", 0.0) + 1
	# The first party home after all 7 days opens the Inn Quarter (saved with the rest, below).
	var page: String = Link.quarter_trip.call(win and home.size() > 0, Mist.hours_out(r))
	S.erase("trip")
	S.erase("mistRun")
	S.last = "win" if win else "loss"
	S.tripReport = {
		win = win, days = minf(Tables.TRIP.days, ceilf(Mist.hours_out(r) / 24)), home = home,
		fallen = [] if Mode.is_normal() else _names(r, true),
		crystals = m.crystals if win else 0.0, share = share, wood = m.wood if win else 0.0,
		stone = m.stone if win else 0.0, herbs = m.herbs if win else 0.0, ore = m.ore if win else 0.0,
		gear = m.gear.map(Inventory.grade_name) if win else [], kills = float(r.killed), rest = Tables.TRIP.rest,
		notes = ([page, contract, after] + m.get("grief", [])).filter(func(s: String) -> bool: return s != ""),
	}
	if hurt:
		S.tripReport.hurt = hurt
	if paid.size() > home.size():
		S.tripReport.shares = float(paid.size())
	if seen:
		State.RUN.busy = false
	Link.back_to_work.call(home)
	State.save()
	Hooks.emit("sound", "win" if win else "lose")
	Hooks.emit("raid:hud", true)
