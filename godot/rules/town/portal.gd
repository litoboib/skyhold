extends RefCounted
## The portal calls champions by itself (js/portal.js). Half of all the town receives fills it. Once
## it holds the price and the inn has a free bed, a champion comes through and waits in the reserve;
## nobody buys one. With fewer than SUMMON.few champions free it also draws crystals out of the
## mist, so a town never falls.

const St = preload("state.gd")
const D = preload("data.gd")
const J = preload("js.gd")
const Clock = preload("clock.gd")
const Hold = preload("hold.gd")
const Lodge = preload("lodge.gd")
const Money = preload("money.gd")
const Town = preload("town.gd")
const Units = preload("units.gd")
const Words = preload("res://rules/core/text.gd")


## What the next champion costs: more for every champion who lives in town.
static func portal_price() -> float:
	return maxf(D.SUMMON.least, D.SUMMON.each * St.all_c().size())


## Nobody is left, and the portal is yet to bring someone.
static func town_empty() -> bool:
	return St.S.get("started", false) and St.all_c().is_empty()


## What the portal waits for: how many crystals are missing, and why there is no bed ("" if one is
## free, "full" or "wrecked"). A town with nobody in it always has a bed to offer; and with everyone
## in jail someone comes at once, or nobody could do anything about it.
static func portal_waits() -> Dictionary:
	var free := Units.free_champions().size()
	if free == 0 and St.all_c().size():
		return {"crystals": 0.0, "bed": ""}
	var bed := ""
	if free:
		bed = "wrecked" if St.S.lodge.hp <= 0 else "" if Lodge.free_beds() > 0 else "full"
	return {"crystals": maxf(0, J.up(portal_price() - Money.portal().held)), "bed": bed}


# What losing everyone does to the town, once: the pantry spoils and every building needs repair.
# The dungeon finds nobody to fight, and leaves the next newcomer its full five days.
static func _abandoned() -> void:
	var p := Money.portal()
	St.S.breakQ = 0.0
	St.S.erase("brokeIn")
	St.S.clearedAt = Clock.world_now()
	if p.get("empty", false):
		return
	p.empty = true
	St.S.res.food = 0.0
	St.S.ing = {}
	for b in St.S.plots:
		if b != null:
			b.hp = minf(b.hp, J.up(Town.max_hp(b) * D.SUMMON.ruin))
	if St.S.has("lodge"):
		St.S.lodge.hp = minf(St.S.lodge.hp, J.up(Town.lodge_max(St.S.lodge) * D.SUMMON.ruin))
	Hold.report_town(Words.t("lost.empty.news"))


## The portal's part of every hour of the town (prod_hour in town.gd).
static func portal_hour() -> void:
	if not St.S.get("started", false):
		return
	var p := Money.portal()
	if St.all_c().is_empty():
		_abandoned()
	if Units.free_champions().size() < D.SUMMON.few and p.held < portal_price():
		p.held += D.SUMMON.draw / 24.0
	var wait := portal_waits()
	if wait.crystals or wait.bed:
		return
	p.held = maxf(0, p.held - portal_price())
	p.erase("empty")
	p.came = Units.newcomer().name


## With nobody left to play, each second lasts SUMMON.skip hours.
static func skip_days() -> bool:
	if not town_empty():
		return false
	Clock.set_world(Clock.world_now() + D.SUMMON.skip * Clock.HOUR)
	return true
