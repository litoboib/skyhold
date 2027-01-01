## A dungeon break (js/raiddefense.js): the town's own ground with its gate and walls, the waves that come at it, who
## defends, what a monster that gets through does, and how the defense ends.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Text := preload("res://rules/core/text.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Burial := preload("res://rules/battle/burial.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Defenses := preload("res://rules/battle/defenses.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidResults := preload("res://rules/battle/raidresults.gd")


## The field between the broken dungeon portal (top) and the town wall (bottom). Invaders come out of the portal in waves
## (each wave is a "camp") and march on the gate.
static func _defense_map(count: float) -> Dictionary:
	var dice := Dice.Seeded.new(4242)
	const W := 900.0
	const H := 1500.0
	var portal := {x = W / 2, y = 170.0}
	var gate := {x = W / 2, y = H - 250}
	var camps := []
	var n := maxi(1, ceili(count / Tables.BREAK.wave))
	var left := count
	for i in n:
		var k := Num.jsround(left / (n - i))
		left -= k
		camps.append({
			name = Text.t("raid.wave", {n = i + 1}), x = portal.x + (dice.roll() - 0.5) * 120, y = portal.y + 40,
			n = k, i = i, at = i * Tables.BREAK.waveGap, freed = false, cheer = 0.0,
		})
	var houses := []
	for i in 9:
		houses.append({
			x = 70 + i * 95 + (dice.roll() - 0.5) * 20, y = H - 150 + (i % 2) * 70 + (dice.roll() - 0.5) * 20,
			w = 60 + dice.roll() * 20, h = 46 + dice.roll() * 14, c = dice.roll(),
		})
	var patches := []
	for i in 70:
		patches.append({x = dice.roll() * W, y = dice.roll() * H, r = 30 + dice.roll() * 70, d = dice.roll()})
	var rubble := []
	for i in 40:
		rubble.append({x = dice.roll() * W, y = 300 + dice.roll() * (H - 650), s = 3 + dice.roll() * 6})
	var road := [
		{x = W / 2, y = H + 40}, gate, {x = W / 2 - 70, y = H * 0.55}, {x = W / 2 + 50, y = H * 0.3}, portal
	]
	return {
		w = W, h = H, theme = "defense", camps = camps, road = road, portal = portal, gate = gate,
		hold = {x = W / 2, y = gate.y - 170}, town = houses, houses = [], fires = [], rubble = rubble,
		patches = patches, pillars = [],
	}


## Starts the fight against a dungeon break. The battle opens paused, with a briefing.
static func start_defense() -> void:
	var S := State.S
	if State.RUN.busy or F.R or not S.get("breakQ") or S.breakQ <= 0:
		return
	var L: float = S.unlocked if S.get("unlocked") else 1.0
	var M := Combat.mon(L)
	var map := _defense_map(maxf(1, ceilf(M.count * Tables.BREAK.share)))
	var team := Defenses.defenders()
	if not team:
		# Nobody home: every invader gets through, as many as defenders would have met.
		var n := 0.0
		for k: Dictionary in map.camps:
			n += Raid.fewer(k.n)
		S.breakQ -= 1
		S.erase("brokeIn")
		S.report = Text.t(
			"raid.unguarded", {n = n, mon = M.name.to_lower(), dmg = Defenses.break_damage(1)}
		)
		State.save()
		Hooks.emit("redraw")
		return
	Raid.start_battle({
		mode = "defense", L = L, map = map, team = team, start = map.hold, mon = Raid.level_mon(L),
		boss = {hp = 1.0, atk = 1.0},
	})
	var R := F.R
	# Guards fight harder than the other defenders.
	for u in R.units:
		var g: Variant = Defenses.guard_of(u.name)
		if g:
			var m := 1 + Defenses.g_bonus(u.c, g)
			u.max = Num.jsround(u.max * m)
			u.hp = u.max
			u.atk *= m
			u.posted = true
	# Guards keep their post, for this is their work; a cook's or worker's waits for them.
	var others := []
	for c: Dictionary in team:
		if not Defenses.is_guard(c.name):
			others.append(c.name)
	Link.leave_jobs.call(others)
	# Whoever broke in before the game was closed is in: they are not fought again.
	var inside := mini(R.gobs.size(), int(S.get("brokeIn", 0.0)))
	for i in inside:
		R.gobs[i].dead = true
		R.gobs[i].breach = true
	for k: Dictionary in R.map.camps:
		k.freed = not R.gobs.any(func(g: F.Body) -> bool: return not g.dead and g.camp == k.i)
	R.breached = inside
	R.speed = 0.0
	if inside == R.gobs.size():
		RaidResults.raid_finish(true)  # (nobody left to stop)
		return
	R.brief = Text.t("raid.brief", {n = R.gobs.size() - inside, mon = M.name.to_lower()})
	Hooks.emit("raid:hud", true)


## Opens the next waiting break battle, if any (called when nothing else is going on).
static func maybe_defend() -> void:
	if State.S.get("breakQ", 0.0) > 0 and not State.RUN.busy and not F.R and State.S.get("started"):
		start_defense()


## A monster that reached the gate. It is written down at once (S.brokeIn), so that closing the game does not put it back
## outside; what they do to the town follows when the battle ends.
static func raid_breach(g: F.Body) -> void:
	var R := F.R
	g.dead = true
	g.breach = true
	R.breached += 1
	if not R.over:
		State.S.brokeIn = float(R.breached)
		State.save()
	if not R.gobs.any(func(o: F.Body) -> bool: return not o.dead and o.camp == g.camp):
		R.map.camps[g.camp].freed = true
	R.fx.append({k = "puff", x = g.x, y = g.y, t = 0.6})
	RaidFight.raid_toast(Text.t("raid.breachedMany" if R.breached > 1 else "raid.breachedOne", {n = R.breached}))


static func defense_finish() -> void:
	var R := F.R
	var S := State.S
	for g in R.gobs:
		if not g.dead:
			raid_breach(g)
	var N := R.gobs.size()
	var B := R.breached
	var dmg := Defenses.break_damage(B / float(N))
	# Champions who fall defending the town are gone, but their gear is safe at home.
	var fell := []
	for u in R.units:
		if u.dead:
			fell.append(u.c)
	var dead := Burial.bury(fell, Burial.fell_how(R))
	for c: Dictionary in dead:
		Burial.gear_home(c)
	var grief := []
	for c: Dictionary in dead:
		grief += Rel.grief_for(c.name, 1)
	# Guards who held their post gain courage.
	for u in R.units:
		if not u.dead and Defenses.is_guard(u.name):
			var rs: Variant = u.c.get("rs")
			u.c.rs = minf(100, (50.0 if rs == null else rs) + 5)
	Link.lodge_fix.call()
	Link.def_fix.call()
	S.breakQ = maxf(0, S.get("breakQ", 0.0) - 1)
	S.erase("brokeIn")
	var mon := R.mon.to_lower()
	var head := Text.t("raid.brokeIn", {b = B, n = N, mon = mon, dmg = dmg}) if B else Text.t(
		"raid.held", {n = N, mon = mon}
	)
	R.result = RaidResults.told([
		head, RaidResults.raid_used_line(),
		Text.t("raid.fallenDefending", {
			names = Text.joined(dead.map(func(c: Dictionary) -> String: return c.name))
		}) if dead else "",
		Hurt.hurt_line(Hurt.woke(R.units.filter(func(u: F.Body) -> bool: return u.dead))),
		Text.joined(grief.slice(0, 3), " "), Text.t("raid.anotherWave") if S.breakQ else "",
	])
	S.report = Text.t("raid.brokeOpen", {head = head})
	State.RUN.busy = false
	Link.back_to_work.call()
	State.save()
	Hooks.emit("sound", "lose" if B else "win")
	Hooks.emit("raid:hud", true)
