# The battle on the screen (js/raidscreen.js): runs the rules picture by picture, has the 3D view (scenes/battle/)
# draw how it stands, and turns what the player does into orders. What lies over it is told by hud.gd.
extends Node

const C := preload("res://ui/real/tell.gd")
const Hud := preload("res://ui/real/hud.gd")
const Mirror := preload("res://ui/real/mirror.gd")
const PackPage := preload("res://ui/real/packpage.gd")
const Prefs := preload("res://ui/real/prefs.gd")
const Roads := preload("res://ui/real/roads.gd")

const Hooks := preload("res://rules/core/hooks.gd")
const Clock := preload("res://rules/core/clock.gd")
const Tables := preload("res://rules/core/tables.gd")
const Inv := preload("res://rules/core/inventory.gd")
const St := preload("res://rules/town/state.gd")
const Opening := preload("res://rules/town/opening.gd")
const F := preload("res://rules/battle/fight.gd")
const Aim := preload("res://rules/battle/aim.gd")
const Dash := preload("res://rules/battle/dash.gd")
const Delve := preload("res://rules/battle/delve.gd")
const FindAsk := preload("res://rules/battle/findask.gd")
const Finds := preload("res://rules/battle/finds.gd")
const FreeShot := preload("res://rules/battle/freeshot.gd")
const Gather := preload("res://rules/battle/gather.gd")
const Potions := preload("res://rules/battle/potions.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidCasts := preload("res://rules/battle/raidcasts.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const Aimed := preload("res://ui/real/aimed.gd")
const Stick := preload("res://rules/battle/stick.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const RaidRest := preload("res://rules/battle/raidrest.gd")
const Road := preload("res://rules/battle/road.gd")
const RaidResults := preload("res://rules/battle/raidresults.gd")
const Trip := preload("res://rules/battle/trip.gd")
const TripGear := preload("res://rules/battle/tripgear.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")

const LOOK := 0.1  # seconds between two looks at what lies over the battle
const REACH := 26.0  # how near a finger must be to a champion
const FOE := 24.0  # ... and to a monster
const SPECK := 0.03  # how large, beside their own size
const DARK := 0.3  # seconds the screen takes to go dark between two areas of the road, and to come back
const SOON := 600  # ms: how long the answers of a card that came up in the field wait

var g: Node  # game.gd
var view: BattleView
var mirror: Mirror
var _specks: Variant = null  # the monsters drawn once as the battle opens; null: not yet
var _pushed := 0.0  # seconds since the stick last sent a champion on whom nobody leads
var _sent: Variant = null  # the order of its last step
var pack: PackPage = null  # the pack of a party in the Mist, while it is open
var main := 0  # who stands in the large place
var aimed: Aimed  # whom a held skill would strike, on the ground
var pv := {}  # what is being aimed: { u, ring, id, pick, dir, off, out }
var foe: F.Body = null  # the monster whose card is open
var near := {}
var map_open := false
var road_open := false  # the map of the goblin road
var dark: ColorRect = null  # over everything while the party goes from one area of the road to the next
var aside: Variant = null  # the question the player put aside
var _asked_at := 0  # when the question on the screen came up
var _asks: Variant = null
var _hunted := false  # a fight was on when the map or the pack was opened, or last looked at
var _look := 0.0
var _over := false
var _r: F.Battle = null


func _init(of: Node) -> void:
	g = of
	name = "Fights"


func _ready() -> void:
	Hooks.on("raid:open", _open)
	Hooks.on("raid:close", _close)
	Hooks.on("raid:hud", _hud)
	Hooks.on("fx", _fx)
	Hooks.on("loot", _loot)
	Hooks.on("gear", _gear)


func _exit_tree() -> void:
	Hooks.off("raid:open", _open)
	Hooks.off("raid:close", _close)
	Hooks.off("raid:hud", _hud)
	Hooks.off("fx", _fx)
	Hooks.off("loot", _loot)
	Hooks.off("gear", _gear)


## Whether a battle is what the screen shows.
func on() -> bool:
	return _r != null and F.R == _r


# ---------- it begins and ends ----------

func _open() -> void:
	# (One that is on as the game starts, a walk on the road or a town's defense, waits for the 3D town: that takes the
	# light and the camera while it is built, and nobody could play yet. game.gd then opens it.)
	if g.solid and not g.streets:
		return
	_drop()
	_r = F.R
	# (Closed while a trial's speed test held it still, a walk was saved as standing: nobody could move ever after.)
	if (_r.road or _r.roadTown) and _r.speed <= 0:
		_r.speed = 1.0
	main = maxi(0, _r.units.find(_r.lead)) if _r.lead else 0
	g.rooms.leave(true)
	if g.streets:
		g.streets.make_room(true)
	mirror = Mirror.new(_r)
	view = BattleView.new()
	add_child(view)
	aimed = Aimed.new(view)
	view.add_child(aimed)
	view.show_battle(mirror.it)
	view.over.layer = -1  # (under the page's buttons)
	view.camera.make_current()
	get_viewport().disable_3d = false
	_lay()
	g.draw.call_deferred()


## The battle that was on before there was a town to stand in opens now.
func open_late() -> void:
	if F.R and not on():
		_open()


# What lay on the ground of the road as the game was closed lies there again.
func _lay() -> void:
	for l: Dictionary in _r.loot:
		if l.get("gear"):
			view.over.loot.lies(l, 0, Inv.grade_name(l.gear))
		else:
			view.over.loot.lies(l, l.n)


func _drop() -> void:
	Stick.steer(null)
	pack = null
	pv = {}
	foe = null
	near = {}
	map_open = false
	road_open = false
	aside = null
	_asks = null
	_over = false
	_look = 0.0
	mirror = null
	_specks = null
	if view:
		view.queue_free()
		remove_child(view)
		view = null


func _close() -> void:
	_drop()
	_r = null
	if g.streets:
		g.streets.make_room(false)


# Not every kind of news has as many parts.
func _fx(kind: String, a: Variant = null, b: Variant = null, c: Variant = null, d: Variant = null, e: Variant = null, f: Variant = null) -> void:
	if not view or not on():
		return
	var args := [a, b, c, d, e, f].map(mirror.as_seen)
	while args and args.back() == null:
		args.pop_back()
	view.heard(kind, args)


## Something to be heard of a blow by whoever (null: that which felled one of the party): as it is seen to land.
func noise(who: Variant, by: Variant, play: Callable) -> void:
	if view and on() and Fray.moves:
		view.fx.noise(mirror.as_seen(who), mirror.as_seen(by), play)
	else:
		play.call()


func _loot(at: Variant, n: Variant) -> void:
	if view and on():
		view.heard("loot", [mirror.as_seen(at), n])


# A piece of gear a monster left: only its name lies on the ground.
func _gear(at: Variant, it: Variant) -> void:
	if view and on():
		view.heard("gear", [mirror.as_seen(at), Inv.grade_name(it)])


func _hud(_full: Variant = null) -> void:
	_look = 0.0


# ---------- each picture ----------

func _process(dt: float) -> void:
	if not on():
		return
	var R := _r
	# (It waits while the screen is dark.)
	if dark:
		if view:
			_paint(0)
		return
	# (Upright, nothing of it can be seen: the fight waits. Out in the Mist time goes by without the party.)
	if g.stage.turn:
		if R.mist:
			Clock.world_now()
		return
	dt = minf(dt, 0.05)
	if R.brief and R.msgT > 0:
		R.msgT -= dt
	if not R.over and not Trip.catching_up():
		_steer(dt)
	# (While a party in the Mist catches up with the clock, a town's defense waits.)
	if on() and R == F.R and not R.over and (R.mist or not Trip.catching_up()):
		_run(R, dt)
	if not on():
		return
	if R.over and not _over:
		_over = true
		_shut()
		g.since = Time.get_ticks_msec()
		_look = 0.0
		g._show_over.call_deferred()
	_look -= dt
	if _look <= 0:
		_look = LOOK
		look()
	_paint(dt)


# The held stick: the rules lead the party with it. Where nobody leads (the town's defense) it sends the champion who is
# picked a short step that way, again and again, until another order comes. Before the defense starts only a moving thumb
# moves their mark: each step there goes on from the last.
func _steer(dt: float) -> void:
	Stick.picture()
	_pushed += dt
	if Stick.dir == null or _led() or _r.brief:
		return
	var order: Variant = _r.sel.order if _r.sel else null
	if not order or is_same(order, _sent):
		_send()


func _led() -> bool:
	return _r.ex and not _r.auto


func _send() -> void:
	if _pushed < Stick.EVERY:
		return
	_pushed = 0.0
	Stick.nudge(Stick.dir[0], Stick.dir[1])
	_sent = _r.sel.order if _r.sel else null


func _push(way: Vector2) -> void:
	if Stick.dir == null:
		_pushed = Stick.EVERY
	Stick.steer([way.x, way.y])
	if not _led():
		_send()


## The thumb lifted from the stick, or from the great button.
func let_go(what: String) -> void:
	if what == "steer":
		Stick.steer(null)
	else:
		_attack(false)


func _run(R: F.Battle, dt: float) -> void:
	# (A heavy blow lands: nothing moves on for a moment but the picture. A trip's clock makes it up.)
	if view.fx.held(dt):
		return
	if R.mist:
		if Trip.trip():
			TripSave.picture.on = true
			Trip.trip_run(true, g.catch())
			if TripSave.save_owed():
				(func() -> void: St.save()).call_deferred()
		return
	for i in int(R.speed):
		RaidFight.raid_step(dt)
		if F.R != R or R.over:
			return


# One of every kind of monster stands ready, unseen (scenes/battle/fighters.gd). A phone makes ready what it draws the first
# time it draws it, and stood still a moment as a new kind came into sight: so each is in the battle's first picture, a speck
# where the leader stands.
func _draw_once() -> void:
	_specks = view.fighters.get_children().filter(func(f: Node) -> bool: return f is Fighter and f.monster and not f.visible)
	var u: F.Body = _r.lead if _r.lead else _r.units[0]
	for f: Node3D in _specks:
		f.position = Vector3(u.x * Fray.S, 0.4, u.y * Fray.S)
		f.scale = Vector3.ONE * SPECK
		f.visible = true


func _paint(dt: float) -> void:
	mirror.fresh()
	mirror.it.pv = _aimed()
	view.over.near = near
	view.over.said = Rect2(g.stage.page.top.global_position, g.stage.page.top.size) if g.stage.shown[0] == "battle" and g.stage.page.top and g.stage.page.top.visible else Rect2()
	aimed.pv = pv
	aimed.step()
	if _specks:
		for f: Node3D in _specks:
			if is_instance_valid(f):
				f.visible = false
				f.scale = Vector3.ONE
		_specks = []
	view.step(dt)
	if _specks == null:
		_draw_once()


# What the player is aiming, as the view draws it: how far it reaches. (Whom it would strike: aimed.gd.)
func _aimed() -> Variant:
	if not pv or pv.u.dead:
		return null
	var ring: Dictionary = pv.ring
	var out := {u = mirror.of(pv.u), ring = ring}
	if ring.get("arc"):
		out.arc = ring.arc
		out.dir = pv.get("dir", RaidOrders.raid_aim_dir(pv.u))
		out.ring = ring.merged({arc = ring.arc})
	return out


static func _far(ring: Dictionary) -> float:
	return ring.r if ring.get("r") else Tables.RAID.shootRange


## Looks again at what lies over the battle: ten times a second, and after whatever the player did.
func look() -> void:
	if not on():
		return
	var R := _r
	if R.sel and R.sel.dead:
		R.sel = null
	var u := Hud.played()
	if pv and pv.u != u:
		pv = {}
	if foe and (foe.dead or R.over):
		foe = null
	near = Hud.near()
	var hunted := TripGear.hunted(R)
	if hunted and not _hunted and road_open:
		_shut()
	if hunted and not _hunted and (map_open or pack):
		# (An ambush: the player must see it. Opened in the middle of a fight, it stays.)
		RaidFight.raid_toast(C.t("raid.mapShut" if map_open else "packui.shut"))
		_shut()
	_hunted = hunted
	if R.mist:
		var ask: Variant = R.mist.get("ask")
		if not is_same(aside, ask):
			aside = null
		if not is_same(_asks, ask) or hunted:
			_asks = ask
			_asked_at = Time.get_ticks_msec()
	if g.stage.shown[0] == "battle":
		g.stage.show_page("battle", Hud.state(self), true)
	# (Only when something in it has changed: a page drawn anew takes what a finger is on from under it.)
	if pack and g.stage.shown_over[0] == "inventory" and pack.state() != g.stage.shown_over[1]:
		g._show_over()


func _shut() -> void:
	map_open = false
	if road_open:
		road_open = false
		g._show_over.call_deferred()
	if pack:
		pack = null
		TripGear.pack_wait(_r, false)
		g._show_over.call_deferred()


## What lies over the battle's own page: [name, state], or none.
func over_page() -> Array:
	var R := _r
	if not R.over:
		return ["inventory", pack.state()] if pack else ["road", Roads.chart()] if road_open else []
	if R.mist:
		return ["notice", g.Trips.report()] if St.S.get("tripReport") else []
	if R.mode == "street":
		var name: String = R.units[0].name
		return ["told", {title = C.t("open.held") if R.won else C.tm("open.fell", {name = name}), text = C.bare(C.t("open.heldSay", {name = name}) if R.won else C.tm("open.fellSay", {name = name})), button = C.t("open.next"), extra = []}]
	var title := ("raid.end.hit" if R.breached else "raid.end.defended") if R.mode == "defense" else "field.road.back" if R.road and not R.won and R.units.any(func(u: RefCounted) -> bool: return not u.dead) else "raid.end.defeat" if not R.won else "raid.end.liberated" if R.mode == "raid" else "raid.end.victory"
	return ["told", {title = C.t(title), text = C.bare(R.result), button = C.t("raid.end.return"), extra = []}]


## The battle has been read about to its end.
func leave() -> void:
	if not on() or not _r.over:
		return
	if _r.mist:
		g.Trips.report_read()
	Raid.raid_close()


# ---------- what the player does ----------

func pot_of(u: F.Body) -> String:
	return u.more.get("pot", "")


func choosing_potion() -> bool:
	return g.stage.shown[0] == "battle" and g.stage.page.wheel != null and g.stage.page.wheel.open


func asked(what: String, with: Dictionary) -> void:
	if not on():
		return
	var R := _r
	if R.over:
		if what in ["close", "trip", "phone_back"] and not g.late() and Time.get_ticks_msec() - g.since > 700:
			leave()
		return
	if pack and g.stage.shown_over[0] == "inventory":
		if what in ["close", "phone_back"]:
			_shut()
		elif not pack.asked(what, with, g.twice()):
			return
		g._show_over()
		return look()
	if road_open and g.stage.shown_over[0] == "road":
		if what in ["close", "phone_back", "walk"]:
			_shut()
			if what == "walk" and not g.twice():
				Road.road_walk(with.circle, with.east, with.get("side", false))
		return
	if dark and what != "steer":
		return
	match what:
		"steer": _push(with.dir)
		"tap": _tap(with.at)
		"hold": _hold(with.at)
		"pick": _pick(int(with.i), with.get("row", false))
		"escape":
			if R.sel:
				RaidOrders.raid_select(null)
		"attack": _attack(with.held)
		"look": _show_reach(with.id)
		"aim":
			if pv and pv.get("id") == with.id:
				pv.erase("dir")
				pv.erase("off")
				if with.has("dir"):
					pv.dir = with.dir
				elif with.off != null:
					pv.off = with.off
					pv.out = true
			return
		"self":
			var a: Variant = _ability(with.id)
			if a and a.get("ring"):
				RaidFight.raid_toast(C.t("raid.aim.self", {skill = a.n}))
		"cast": _cast(with)
		"drink": _drink(with.k)
		"potion":
			var u := Hud.played()
			if u:
				u.more.pot = with.k
				RaidFight.raid_toast(C.t("potion.chosen", {what = Tables.POTION[with.k].n}))
		"use":
			var u := Hud.played()
			if u:
				pv = {}
				_say(RaidOrders.raid_use_item(u, int(with.slot)))
		"dash": _dash()
		"near":
			if near:
				Delve.delve_lead()
				Delve.delve_tap(near.x, near.y, true, true)
		"foe_close": foe = null
		"brief":
			if R.brief and not g.twice():
				R.brief = ""
				R.speed = Hud.start_speed()
		"speed":
			Prefs.SET.bspeed = with.x
			Prefs.keep()
			if not R.brief:
				R.speed = float(with.x)
		"map":
			map_open = with.open and Hud.map_on()
			_hunted = TripGear.hunted(R)
		"far":
			if R.mist:
				Finds.set_far(R, with.k)
		"answer": _answer(with.k)
		"aside": aside = R.mist.get("ask") if R.mist else null
		"again": aside = null
		"bar": _bar(with.k)
		"way": _way(with.k)
		"phone_back": _back()
		_: return
	look()


func _say(line: String) -> void:
	if line:
		RaidFight.raid_toast(line)


# Android's back button: what is open closes; from the Mist it goes home to the town, as the button does.
func _back() -> void:
	if map_open or pack or foe or pv:
		_shut()
		foe = null
		pv = {}
	elif _r.mist:
		Trip.trip_leave()


func _bar(k: String) -> void:
	var R := _r
	match k:
		"pack":
			if R.mist:
				foe = null
				map_open = false
				pv = {}
				pack = PackPage.new(R)
				_hunted = TripGear.hunted(R)
				TripGear.pack_wait(R, true)
				g._show_over()
		"camp":
			if not g.twice():
				Trip.raid_camp()
		"auto":
			var to: bool = not R.mist.auto
			TripMind.by_itself(R, to)
			RaidFight.raid_toast(C.t("trip.autoOn" if to else "trip.autoOff"))
		"rest": RaidRest.raid_rest()
		"gather": Gather.raid_gather()
		"leave":
			if R.mist:
				Trip.trip_leave()
			elif R.mode == "street":
				if Opening.played_before():
					Opening.opening_on(true)
					St.busy = false
					Raid.raid_close()
			elif R.won and not g.twice():
				RaidResults.raid_finish(true)


# On the goblin road: its map, the way home, and the way on. The screen goes dark before the next area, or the town, and
# comes back once that is there: the change itself is not seen.
func _way(k: String) -> void:
	if k == "map":
		foe = null
		pv = {}
		road_open = true
		_hunted = TripGear.hunted(_r)
		return g._show_over()
	if dark or not Road.road_calm() or not (Road.road_home_near() if k == "home" else Road.road_exit_near()):
		return
	_shut()
	dark = ColorRect.new()
	dark.color = Color(0, 0, 0, 0)
	dark.mouse_filter = Control.MOUSE_FILTER_STOP
	dark.set_anchors_preset(Control.PRESET_FULL_RECT)
	var over := CanvasLayer.new()
	over.layer = 90
	over.add_child(dark)
	add_child(over)
	await create_tween().tween_property(dark, "color:a", 1.0, DARK).finished
	Road.road_travel(k == "home")
	# (The first pictures of a new place take longest.)
	for i in 4:
		await get_tree().process_frame
	var hands: Variant = g.stage.page.get("hands") if g.stage.page else null
	if hands and on():
		# (A thumb still on the stick leads on.)
		Stick.steer([hands.steer.x, hands.steer.y] if hands.steer else null)
	var back := create_tween()
	back.tween_property(dark, "color:a", 0.0, DARK)
	dark = null
	back.finished.connect(over.queue_free)


# A question in the field: its answers wait a moment, for a finger that came to strike or to walk.
func _answer(k: String) -> void:
	if not _r.mist or g.twice() or Time.get_ticks_msec() - _asked_at < SOON:
		return
	if FindAsk.ask_choose(_r, k):
		Hooks.emit("trip:answered")


func _ability(id: String) -> Variant:
	var u := Hud.played()
	return F.first(RaidOrders.raid_abilities(u), func(a: Dictionary) -> bool: return a.id == id) if u else null


func _show_reach(id: String) -> void:
	if pv.get("pick"):
		return
	pv = {}
	var a: Variant = _ability(id) if id else null
	if a and a.get("ring"):
		pv = {u = Hud.played(), ring = a.ring, id = id}


func _cast(with: Dictionary) -> void:
	var u := Hud.played()
	var a: Variant = _ability(with.id)
	if not u or not a:
		return
	var ring: Dictionary = a.ring if a.get("ring") else {}
	var was: String = pv.get("pick", "")
	pv = {}
	if ring.get("pick"):
		# Cast on an ally: the next tap says on whom. The same button again gives up.
		if was == with.id:
			_r.msgT = 0
			return
		var no: Variant = RaidOrders.raid_cant_cast(u, a)
		if no != "":
			return _say(no if no else "")
		pv = {u = u, ring = ring, id = with.id, pick = with.id}
		return RaidFight.raid_toast(C.t("raid.pickAlly"))
	var said := ""
	if with.has("dir"):
		said = RaidOrders.raid_cast(u, with.id, with.dir)
	elif with.get("off") != null:
		var r := _far(ring)
		said = RaidOrders.raid_cast(u, with.id, NAN, null, Aim.aim_spot(u, {x = with.off.x * r, y = with.off.y * r}, r))
	else:
		said = RaidOrders.raid_cast(u, with.id)
		if not said and ring.get("spot"):
			RaidCasts.teach("raid.teach.aim")
	_say(said)


func _drink(k: String) -> void:
	var u := Hud.played()
	if not u:
		return
	pv = {}
	var i: int = u.c.inv.find_custom(func(it: Variant) -> bool: return it != null and it.k == k)
	if i < 0:
		return
	var had: float = Inv.bag_count(u.c, k)
	var said := RaidOrders.raid_use_item(u, i)
	_say(said)
	if not said and had == 1:
		var next := Potions.potion_ready(u.c, pot_of(u))
		RaidFight.raid_toast(C.t("potion.lastNext", {what = Tables.POTION[next].n}) if next else C.t("potion.last", {name = u.name}))


func _attack(held: bool) -> void:
	if not held:
		FreeShot.raid_fire(false)
		return
	pv = {}
	var u := Hud.played()
	if not u:
		return
	if u == FreeShot.presser():
		FreeShot.raid_fire(true, NAN if FreeShot.aims_own(u) else Stick.angle())
	else:
		RaidOrders.raid_attack(u, Stick.angle())


func _dash() -> void:
	var did := Dash.steer_dash(Hud.played(), Stick.dir)
	if did == "no":
		return
	if did == "dash":
		Stick.go_on()
	elif g.stage.page.wheel:
		g.stage.page.wheel.shake()
	if did == "room":
		RaidFight.raid_toast(C.t("raid.noRoom"))


# row: from the row of faces, where the one who is played already is no choice.
func _pick(i: int, row: bool) -> void:
	if i < 0 or i >= _r.units.size():
		return
	var u := _r.units[i]
	if pv.get("pick"):
		return _pick_ally(u)
	if not u.dead and not (row and u == Hud.played()):
		RaidOrders.raid_select(u)


func _pick_ally(o: F.Body) -> void:
	if o.dead:
		return
	if F.rdist(o, pv.u) > pv.ring.r:
		return RaidFight.raid_toast(C.t("raid.tooFar"))
	var by := pv
	pv = {}
	var said := RaidOrders.raid_cast(by.u, by.pick, NAN, o)
	if said:
		RaidFight.raid_toast(said)
	else:
		_r.msgT = 0


## A tap on the battlefield gives an order, and a monster tapped also shows what it is.
func _tap(at: Vector2) -> void:
	var p := view.pick(at)
	if p == Vector2.INF or map_open:
		return
	var sel := _r.sel
	_order(p)
	var o := _foe_at(p)
	if o and on() and _r.sel == sel:
		foe = o


# It picks a champion, or sends the one who is picked, or the party.
func _order(p: Vector2) -> void:
	var R := _r
	var spot := {x = p.x, y = p.y}
	var u: F.Body = null
	for x: F.Body in RaidFight.raid_alive():
		if F.rdist(x, spot) < REACH and (u == null or F.rdist(x, spot) < F.rdist(u, spot)):
			u = x
	if pv.get("pick"):
		if u:
			_pick_ally(u)
		else:
			pv = {}
		return
	if u:
		return RaidOrders.raid_select(u)
	var s := R.sel
	if R.ex and (not s or s.dead):
		Delve.delve_lead()
		return Delve.delve_tap(p.x, p.y, true)
	if not s or s.dead:
		return RaidFight.raid_toast(C.t("raid.pickFirst"))
	var o := RaidMove.raid_nearest_gob(spot, _foes(), FOE)
	# (Open ground does nothing: champions are moved with the stick.)
	if not o:
		return
	s.retreat = false
	s.cast = null
	s.order = {k = "attack", g = o}
	s.tag = C.t("raid.state.attack")
	s.tagT = 0.8


## A finger held on a monster shows what it is.
func _hold(at: Vector2) -> void:
	var p := view.pick(at)
	if p != Vector2.INF and not map_open:
		var o := _foe_at(p)
		if o:
			foe = o


func _foe_at(p: Vector2) -> F.Body:
	return RaidMove.raid_nearest_gob({x = p.x, y = p.y}, _foes(), 30)


func _foes() -> Array:
	return _r.gobs.filter(func(o: F.Body) -> bool: return not o.dead and Delve.delve_shown(o))
