# What lies over a battle, told from the battle as it stands, for ui/pages/battle.gd (js/raidscreen.js, raidparty.js,
# raidhudmist.js, raidcontrol.js, potionwheel.js, slidedash.js, restview.js, gatherview.js, switchview.js, moninfo.js,
# minimap.js, findsview.js, openingstreetview.js). f: the battle on the screen (fights.gd), which knows what the
# player has open and is aiming.
extends RefCounted

const C := preload("res://ui/real/tell.gd")
const Packs := preload("res://ui/real/packs.gd")
const Prefs := preload("res://ui/real/prefs.gd")
const Art := preload("res://ui/art.gd")
const Roads := preload("res://ui/real/roads.gd")
const J := preload("res://rules/town/js.gd")

const Tables := preload("res://rules/core/tables.gd")
const Inv := preload("res://rules/core/inventory.gd")
const Opening := preload("res://rules/town/opening.gd")
const F := preload("res://rules/battle/fight.gd")
const Camping := preload("res://rules/battle/camping.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Contracts := preload("res://rules/battle/contracts.gd")
const Dash := preload("res://rules/battle/dash.gd")
const Delve := preload("res://rules/battle/delve.gd")
const FindAsk := preload("res://rules/battle/findask.gd")
const FindLast := preload("res://rules/battle/findlast.gd")
const Finds := preload("res://rules/battle/finds.gd")
const FreeShot := preload("res://rules/battle/freeshot.gd")
const Gather := preload("res://rules/battle/gather.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const PathFight := preload("res://rules/battle/pathfight.gd")
const Chains := preload("res://rules/battle/chains.gd")
const Mist := preload("res://rules/battle/mist.gd")
const MistFoes := preload("res://rules/battle/mistfoes.gd")
const Pack := preload("res://rules/battle/pack.gd")
const Potions := preload("res://rules/battle/potions.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const RaidRest := preload("res://rules/battle/raidrest.gd")
const SelfHeal := preload("res://rules/battle/selfheal.gd")
const SupportSkills := preload("res://rules/battle/supportskills.gd")
const TripGear := preload("res://rules/battle/tripgear.gd")

# Battle states shown under a champion's name (others show nothing).
const STATES := ["hold", "peel", "fight", "retreat", "kite", "back", "cast", "move", "holdpos", "attack", "lead", "shoot", "gather"]
const NEAR := 80.0  # how near the leader a chest or a door must be for its button to show
const OWNWAY := ["vein", "traveler", "stone"]  # finds whose second answer is already to walk on


static func t(key: String, with := {}) -> String:
	return C.t(key, with)


## The champion whose skills lie under the thumb: the one picked, else (exploring) the leader. Null: nobody.
static func played() -> F.Body:
	var R := F.R
	if R == null or R.over:
		return null
	if R.sel and not R.sel.dead:
		return R.sel
	return R.lead if R.ex and not R.auto and R.lead and not R.lead.dead else null


static func state(f: Node) -> Dictionary:
	var R := F.R
	var u := played()
	var out := {
		units = R.units.map(func(x: F.Body) -> Dictionary: return unit(x, u)),
		main = main_place(u, f),
		switch = u != null and R.ex and not R.auto and R.mode != "street" and living() > 1,
		top = top(), night = R.mist != null and Mist.night_at(R),
		news = C.bare(R.msg) if R.msgT > 0 else "",
		map_on = map_on(), bar = bar(), stick = not R.over,
	}
	if u:
		out.wheel = wheel(u, f)
	if R.road and not R.over:
		out.ways = Roads.ways()
	if R.mode == "defense":
		out.speeds = start_speed() if R.brief else R.speed
	if R.mode == "street" and not R.over:
		lesson(out)
	if R.mist and not R.over:
		var job: Variant = Contracts.contract_view(R)
		if job:
			out.job = {title = job.title, hint = C.bare(job.hint), done = Is.yes(job.done)}
	if f.foe:
		out.foe = foe(f.foe)
	if R.brief and not R.over:
		out.brief = brief()
	if f.near:
		out.near = {icon = f.near.icon, verb = t("near.open"), name = f.near.name}
	if f.map_open and map_on():
		out.map = map()
	var asks: Variant = find(f)
	if asks != null:
		if is_same(R.mist.ask, f.aside):
			out.again = true
		else:
			out.find = asks
	return out


## (What today's game takes for true.)
class Is:
	static func yes(v: Variant) -> bool:
		return true if v else false


static func living() -> int:
	return F.R.units.filter(func(u: F.Body) -> bool: return not u.dead).size()


static func start_speed() -> float:
	var v := int(Prefs.SET.get("bspeed", 1))
	return float(v) if v in [1, 2, 4] else 1.0


# ---------- the party ----------

# Who stands in the large place: the one you play. With nobody picked, or while the next leader is being
# chosen, whoever was there stays (in a town's defense, unless they have fallen).
static func main_place(u: F.Body, f: Node) -> int:
	var R := F.R
	if u:
		f.main = R.units.find(u)
	elif f.main >= R.units.size():
		f.main = 0
	elif not R.over and not R.ex and R.units[f.main].dead:
		for i in R.units.size():
			if not R.units[i].dead:
				f.main = i
				break
	return f.main


static func unit(x: F.Body, u: F.Body) -> Dictionary:
	var R := F.R
	var says := ""
	if x.dead:
		says = t("raid.state.fallen")
	elif x.tag:
		says = x.tag
	elif x.state in STATES:
		says = t("raid.state." + ("heal" if x.state in ["back", "shoot"] and x.beh == "healer" else x.state))
	var out := {
		c = C.who(x.c), hp = maxf(0, x.hp), max = x.max, dead = x.dead, sel = x == u,
		lead = x == R.lead and R.ex and not R.auto and not x.dead, lv = int(x.c.get("lv", 1)), says = says,
	}
	if x.cast:
		out.cast = 1 - x.cast.left / x.cast.full
	if R.mist:
		out.fed = x.hunger / 100
	if not x.dead:
		badges(x, out)
	return out


# What helps them (green) and what hurts them (red); each shows the longest first.
static func badges(u: F.Body, out: Dictionary) -> void:
	var R := F.R
	var icons: Dictionary = Tables.of("skills").BUFF_ICON
	var good := []
	for h: Dictionary in u.hots:
		var of: String = Tables.HEAL_SKILLS[h.id].get("buff", "heal-over-time")
		good.append([h.left, "icon:" + (of if of else "heal-over-time")])
	for k: String in R.buff:
		if R.buff[k] > 0 and icons.has(k):
			good.append([R.buff[k], "icon:" + icons[k]])
	var by: Variant = SupportSkills.banner_by(u)
	if by:
		good.append([by.end - R.t, "skill:s:" + by.k])
	if u.wall > 0:
		good.append([u.wall, "icon:" + icons.wall])
	# A Guardian's path: their guards and barrier; and among the ailments, the wounds still to land.
	for p: Variant in [u.fort, u.pact, u.firm, u.refuse]:
		if p:
			good.append([p.left, "skill:p:" + p.id])
	# (A Briarsage's bud, asleep and open.)
	if u.bud:
		good.append([u.bud.left, "skill:p:briarsage_wild_graft"])
	if u.bloom:
		good.append([u.bloom.ticks, "skill:p:briarsage_green_stitch"])
	if u.bar > 0 and u.barT > 0:
		good.append([u.barT, "skill:p:" + str(u.barBy)])
	if u.grit > 0:
		good.append([u.grit, "skill:d:grit"])
	for one: Array in SelfHeal.self_heals(u):
		good.append([one[1], "icon:" + icons[one[2]]])
	if u.bubT > 0:
		good.append([u.bubT, "icon:" + icons.Vigor])
	if u.sh > 0:
		good.append([INF, "icon:" + icons.Vigor])
	var bad := []
	for a: Dictionary in u.ails:
		bad.append([a.left, "icon:" + Tables.AILMENTS[a.id].icon])
	if PathFight.debt_of(u) >= 1:
		bad.append([INF, "skill:p:" + strike_of(u)])
	for one: Array in [["good", good], ["bad", bad]]:
		if one[1]:
			one[1].sort_custom(func(a: Array, b: Array) -> bool: return (a[0] if a[0] < INF else -1.0) > (b[0] if b[0] < INF else -1.0))
			out[one[0]] = one[1].map(func(a: Array) -> Dictionary: return {pic = a[1]})
	if good and good.all(func(a: Array) -> bool: return a[0] < 3):
		out.ending = true


# ---------- the strip along the top ----------

static func top() -> Array:
	var R := F.R
	if R.mist:
		return mist_top()
	if R.road:
		return Roads.top()
	var left := R.gobs.size() - R.killed
	var camps: Array = R.map.get("camps", [])
	var free := func(list: Array) -> String: return "%d/%d" % [list.filter(func(k: Dictionary) -> bool: return Is.yes(k.get("freed"))).size(), list.size()]
	var out := []
	var say := func(line: String, b := false) -> void: out.append({t = C.bare(line), kind = "b"} if b else {t = C.bare(line)})
	var sign: String = Combat.fam_of(R.mon).e
	match R.mode:
		"defense":
			say.call(t("raid.hud.break"), true)
			say.call("%s %d/%d" % [sign, R.gobs.filter(func(g: F.Body) -> bool: return not g.dead).size(), R.gobs.size()])
			say.call("🏚️ %d" % R.breached)
			say.call("🌊 " + free.call(camps))
		"street":
			say.call(t("open.streetName"), true)
			say.call("👺 %d/%d" % [left, R.gobs.size()])
			return out
		"test":
			say.call(R.map.name, true)
			return out
		"raid":
			say.call(t("raid.hud.town", {level = R.LS}), true)
			say.call("👺 %d/%d" % [left, R.gobs.size()])
			say.call("🚩 " + free.call(camps))
		_:
			say.call(t("raid.hud.level", {level = R.LS}) + (" ⚠️" if R.bn else ""), true)
			say.call("%s %d/%d" % [sign, left, R.gobs.size()])
			say.call("🚪 " + free.call(camps.filter(func(k: Dictionary) -> bool: return not k.get("side"))))
	var chests: Array = R.map.get("chests", [])
	if chests and R.mode != "defense":
		say.call("🧰 %d/%d" % [chests.filter(func(c: Dictionary) -> bool: return Is.yes(c.get("open"))).size(), chests.size()])
	if R.mode != "raid":
		var works := []
		for all: Dictionary in [R.buff, R.debuff]:
			for k: String in all:
				if all[k] > 0:
					works.append(k)
		if works:
			say.call("✨ " + ", ".join(works))
	return out


static func mist_top() -> Array:
	var R := F.R
	var m := Mist.mist_status(R)
	var time := t("raid.mist.day") if not m.night else t("raid.mist.litNight" if m.get("lantern") else "raid.mist.night")
	var where := t("raid.mist.reach" if m.region == "frost" else "raid.mist.woods", {rank = m.rank})
	var sky := ""
	if m.get("round"):
		sky = " · " + t("raid.mist.wx.round", {left = Mist.span((m.round.until - R.t) / m.hour)})
	elif FindLast.in_thick(R):
		sky = " · " + t("raid.mist.wx.thick")
	elif m.get("weather") and m.weather != "Clear":
		sky = " · " + t("raid.mist.wx." + m.weather)
	var gift := FindLast.gift_mul(R)
	var worn: bool = Camping.exhausted(m)
	var out := [
		{t = t("raid.mist.left", {day = m.day, left = m.left}), kind = "b"}, {t = "%s · %s%s" % [time, where, sky]},
		{t = "◆ " + J.num(m.crystals), col = "87e8ff"},
		{t = "🪵 %s 🪨 %s ⚔ %d" % [J.num(m.wood), J.num(m.stone), m.gear.size()]},
		{t = "🍞 %s · %s" % [J.num(m.rations), t("raid.mist.foodFor" if m.foodDays > 1 else "raid.mist.foodOne" if m.foodDays else "raid.mist.foodNone", {n = m.foodDays})]},
		{t = t("raid.mist.tired" if worn else "raid.mist.fatigue", {n = floorf(m.get("fatigue", 0.0))}) + (" · ⚔+%d%%" % roundi(gift * 100 - 100) if gift > 1 else "")},
	]
	if not m.foodDays:
		out[4].col = "ff917d"
	if worn:
		out[5].col = "ff917d"
	if m.get("warned") == m.hunt:
		out.append({t = t("raid.mist.hunter", {left = ceilf(m.hunt - R.t)}), col = "ffd18d"})
	return out


# ---------- the buttons along the bottom ----------

static func bar() -> Array:
	var R := F.R
	var m: Variant = R.mist
	var out := []
	if R.over:
		return out
	if m:
		var load := Pack.load_info(R)
		out.append({k = "pack", t = "🎒 %s/%s" % [J.num(load.weight), J.num(load.capacity)], name = t("packui.heavy" if load.heavy else "packui.title")})
		var asleep: bool = Is.yes(m.get("sleepUntil"))
		out.append(
			{
				k = "camp", t = t("raid.mist.wake", {left = Mist.span((m.sleepUntil - R.t) / m.hour)}) if asleep else t("raid.mist.camp", {n = m.kits}),
				off = not R.speed or (not asleep and not m.kits and not Camping.bed(R)), on = asleep, name = t("raid.mist.campTip", {n = Tables.TRIP.sleep}),
			}
		)
		out.append({k = "auto", t = t("trip.auto" if m.auto else "trip.byHand"), on = Is.yes(m.auto), name = t("trip.autoTip")})
	if R.rest or RaidRest.can_rest():
		out.append({k = "rest", t = t("raid.rest.up" if R.rest else "raid.rest", {n = ceilf(RaidRest.rest_secs())}), on = R.rest, mid = m == null})
	if Gather.can_gather():
		out.append({k = "gather", t = t("raid.gather.on" if Gather.close_on() else "raid.gather"), on = Gather.close_on(), right = true})
	# A dungeon and a town's defense are fought to the end: the button to leave by comes with the win.
	if m:
		out.append({k = "leave", t = t("trip.toTown"), right = true, name = t("trip.toTownTip")})
	elif R.mode == "street":
		if Opening.played_before():
			out.append({k = "leave", t = t("open.skipFight"), right = true})
	elif R.won:
		out.append({k = "leave", t = t("raid.leave"), right = true, look = "go"})
	return out


# ---------- the wheel ----------

## The weapon skill a Guardian on a path strikes with ("": on none).
static func strike_of(u: F.Body) -> String:
	var slots := GuardPath.path_slots(u.c) if u.c else []
	return slots[0] if slots else ""


static func skill(u: F.Body, a: Dictionary, caster: bool) -> Dictionary:
	var w: float = a.wait.call()
	var ring: Dictionary = a.ring if a.get("ring") else {}
	var can: bool = str(RaidOrders.raid_cant_cast(u, a)) == ""
	var asks := func(k: String) -> bool: return ring.get(k) is Callable and Is.yes(ring[k].call())
	var out := {
		id = a.id, name = a.n, aim = "arc" if ring.get("arc") else "spot" if ring.get("spot") else "",
		reach = Is.yes(ring.get("r")), wait = minf(1, w / a.cd) if w > 0.05 else 0.0,
		say = t("raid.needsShield") if a.get("lacks") else "%.1fs" % w if w > 0.05 else "",
		off = w > 0.05 or u.cast != null or a.get("lacks", "") != "" or asks.call("idle"),
		now = caster and can and Is.yes(a.get("breaks")), ripe = can and asks.call("ripe"),
	}
	if Art.has("skill:" + a.id):
		out.pic = "skill:" + a.id
	else:
		out.sign = a.e
	return out


static func pot(u: F.Body, k: String) -> Dictionary:
	var P: Dictionary = Tables.POTION[k]
	return {k = k, pic = "kind:" + k, name = P.n, size = t("potion." + P.size), count = int(Inv.bag_count(u.c, k))}


static func wheel(u: F.Body, f: Node) -> Dictionary:
	var R := F.R
	var foes := R.gobs.filter(func(g: F.Body) -> bool: return not g.dead and Delve.delve_shown(g))
	var caster := RaidCasts.casting_near(u, foes, Tables.RAID.bash.seek) != null
	var all := RaidOrders.raid_abilities(u).map(func(a: Dictionary) -> Dictionary: return skill(u, a, caster))
	var arm: Variant = u.c.get("eq", {}).get("main")
	var drink := Potions.potion_ready(u.c, f.pot_of(u))
	# (Four circles at least; a fifth for who has that many skills: a Guardian on a path.)
	var circles := int(Tables.RAID.wheel)
	var more := all.slice(circles)
	for i: int in u.c.inv.size():
		var it: Variant = u.c.inv[i]
		if it and Inv.is_con(it) and not Potions.is_potion(it):
			more.append({slot = i, pic = "kind:" + it.k, name = Inv.item_name(it), count = int(it.q)})
	var wait := Dash.dash_wait(u)
	var big := {name = t("raid.fire" if FreeShot.shoots(u) else "raid.swing")}
	# (The Guardian's attack has a painted picture of its own; on a path they strike with that path's weapon skill.)
	var strike := strike_of(u)
	if strike and Art.has("skill:p:" + strike):
		big.pic = "skill:p:" + strike
	elif u.beh == "tank" and Art.has("skill:hit:tank"):
		big.pic = "skill:hit:tank"
	elif arm:
		big.pic = Packs.pic(arm)
	else:
		big.sign = "⚔️"
	# What a path's own skills spend or clear stands on the attack button: bells, monsters in chains, or wounds to come.
	var debt := PathFight.debt_of(u)
	var held: int = Chains.bound(u).size()
	var dots: int = int(u.bells) if u.bells else held
	var tally := "−%d" % ceili(debt) if debt >= 1 else "●".repeat(dots)
	return {
		big = big, skills = all.slice(0, circles), more = more, tally = tally,
		tallyName = "" if tally == "" else t("raid.debtLeft", {n = ceili(debt)}) if debt >= 1 else t("raid.chained" if held and not u.bells else "raid.bells", {n = dots}), potion = pot(u, drink) if drink else null,
		potions = Tables.POTION.keys().filter(func(k: String) -> bool: return Inv.bag_count(u.c, k) > 0).map(func(k: String) -> Dictionary: return pot(u, k)),
		pick = f.pv.get("pick", ""), dash = "none" if not R.ex or R.auto else "wait" if wait > 0 else "ready",
		full = snappedf(1 - wait / Dash.WAIT, 0.01), danger = Dash.in_danger(u),
	}


# ---------- a monster, the lesson, before a defense ----------

static func foe(g: F.Body) -> Dictionary:
	var R := F.R
	var K := Combat.kind_of(g)
	var fam := Combat.fam_of(g.family if g.family else R.mon)
	var el := func(k: Variant) -> String: return "%s %s" % [Tables.ELS[k].e, Tables.ELS[k].n] if k and Tables.ELS.has(k) else "-"
	var RAID := Tables.RAID
	var hit := func(acc: float) -> Variant: return Combat.hit_chance(acc, g.agi)
	var sub: String = K.get("d", "")
	if sub and R.mist:
		sub = MistFoes.foe_activity(g) + " · " + sub
	var rows := [
		[t("mon.hp"), "%s / %s" % [J.num(ceilf(maxf(0, g.hp))), J.num(roundf(g.max))]], [t("mon.atk"), J.num(roundf(g.atk * 10) / 10)],
		[t("mon.def"), J.num(g.def)], [t("mon.agi"), J.num(g.agi)], [t("mon.weak"), el.call(fam.get("weak"))], [t("mon.resist"), el.call(fam.get("resist"))],
		[t("mon.hit"), C.bare(t("mon.hitV", {p = hit.call(RAID.acc), a = hit.call(RAID.acc + RAID.accArcher)}))],
	]
	if K.get("inflict"):
		rows.append([t("mon.inflict"), t("mon.inflictV", {ail = Tables.AILMENTS[K.inflict[0]].n, p = roundf(K.inflict[1] * 100)})])
	var name: String = g.elite if g.elite else K.get("n", "") if K.get("n") else fam.n
	return {
		title = "%s %s%s%s" % [K.e if K.get("e") else fam.e, name, " · ◆ " + J.num(g.crystals) if R.mist and g.crystals else "", " 👑" if g.boss and not g.mini else ""],
		sub = C.bare(sub), hp = maxf(0, g.hp), max = g.max, rows = rows,
	}


## The line of the opening's lesson now, and only the buttons it has come to.
static func lesson(out: Dictionary) -> void:
	var R := F.R
	if not R.street:
		return
	var you := R.units[0]
	var k: String = R.street.k
	if k == "walk":
		out.lesson = t("open.lesson.walk" if DisplayServer.is_touchscreen_available() or OS.has_feature("mobile") else "open.lesson.keys")
	elif k == "strike" and FreeShot.shoots(you):
		out.lesson = t("open.lesson.shoot")
	else:
		out.lesson = t("open.lesson." + k, {name = you.name})
	out.lesson = C.bare(out.lesson)
	if Opening.played_before() or not out.has("wheel"):
		return
	# (js/opening.css: walking first, then the great button, then the skills, then the dash)
	if k == "walk":
		out.erase("wheel")
	elif k in ["strike", "skill"]:
		out.wheel.dash = "none"
		if k == "strike":
			out.wheel.merge({skills = [], more = [], potion = null, potions = []}, true)


static func brief() -> Dictionary:
	var R := F.R
	var u := R.sel
	var k: String = u.order.k if u and u.order else ""
	var hint := "raid.place" if not u else "raid.placedAttack" if k == "attack" else "raid.placed" if k else "raid.placing"
	return {title = t("raid.broke"), text = C.bare(R.brief), hint = t(hint, {name = u.name if u else ""}), button = t("raid.defend")}


# ---------- what stands close by, and what was found ----------

## A closed chest or door that the party can see, near its leader: { x, y, r, name, icon }, or {}.
static func near() -> Dictionary:
	var R := F.R
	if not R.ex or R.over or R.auto:
		return {}
	Delve.delve_lead()
	if not R.lead:
		return {}
	var best := {}
	var reach := NEAR
	for one: Array in [["chests", 16.0, "near.chest", "🧰"], ["doors", 20.0, "near.door", "🚪"]]:
		for c: Dictionary in R.map.get(one[0], []):
			var d := F.rdist(c, R.lead)
			if c.get("open") or d >= reach or not Delve.delve_seen(c):
				continue
			reach = d
			best = {x = c.x, y = c.y, r = one[1], name = t("near.road." + c.find if c.get("find") else one[2]), icon = one[3]}
	return best


## The question the party has, as ui/battle/find.gd shows it; null while there is none, or something else is on.
static func find(f: Node) -> Variant:
	var R := F.R
	if not R.mist or not R.mist.get("ask") or R.over or TripGear.hunted(R) or f.pack or f.map_open or f.choosing_potion():
		return null
	return asked(R, false)


static func asked(r: F.Battle, fight: bool) -> Variant:
	var v: Variant = FindAsk.ask_view(r)
	if not v:
		return null
	return {
		kind = v.kind, title = C.bare(v.title), text = C.bare(v.text), wait = snappedf(v.left / v.wait, 0.01), ownway = v.kind in OWNWAY,
		say = t("find.fight") if fight else t("find.waits", {n = maxf(1, ceilf(v.left / 60))}),
		answers = v.answers.map(func(a: Dictionary) -> Dictionary: return answer(a, fight)),
	}


static func answer(a: Dictionary, fight: bool) -> Dictionary:
	return {k = a.k, label = C.bare(a.label), sub = C.bare(a.sub), danger = Is.yes(a.get("danger")), off = fight or Is.yes(a.get("off"))}


# ---------- the map ----------

static func map_on() -> bool:
	var R := F.R
	return R.ex and not R.auto and R.fog != null and not R.map.get("lit") and not R.over


static func bits(of: PackedByteArray) -> String:
	var out := of.duplicate()
	for i in out.size():
		out[i] = 49 if out[i] else 48
	return out.get_string_from_ascii()


static func map() -> Dictionary:
	var R := F.R
	var m := R.map
	var xy := func(o: Dictionary) -> Array: return [o.x, o.y]
	var split: float = m.get("divide", 0.0)
	var title := t("raid.map.frost" if R.lead and R.lead.x >= split else "raid.map.woods") if split else t("raid.hud.town" if R.mode == "raid" else "raid.hud.level", {level = R.LS})
	if R.road:
		title = Roads.top()[0].t
	var out := {
		title = title, w = m.w, h = m.h, cols = R.fog.cols, rows = R.fog.rows, seen = bits(R.fog.seen), vis = bits(R.fog.vis),
		open = bits(m.grid) if m.has("rooms") and m.has("grid") else "", divide = split,
		roads = [m.get("road"), m.get("eastRoad"), m.get("sideRoad")].filter(func(x: Variant) -> bool: return Is.yes(x)).map(func(x: Array) -> Array: return x.map(xy)),
		trees = m.get("trees", []).slice(0, 400).map(func(o: Dictionary) -> Array: return [o.x, o.y, o.get("s", 1.0)]),
		houses = (m.get("houses", []) + m.get("solid", [])).map(func(o: Dictionary) -> Array: return [o.x, o.y, o.w, o.h, o.get("rot", 0.0)]),
		doors = m.get("doors", []).map(func(o: Dictionary) -> Array: return [o.x, o.y, Is.yes(o.get("vert"))]),
		chests = m.get("chests", []).filter(func(c: Dictionary) -> bool: return not c.get("open")).map(xy),
		places = m.get("camps", []).filter(func(k: Dictionary) -> bool: return Is.yes(k.get("name"))).map(func(k: Dictionary) -> Dictionary: return {name = k.name, x = k.x, y = k.y}),
		foes = R.gobs.filter(func(g: F.Body) -> bool: return not g.dead and Delve.delve_vis(g)).map(func(g: F.Body) -> Array: return [g.x, g.y, g.boss]),
		units = R.units.filter(func(u: F.Body) -> bool: return not u.dead).map(func(u: F.Body) -> Dictionary: return {x = u.x, y = u.y, role = u.c.role, lead = u == R.lead}),
		words = {woods = t("raid.map.woods"), frost = t("raid.map.frost")},
	}
	if R.road:
		# (Its closed ground, how wide its ways are, and its circle and ways out.)
		out.width = m.get("width", 100.0)
		out.blocks = m.get("blocks", []).map(func(b: Dictionary) -> Array: return [b.x, b.y, b.w, b.h])
		out.rings = [[m.circle.x, m.circle.y, true], [m.exit.x, m.exit.y, Is.yes(m.get("finalCircle"))], [m.entrance.x, m.entrance.y, false]]
	if R.mist:
		out.far = Finds.how_far(R)
		var goal: Variant = R.mist.get("ask")
		if not goal:
			goal = R.mist.get("contract")
			if goal and (goal.get("done") or goal.get("x") == null or not is_finite(goal.x)):
				goal = null
		if goal and goal.get("x") != null:
			out.goal = [goal.x, goal.y]
	return out
