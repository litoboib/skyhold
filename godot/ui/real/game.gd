# The game with its real rules behind the screens: starts the town, shows the page that is open, keeps the
# town's clock going, and hands what the player taps to taps.gd (js/ui.js draw(), js/main.js).
# Add it to a scene and it runs. solid: whether it makes the 3D town to walk in (streets.gd); without it the
# Town tab shows the map.
extends Node

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Prefs := preload("res://ui/real/prefs.gd")
const PathView := preload("res://ui/real/pathview.gd")
const Front := preload("res://ui/real/front.gd")
const Champs := preload("res://ui/real/champs.gd")
const Packs := preload("res://ui/real/packs.gd")
const Work := preload("res://ui/real/work.gd")
const Guild := preload("res://ui/real/guild.gd")
const Map := preload("res://ui/real/map.gd")
const Journal := preload("res://ui/real/journal.gd")
const Start := preload("res://ui/real/start.gd")
const Taps := preload("res://ui/real/taps.gd")
const Streets := preload("res://ui/real/streets.gd")
const Ahead := preload("res://ui/look/ahead.gd")
const Fights := preload("res://ui/real/fights.gd")
const Rooms := preload("res://ui/real/rooms.gd")
const Sound := preload("res://ui/real/sound.gd")
const Readings := preload("res://ui/real/readings.gd")
const Hud := preload("res://ui/real/hud.gd")
const Trips := preload("res://ui/real/trips.gd")
const Stage := preload("res://ui/stage.gd")
const K := preload("res://ui/kit.gd")
const Iron := preload("res://ui/look/iron.gd")
const Roads := preload("res://ui/real/roads.gd")
const Pick := preload("res://ui/look/pick.gd")

const St := preload("res://rules/town/state.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const Clock := preload("res://rules/core/clock.gd")
const Acts := preload("res://rules/town/acts.gd")
const Combat := preload("res://rules/battle/combat.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Homes := preload("res://rules/town/homes.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Opening := preload("res://rules/town/opening.gd")
const Portal := preload("res://rules/town/portal.gd")
const Tax := preload("res://rules/town/tax.gd")
const Town := preload("res://rules/town/town.gd")
const Units := preload("res://rules/town/units.gd")
const Weather := preload("res://rules/town/weather.gd")
const CoreState := preload("res://rules/core/state.gd")
const F := preload("res://rules/battle/fight.gd")
const Grave := preload("res://rules/battle/burial.gd")
const JoinTown := preload("res://rules/battle/jointown.gd")
const RaidDefense := preload("res://rules/battle/raiddefense.gd")
const Road := preload("res://rules/battle/road.gd")
const Trip := preload("res://rules/battle/trip.gd")

const TICK := 30.0  # seconds from one look at the town's hours to the next
const CATCH := 8.0  # how long a picture may spend on a party that is behind the clock, in milliseconds
const BEHIND := 1.0  # seconds of battle: a party less far behind does its few steps at once, and nobody has to wait
const SOON := 500  # ms: a tap this soon after a question or a payment was meant for what was there before
const NEAR := 30.0  # ... and so is a second tap this close to the first

@export var solid := false
var stage := Stage.new()
var streets: Streets = null  # the 3D town, once it is there
var fights := Fights.new(self)  # the battle, while there is one
var rooms := Rooms.new(self)  # the room inside a building, while the player is in one
var sound := Sound.new()
var over := ""  # "settings", "journal", "road", or ""
var journal_said := ""
var told := {}  # words over the page, with a button
var question := {}  # { title, text, yes, no, then }
var hero := false  # the page that makes a hero is open
var skipped := {}  # the town whose player said "Not now" to that
var since := -SOON  # when the question came up, or the tax question last changed
var _screen := ""
var _shown := {}
var _next := TICK
var _second := 1.0
var _walk := 0.0
var _weather := ""
var _owed := false
var _reads := true  # pages are still to be read ahead (stage.gd)
var _wait: Control  # lies over everything while a party in the Mist catches up with the clock
var _press := Vector2(-999, -999)
var _press_at := -SOON
var _twice := false
var _down := {}
var _reason := ""
var _names := ""
var _chip := ""
var _chip_in := 0.0
var _seen: JavaScriptObject = null  # (a web page's own way to say that it is out of sight)


func _ready() -> void:
	add_child(stage)
	# (Behind every page: one of each kind of thing they draw, so that a phone has made them ready.)
	stage.add_child(Ahead.new())
	add_child(fights)
	add_child(rooms)
	add_child(sound)
	add_child(Ear.new(self))
	if Readings.wanted():
		add_child(Readings.new(self))
	Prefs.bring()
	CoreState.SET = Prefs.SET
	CoreState.set_saver = Prefs.keep
	JoinTown.join()
	Ui.town = Prefs.SET.get("town", "walk")
	Ui.solid = solid
	stage.asked.connect(_asked)
	stage.set_text_size(Prefs.text_size())
	Hooks.on("redraw", draw)
	Hooks.on("trip:home", _home)
	Hooks.on("save:warning", _warning)
	Hooks.on("death:unsaved", _unwritten)
	# (The clock keeps what it is told for good, so it must not hold on to this game itself.)
	var me: WeakRef = weakref(self)
	Clock.clock_held(func() -> bool: return me.get_ref() != null and me.get_ref().holds())
	if OS.has_feature("web"):
		_seen = JavaScriptBridge.create_callback(func(_e: Array) -> void:
			if JavaScriptBridge.eval("document.hidden", true):
				put_away())
		JavaScriptBridge.get_interface("document").addEventListener("visibilitychange", _seen)
	begin()
	if solid:
		_build_town()


# The 3D town takes a moment to put up: the start screen is seen first, and says so.
func _build_town() -> void:
	var wait := K.panel("glass", K.words(C.t("sq.loading"), {size = 13, wrap = false}), [14, 6])
	stage.add_child(wait)
	wait.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 10)
	for i in 3:
		await get_tree().process_frame
	var town := Streets.new(self)
	add_child(town)
	move_child(town, 0)
	# (Nothing is tapped meanwhile: the start screen is only a picture over the town being drawn.)
	var hold := Control.new()
	stage.add_child(hold)
	hold.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	await town.draw_once()
	hold.queue_free()
	wait.queue_free()
	streets = town
	fights.open_late()
	if fights.on() or rooms.on():
		streets.make_room(true)
		get_viewport().disable_3d = false
	draw()


func _exit_tree() -> void:
	if _seen:
		JavaScriptBridge.get_interface("document").removeEventListener("visibilitychange", _seen)
	Hooks.off("redraw", draw)
	Hooks.off("trip:home", _home)
	Hooks.off("save:warning", _warning)
	Hooks.off("death:unsaved", _unwritten)


# ---------- the start ----------

## The town as it was left, or a new one. Nothing is saved before finish_load().
func begin() -> void:
	var had: Variant = St.load_town()
	St.set_s(had if had is Dictionary else St.fresh())
	if St.problem:
		note(C.t("save." + St.problem))
	# What the town was paid for its mana potions (rules/town/oldmana.gd): told once.
	if St.S.get("manaPaid"):
		note(C.t("save.manaPaid", {n = St.S.manaPaid}))
		St.S.erase("manaPaid")
	var fell: Array = Grave.bury_left()
	if fell:
		note(C.tm("save.fell", {names = ", ".join(fell)}))
	Defenses.check_break()
	Town.tidy()
	Lodge.hap_tick()
	Ui.sel = Combat.party_cap()
	Trip.recover_mist()
	Road.road_upgrade()
	_weather = weather()
	draw()
	St.finish_load()
	if Road.road_resume():
		# (Home from it is the town, not the start screen.)
		Ui.view = "game"
		Ui.tab = "town"
	RaidDefense.maybe_defend.call_deferred()


## A word to the player on the start screen.
func note(line: String) -> void:
	Ui.lobby_note = (Ui.lobby_note + " " + line).strip_edges()


# ---------- what shows ----------

func opening_now() -> String:
	if Ui.view != "game" or St.busy:
		return ""
	if St.S.get("started") and not St.S.has("opening"):
		Opening.mark_played()
		return ""
	return Opening.opening_step()


func draw() -> void:
	if not is_inside_tree():
		return
	if St.problem == "newer":
		Ui.view = "lobby"
	_leave()
	_follow()
	if Ui.view == "game" and Ui.tab == "town":
		Acts.hero_news()
	Town.tidy()
	_show_page()
	_show_over()


## A question, and what the last tap did, are not taken along to another screen.
func _leave() -> void:
	var now := ",".join([Ui.view, Ui.tab, str(Ui.tab == "units" and (Ui.ugrid or Ui.usw))])
	if now == _screen:
		return
	_screen = now
	question = {}
	Ui.forget()


## The picked champion is kept by their place in the list: when someone above them leaves it, the page stays
## with the same champion.
func _follow() -> void:
	var all := Units.all_units()
	if _shown and Ui.usel == _shown.i and (Ui.usel >= all.size() or not is_same(all[Ui.usel].c, _shown.c)):
		var at := -1
		for i in all.size():
			if is_same(all[i].c, _shown.c):
				at = i
		if at >= 0:
			Ui.usel = at
		else:
			question = {}
	if Ui.usel >= all.size():
		Ui.usel = 0
	_shown = {c = all[Ui.usel].c, i = Ui.usel} if all else {}


## The frame round a page: which tab is lit, and the guide's words.
func framed(tab: String, state: Dictionary, own := "tab") -> Dictionary:
	state[own] = tab
	state.say = C.bare(Front.tip())
	return Trips.chip(state)


func _show_page() -> void:
	var step := opening_now()
	var walks := false
	if fights.on():
		stage.show_page("battle", Hud.state(fights), true)
		return
	if rooms.on() and (Ui.view == "lobby" or Portal.town_empty()):
		rooms.leave()
	if rooms.on():
		stage.show_page("room", rooms.state(), true)
	elif Ui.view == "lobby":
		stage.show_page("lobby", Trips.chip(Front.lobby()))
	elif Portal.town_empty() and not St.busy:
		stage.show_page("fallen", Start.empty())
	elif step:
		var state := Start.opening(Start.shown_step(step))
		walks = state.look == "town" and streets != null
		stage.show_page("opening", state, walks)
	else:
		if Ui.tab == "homes" and not Homes.quarter_open():
			Ui.tab = "town"
		match Ui.tab:
			"units":
				if Ui.ugrid or Ui.usw or St.all_c().is_empty():
					stage.show_page("units", framed("units", Champs.units()))
				else:
					stage.show_page("champion", framed("units", Champs.champion(), "rail"))
			"party": stage.show_page("party", framed("units", Champs.party()))
			"inv": stage.show_page("inventory", Packs.inventory())
			"store": stage.show_page("store", framed("store", Champs.store()))
			"work": stage.show_page("sheet", framed("town", Work.work()))
			"lodge": stage.show_page("sheet", framed("town", Work.lodge()))
			"homes": stage.show_page("sheet", framed("town", Work.homes()))
			"def": stage.show_page("sheet", framed("town", Work.hall()))
			"wild": stage.show_page("sheet", framed("town", Guild.guild()))
			"synth": stage.show_page("sheet", framed("town", Champs.synth()))
			"recruit": stage.show_page("sheet", framed("town", Work.recruit()))
			_:
				# (Sent to the map from the streets: once nothing is picked there, back to the streets.)
				if Ui.tw_back and not Ui.msel:
					Ui.tw_back = false
					Ui.town = "walk"
				walks = streets != null and Ui.walks()
				if walks:
					stage.show_page("street", streets.state(), true)
				else:
					stage.show_page("town", framed("town", Map.town()))
	if streets and not rooms.on():
		streets.show_town(walks)


func _show_over() -> void:
	var list := tax_due()
	var trip := fights.over_page() if fights.on() else Trips.over_page()
	# (A battle opens: the Skills panel shuts, as in today's game. The test room keeps its own.)
	if fights.on() and PathView.c != null and not PathView.lent:
		PathView.shut()
	if question:
		stage.show_over("ask", {title = question.title, text = question.text, yes = question.yes, no = question.no})
	elif PathView.lent and PathView.on():
		stage.show_over("paths", PathView.page())
	elif fights.on() or (trip and not list):
		if trip and stage.shown_over[0] != trip[0]:
			since = Time.get_ticks_msec()
		if trip:
			stage.show_over(trip[0], trip[1])
		else:
			stage.show_over()
	elif told:
		stage.show_over("told", told)
	elif list:
		if stage.shown_over[0] != "notice":
			since = Time.get_ticks_msec()
		stage.show_over("notice", Front.tax(list))
	elif PathView.on():
		stage.show_over("paths", PathView.page())
	elif over == "settings":
		stage.show_over("settings", Prefs.page().merged({reset = not St.busy and not fights.on()}))
	elif Start.tailor:
		stage.show_over("looks", Start.looks())
	elif over == "journal" and St.S.get("started") and not St.busy:
		stage.show_over("journal", Journal.now(journal_said))
	elif over == "road" and Roads.on_foot() and Ui.view == "game":
		stage.show_over("road", Roads.chart())
	elif hero or hero_wanted():
		if not hero:
			hero = true
			Start.new_hero()
		stage.show_over("creator", Start.creator())
	else:
		stage.show_over()


## Those the tax question is about, once the player is free to answer it.
func tax_due() -> Array:
	if St.busy or Ui.view == "lobby" or Trips.open or Trips.told or St.S.get("tripReport") or stage.turn or opening_now():
		return []
	return Tax.tax_ask()


## A town without a hero is offered one, once.
func hero_wanted() -> bool:
	return (
		Ui.view == "game" and not St.busy and not is_same(skipped, St.S) and St.S.get("started", false) and not St.S.has("opening")
		and not St.S.get("heroAsked") and not St.S.get("heroName") and not St.all_c().is_empty()
	)


## Asks before something that cannot be undone, and runs `then` only at a yes.
func ask(words: Dictionary, then: Callable) -> void:
	question = {title = C.bare(words.title), text = C.bare(words.text), yes = C.bare(words.yes), no = C.bare(words.no), then = then}
	since = Time.get_ticks_msec()
	_show_over()


# ---------- taps ----------

func _asked(what: String, with: Dictionary) -> void:
	if fights.on():
		sound.thumb(what, with)
	if (what == "steer" and not with.dir) or (what == "attack" and not with.held):
		return _let_go(what, with)
	if Trip.catching_up():
		return
	if stage.shown_over[0] == "ask":
		if not what in ["yes", "no", "phone_back", "away"] or late():
			return
		var then: Callable = question.then
		question = {}
		_show_over()
		if what == "yes":
			then.call()
		return
	# (The Skills panel over the test room: its taps are its own, not the battle's.)
	if stage.shown_over[0] == "paths":
		return Taps.go(self, what, with)
	if fights.on():
		return fights.asked(what, with)
	if stage.shown_over[0] == "notice" and Time.get_ticks_msec() - since < SOON + 200:
		return
	if rooms.on() and stage.shown_over[0] == "":
		return rooms.asked(what, with)
	Taps.go(self, what, with)


# A thumb lifted is always heard, whatever has come over the page since it came down.
func _let_go(what: String, with: Dictionary) -> void:
	if fights.on():
		fights.let_go(what)
	elif rooms.on():
		rooms.asked(what, with)
	elif streets:
		streets.push = Vector2.ZERO


## Every finger is let go of: something that is not the game's comes over it, and hears them from now on.
func let_all_go() -> void:
	_down.clear()
	if stage.page and stage.page.get("hands"):
		stage.page.hands.let_all_go()


## Whether this tap came too soon after what is on the screen now, and was meant for what was there before.
func late() -> bool:
	return Time.get_ticks_msec() - since < SOON or _twice


## The second of a double tap: it never pays, or answers.
func twice() -> bool:
	return _twice


func touched(e: InputEvent) -> void:
	# (Godot tells one tap as a finger's and as the mouse's. Only the one that happened counts: on a slow phone the
	# other can come so late that it would look like a second tap.)
	if e.device == InputEvent.DEVICE_ID_EMULATION:
		return
	var at := Vector2.INF
	if e is InputEventScreenTouch:
		_down[e.index] = e.pressed
		if not e.pressed:
			_down.erase(e.index)
		at = e.position if e.pressed else at
	elif e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT:
		if e.pressed:
			_down.mouse = true
		else:
			_down.erase("mouse")
		at = e.position if e.pressed else at
	if at != Vector2.INF:
		var now := Time.get_ticks_msec()
		_twice = now - _press_at < SOON and at.distance_to(_press) < NEAR * stage.get_window().content_scale_factor
		_press = at
		_press_at = now


# Hears every finger before the pages do: the last in the tree is asked first, and the views of a world
# (touch/fingers.gd) keep what they hear to themselves.
class Ear:
	extends Node
	var g: Node

	func _init(of: Node) -> void:
		g = of
		name = "Ear"

	func _input(e: InputEvent) -> void:
		g.touched(e)


# ---------- the town's clock ----------

## Time stands still: the phone is held upright, or the tax question is open.
func holds() -> bool:
	return stage.turn != null or (stage.shown_over[0] == "notice" and not fights.on() and not Trips.over_page())


func weather() -> String:
	var x := Weather.wx_now()
	return x.k + x.phase


func hours() -> bool:
	var broke := Defenses.check_break()
	return Lodge.hap_tick() or broke


func _process(dt: float) -> void:
	if St.closed:
		return
	if _catching():
		return
	_out(dt)
	# (Behind the start screen, which stands still: one page in a picture, and none from under a finger.)
	if _reads and streets and Ui.view == "lobby" and _hands_off():
		_reads = stage.read_ahead()
	if _owed and _hands_off():
		anew()
	if not streets and Ui.view == "game" and Ui.tab == "town" and stage.shown[0] == "town" and Prefs.SET.get("anim", true):
		_walk += dt
		if _walk > 1.0 / 30:
			var where: Dictionary = Map.stroll(_walk)
			_walk = 0
			if stage.page.has_method("folk_at"):
				stage.page.folk_at(where)
	_second -= dt
	if _second <= 0:
		_second = 1.0
		Clock.world_now()
		# (Not behind a battle's report either.)
		if not St.busy and F.R == null and not stage.turn and Portal.skip_days():
			hours()
			draw()
		elif stage.shown_over[0] != "notice" and tax_due():
			_show_over()
	_next -= dt
	if _next <= 0:
		_next = TICK
		tick()


## Every half minute: the hours that have gone by, and the page again if anything on it changed.
func tick() -> void:
	Clock.world_now()
	if Trip.watching() and St.busy:
		# (In the field with a party on a trip, the town's hours go on.)
		St.busy = false
		hours()
		St.busy = true
	if St.busy:
		return
	if hours() or Ui.tab == "wild" or weather() != _weather or Ui.view == "lobby" or stage.shown[0] == "town":
		# (Never from under a finger: it waits until that lifts, or for the next half minute.)
		if _hands_off() or (_owed and not Pick.is_open()):
			anew()
		else:
			_owed = true


# No finger is down, and no list is open to choose from.
func _hands_off() -> bool:
	return _down.is_empty() and not Pick.is_open()


func anew() -> void:
	_owed = false
	_weather = weather()
	draw()
	RaidDefense.maybe_defend()


## How long a party in the Mist may take of this picture, in milliseconds (0: until it is up with the clock). Only after
## a jump in time are there too many steps for one picture.
func catch() -> float:
	var m: Dictionary = Trip.trip().mist
	var behind: float = m.get("owed", 0.0) + maxf(0, Clock.world_now() - m.at) / 1000 / Clock.SPEED
	return CATCH if behind > BEHIND else 0.0


# After a jump in time a party in the Mist has hundreds of steps to do: a little in each picture, and until it has
# caught up the player waits. (So does a town's defense that is on.)
func _catching() -> bool:
	if Trip.catching_up() and not Trip.watching() and not stage.turn:
		Trip.trip_tick(CATCH)
		if not Trip.catching_up():
			draw()
	var on := Trip.catching_up()
	if on and not _wait:
		_wait = Control.new()
		_wait.mouse_filter = Control.MOUSE_FILTER_STOP
		stage.add_child(_wait)
		_wait.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		var says := K.panel("glass", K.words("🌀 " + C.t("trip.catchup"), {size = 14, wrap = false}), [16, 8])
		_wait.add_child(says)
		says.set_anchors_and_offsets_preset(Control.PRESET_CENTER, Control.PRESET_MODE_MINSIZE)
	elif _wait and not on:
		_wait.queue_free()
		_wait = null
	return on


## A party out in the Mist goes on while the player is in town, a little in every picture; what the town shows of them
## is kept up to date.
func _out(dt: float) -> void:
	if not Trip.trip() or Trip.watching() or stage.turn:
		return
	var all := St.all_c().size()
	Trip.trip_tick(catch())
	_chip_in -= dt
	if not Trip.trip() or all != St.all_c().size():
		draw()
	elif _chip_in <= 0 and not St.busy and _down.is_empty():
		_chip_in = 1.0
		var now := str(Trips.chip({}))
		if now != _chip or stage.shown_over[0] in ["notice", "find"]:
			_chip = now
			_show_page()
			_show_over()


func _home() -> void:
	draw.call_deferred()


func _notification(what: int) -> void:
	# (Android may end a game that is out of sight without another word: also saved when only the focus goes.)
	if what in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_FOCUS_OUT, NOTIFICATION_WM_CLOSE_REQUEST]:
		put_away()


## The world only moves while the game is in view: put away, it stops, and the save keeps when.
func put_away() -> void:
	if not St.S:
		return
	Clock.clock_pause()
	if St.S.get("started") and (not St.busy or Trip.trip() or Road.under_way()):
		St.save()


# ---------- a phone that will not save ----------

func _warning(reason: Variant) -> void:
	_reason = reason if reason else ""
	_warn_show.call_deferred()


func _unwritten(names: Variant) -> void:
	_names = names if names else ""
	_warn_show.call_deferred()


func _warn_show() -> void:
	var why := "death" if _names else _reason
	if not why:
		return stage.put_notice(null)
	var parts: Array = [K.words(C.bare((C.tm if why == "start" else C.t).call("save.warning." + why, {name = _names})), {size = 13})]
	if why in ["write", "backup", "none", "death"]:
		parts.append(K.button(C.t("save.again" if _names else "save.retry"), func() -> void: St.save(), {kind = "btn", wide = 110, wrap = false}))
	stage.put_notice(K.panel("glass", K.row(parts, 8), 8))
