## Camps, sleep and weariness on a trip into the Mist (js/camping.js). One kit is one night: woken by an ambush, the party
## goes back to bed at the same camp until morning. While it sleeps its time runs faster (trip.gd), it gathers nothing and
## it is ambushed more often.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const Mist := preload("res://rules/battle/mist.gd")
const Pack := preload("res://rules/battle/pack.gd")


static func exhausted(m: Dictionary) -> bool:
	return m.get("fatigue", 0.0) >= 75


static func hunters_at(r: F.Battle, at: float) -> int:
	return 2 if Mist.night_at(r, at) and not r.mist.lantern else 1


static func disturbed(r: F.Battle) -> bool:
	return (
		r.gobs.any(func(g: F.Body) -> bool: return g.aggro and not g.dead)
		or r.units.any(func(u: F.Body) -> bool:
			return not u.dead and (
				u.cast or u.dash or u.order or u.ails.any(func(a: Dictionary) -> bool: return a.amt > 0)
			)
	))


## Tonight's camp, if the party is standing in it.
static func bed(r: F.Battle) -> Variant:
	var c: Variant = r.mist.get("camp")
	return c if c and r.t < c.wake and Num.hyp(r.lead.x - c.x, r.lead.y - c.y) < 90 else null


static func toggle_camp(r: F.Battle) -> String:
	var m: Dictionary = r.mist
	if m.get("sleepUntil"):
		m.sleepUntil = 0.0
		m.camp = null
		return Text.t("raid.mist.campBroken")
	var here: Variant = bed(r)
	if not here and not m.kits > 0:
		return Text.t("raid.mist.noKits")
	if disturbed(r):
		return Text.t("raid.mist.unsafe")
	if not here and m.duration - r.t < m.nap:
		return Text.t("raid.mist.tooLate")
	if not here:
		m.kits -= 1
		m.camp = {x = r.lead.x, y = r.lead.y, wake = r.t + m.nap}
	m.sleepUntil = m.camp.wake
	r.dest = null
	return Text.t("raid.mist.sleeping")


static func tick_camp(r: F.Battle, dt: float) -> void:
	var m: Dictionary = r.mist
	var TRIP := Tables.TRIP
	m.night = Mist.night_at(r)
	if m.get("sleepUntil"):
		if disturbed(r) or r.dest:
			m.sleepUntil = 0.0
			Mist.note_woken(r)
			return
		m.fatigue = maxf(0, m.fatigue - (TRIP.rested * dt) / m.hour)
		if r.t >= m.sleepUntil:
			m.sleepUntil = 0.0
			m.camp = null
			Mist.note(r, Text.t("raid.mist.rested"))
		return
	var tired := exhausted(m)
	var weather: String = m.get("weather", "")
	m.fatigue = minf(
		100,
		m.fatigue
		+ ((TRIP.fatigue * dt) / m.hour) * (1.25 if Pack.load_info(r).heavy else 1.0)
		* (1.4 if m.region == "frost" else 1.15)
		* (1.5 if weather == "Blizzard" else 1.25 if weather == "Rain" else 1.0)
	)
	if not tired and exhausted(m):
		Mist.note(r, Text.t("raid.mist.exhausted"))
