## How a battle ends (js/raidresults.js): what a win pays, the loot, what was used up, and what a level won or lost means
## for the town and the champions. A town's defense ends in raiddefense.gd.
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
const AfterBattle := preload("res://rules/battle/afterbattle.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Delve := preload("res://rules/battle/delve.gd")
const Link := preload("res://rules/battle/townlink.gd")
const OpeningStreet := preload("res://rules/battle/openingstreet.gd")
const RaidDefense := preload("res://rules/battle/raiddefense.gd")

const Trip := preload("res://rules/battle/trip.gd")


static func raid_finish(win: bool) -> void:
	var R := F.R
	if not R or R.over:
		return
	if R.mist:
		Trip.trip_finish(win)
	elif R.mode == "street":
		OpeningStreet.street_finish(win)
	elif R.mode == "defense":
		R.over = true
		RaidDefense.defense_finish()
	else:
		R.over = true
		_dungeon_finish(win)


## These sentences as one text, without the empty ones.
static func told(parts: Array) -> String:
	return Text.joined(parts.filter(func(s: String) -> bool: return s != ""), " ")


static func raid_used_line() -> String:
	var items := []
	for k: String in F.R.used:
		items.append(
			"%s %s ×%s" % [Tables.CONSUMABLE[k].e, Tables.CONSUMABLE[k].n, Num.shown(F.R.used[k])]
		)
	return Text.t("raid.used", {items = Text.joined(items)}) if items else ""


## A consumable found on the way, into the stash (potions: the town's store).
static func _loot() -> String:
	var it: Variant = Inventory.new_consumable()
	if it == null:
		return ""
	Inventory.stash_add(it)
	return Text.t("raid.found", {items = Tables.CONSUMABLE[it.k].e + " " + Tables.CONSUMABLE[it.k].n})


## How many battles below the town were won today.
static func _wins_today() -> float:
	var wins: Variant = State.S.get("dayWins")
	return wins.n if wins and wins.day == Link.day_id.call() else 0.0


## What winning dungeon level L pays now: half as much with each win of the day, so that winning the same easy level again
## and again does not pay (DUNGEON.crystals).
static func win_pays(L: float) -> float:
	var C: Dictionary = Tables.DUNGEON.crystals
	return floorf((C.first + C.deeper * (L - 1)) * Num.power(C.again, _wins_today()))


static func _dungeon_finish(win: bool) -> void:
	var R := F.R
	var S := State.S
	var RAID := Tables.RAID
	var L := R.LS
	var town := R.mode == "raid"
	var f: float = (1.0 if win else 0.25) * (1.5 if int(L) % 5 == 0 else 1.0) * (RAID.lootWin if town else 1.0)
	var w: float = 1 + Tables.WORKS.workshop * S.b.workshop
	var wood := Num.jsround((10 + 3 * L) * f * w)
	var stone := Num.jsround((4 + 2 * L) * f * w)
	S.res.wood += wood
	S.res.stone += stone
	# Crystals are for a win only, those from chests too: a party that is beaten must not be paid.
	var crystals := win_pays(L) if win else 0.0
	Link.town_gain.call(crystals + (R.haul if win else 0.0))
	if win:
		S.dayWins = {day = Link.day_id.call(), n = _wins_today() + 1}
	State.have(S, "seen", {})[str(int(L))] = 1.0
	var team := R.units.map(func(u: F.Body) -> Dictionary: return {name = u.name, c = u.c, hp = 0.0 if u.dead else u.hp})
	var fc := ""
	var up := ""
	var loot := []
	if win:
		# What the fallen left, first.
		loot = R.gear.duplicate()
		for it: Dictionary in loot:
			Inventory.stash_add(it)
		S.gear += 1
		S.pop += 2
		# (The goblin town's gear falls from its goblins; a hall's is found at its end.)
		if not town:
			loot += Inventory.drop(L)
		if town:
			S.liberated = S.get("liberated", 0.0) + 1
		fc = Combat.claim_relic(L)
		up = Combat.climb_floor(team, L)
		if L == S.unlocked:
			S.clearedAt = Clock.world_now()
			if L < 100:
				S.unlocked += 1
	var hurt := R.units.filter(func(u: F.Body) -> bool: return not u.dead and u.hp > 0 and u.hp / u.max < 0.2)
	for u: F.Body in hurt:
		u.c.recoveringUntil = Clock.world_now() + Clock.play_ms(10 * 60000.0)
	var rm := AfterBattle.run_result(win, team, L)
	if hurt:
		rm += " " + Text.t("raid.recovering", {
			names = Text.joined(hurt.map(func(u: F.Body) -> String: return u.name))
		})
	State.RUN.busy = false
	# Back at work before the town lives the hours of the battle, so no pay is missed.
	if S.get("road"):
		S.road.erase("run")
	Link.back_to_work.call()
	S.last = "win" if win else "loss"
	Link.opening_home.call(win and town)
	# (In the save before it is promised: closing the game at the result must not lose it.)
	var found := _loot() if win and Dice.rand() < Tables.BAG.drop else ""
	State.save()
	Hooks.emit("sound", "win" if win else "lose")
	var pays := win_pays(L)
	R.result = told([
		Text.t(("raid.chiefSlain" if R.killed < R.gobs.size() else "raid.freed") if win and town else "raid.cleared" if win else "raid.beaten", {
			level = L, n = R.gobs.size(), killed = R.killed, mon = R.mon.to_lower(),
			loot = "🪵%s 🪨%s%s" % [
				Num.shown(wood), Num.shown(stone), " ◆" + Num.shown(crystals) if crystals else ""
			],
		}),
		Text.t("raid.gear", {
			items = Text.joined(loot.map(
				func(it: Dictionary) -> String: return Inventory.item_icon(it) + " " + Inventory.grade_name(it)
			))
		}) if loot else "",
		up, fc, raid_used_line(), Delve.delve_loot_line(win),
		Text.t("raid.next" if pays else "raid.nextNone", {n = pays}) if win else "",
		found,
		Text.t("raid.heroic", {moments = Text.joined(R.saves.slice(0, 3), " ")}) if R.saves else "", rm,
	])
	Hooks.emit("raid:hud", true)
