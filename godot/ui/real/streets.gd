# The town you walk: Stonebridge in 3D with the player's champion in it (js/townwalk*.js, square3d.js, nearby.js,
# callbox.js, doorstopview.js). It moves them by the stick or along the way of a tap, keeps the crowd going,
# and says what pages/street.gd shows. game.gd owns it: show_town(), state(), tapped().
extends Node3D

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Prefs := preload("res://ui/real/prefs.gd")
const Map := preload("res://ui/real/map.gd")
const Trips := preload("res://ui/real/trips.gd")
const Taps := preload("res://ui/real/taps.gd")
const Ways := preload("res://ui/real/ways.gd")
const Strollers := preload("res://ui/real/strollers.gd")
const Chat := preload("res://ui/real/chat.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Acts := preload("res://rules/town/acts.gd")
const Keepers := preload("res://rules/town/keepers.gd")
const Moments := preload("res://rules/town/moments.gd")
const Looks := preload("res://rules/town/townlooks.gd")
const Places := preload("res://rules/town/townplaces.gd")
const Units := preload("res://rules/town/units.gd")
const Weather := preload("res://rules/town/weather.gd")
const Roads := preload("res://ui/real/roads.gd")
const Wild := preload("res://rules/town/wildgate.gd")

const VOICES := 2.5  # your champion hears people talk this near
const SPEED := 4.5  # units a second
const AHEAD := {ms = 2500, at_once = 6}  # behind the start screen: so long at most for the battles' shaders, so many in a picture
const FIRST := {far = 60, step = 12}  # where draw_once() looks: metres from the middle, and from look to look
const START := Vector2(0, 11)  # just south of the fountain
const REACH := 2.6  # how near a place's front must be for its button to show
const KEY_REACH := 4.0  # and for the keyboard's Enter
const NAMED := 17.0  # names show over places this near
const EDGE := 58.0  # the town's edge, where the gates are
const NOTE := 10.0  # seconds a line with nothing to tap stays
const CALL := {near = 4.5, again = 240.0, gap = 14.0, next = 3.0}
const POP := 2.5  # seconds a little picture stays over someone's head
const PASSING := 9.0  # people this near may say something
# The town is built in metres (a bench is 1.9 long and 1 high), and its people were made 1.3 tall. In the streets they
# stand as tall as people do (the owner, 26 December 2026: a champion in proportion to the bench).
const GROWN := Folk.GROWN
const OVERHEAD := 1.5 * GROWN  # where a name stands

var g: Node  # game.gd
var away := false  # a battle has the screen
var town := Town.new()
var ways: Ways
var crowd: Strollers
var hero: Figure
var you := {}  # the champion the player walks as
var at := START
var path: Array[Vector2] = []
var _search: Ways.Search  # the way being looked for
var yaw := PI
var push := Vector2.ZERO  # the stick's way
var sel := {}  # where they are going, or stand: { p: a place }, { man: a name } or { mark, door, name }
var arrive := false
var guided := false
var guide := false  # the list of places is open
var nearest := false
var marks := false
var picking := false  # the list of whom to walk as is open
var talk := {}
var panel := {}
var note := ""  # a line that goes by itself
var gate := -1
var near := {}
var call := {}
var places: Array[Dictionary] = []

var _t := 0.0
var _note_left := 0.0
var _call_end := 0.0
var _call_next := CALL.next
var _called := {}
var _quiet := {}
var _pops := {}  # little pictures over the heads of who talks: name: { s, until }
var _said := []  # what people nearby are saying: { man, say, until }
var _say_next := 2.5
var _ambient_in := 3.0  # seconds to the next birds, crickets or voices
var _works := []  # what was last shown of it (_show_works)
var _built := ""
var _who := ""
var _drawn := ""
var _look := 0.0
var _second := 0.0
var _stuck := false
var _baker := Vector2.INF
var _baker_heard := false
var _see := ""  # a place to talk at as soon as they are there
var _stale := false  # the page has to be drawn again


func _init(of: Node) -> void:
	g = of
	name = "Streets"


func _ready() -> void:
	town.zoom = Lens.ZOOM[2]
	add_child(town)
	ways = Ways.new()
	crowd = Strollers.new(ways)
	town.look = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
	show_town(false)


# ---------- shown, or not ----------

func show_town(on: bool) -> void:
	if away:
		on = false
	if on == visible and is_processing() == on:
		return
	visible = on
	set_process(on)
	get_viewport().disable_3d = not on
	if on:
		_called.clear()
		_call_next = _t + CALL.next
		look_round()
	else:
		push = Vector2.ZERO
		call = {}


## Draws all of the town once, behind the start screen. A phone makes ready what it draws the first time it draws it,
## and stood still a moment at every new corner (the owner's phone, 26 December 2026).
func draw_once() -> void:
	visible = true
	get_viewport().disable_3d = false
	town.camera.make_current()
	town.zoom = Lens.ZOOM[1]
	for x in range(-FIRST.far, FIRST.far + 1, FIRST.step):
		for z in range(-FIRST.far, FIRST.far + 1, FIRST.step):
			if g.fights.on() or g.rooms.on():
				break
			if town.ground.is_open(x, z):
				town.follow(x, z, 0)
				await get_tree().process_frame
	await _battles_ready()
	town.zoom = Lens.ZOOM[2]
	town.look = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
	show_town(false)


# What the battles and rooms are painted with is made ready by the town while it stands still (Beforehand). Whoever
# walks straight to the portal gave it no such moment, and the first battle stood still for it: so as much of it as
# AHEAD.ms allow is done here, behind the start screen, several at once. (A phone that kept them from the last time
# is through in a few pictures.)
func _battles_ready() -> void:
	visible = false  # (not drawn meanwhile: Beforehand goes on with every picture then)
	var more: Array[Node] = []
	for i: int in AHEAD.at_once - 1:
		more.append(Beforehand.new(town))
		town.add_child(more[-1])
	var to: int = Time.get_ticks_msec() + AHEAD.ms
	while not Beforehand.done() and Time.get_ticks_msec() < to and not (g.fights.on() or g.rooms.on()):
		await get_tree().process_frame
	# (At once, not at the end of this picture: one that went on meanwhile would take a shader along that is never drawn.)
	for one in more:
		if is_instance_valid(one) and not one.is_queued_for_deletion():
			one.free()
	visible = true


## A battle is on: nothing here is drawn, and the light (which every 3D view shares) is the battle's. Afterwards it
## is the town's again.
func make_room(battle: bool) -> void:
	away = battle
	var light := town.light
	var sky: WorldEnvironment = light.get_child(0)
	if battle:
		show_town(false)
		light.shadows = false
		sky.environment = null
		return
	sky.environment = light.env
	light.shadows = true
	RenderingServer.global_shader_parameter_set("shade_map", light._view.get_texture())
	town.hour(town.phase)
	town.camera.make_current()


## The page over the town (pages/street.gd).
func state() -> Dictionary:
	look_round()
	var wx: Dictionary = Weather.wx_now().w
	var out := {hud = Map.stores(), bar = {weather = "%s %s" % [wx.e, wx.n]}}
	if talk:
		out.talk = talk
	elif guide:
		out.guide = {near = nearest, open = marks, marks = landmarks().map(func(l: Array) -> Dictionary: return C.tap(C.t(l[0]), "landmark", {k = l[0]})), places = Chat.places(places, at, nearest)}
	elif picking:
		out.panel = {parts = walkers()}
	elif guided and path:
		var tap := C.tap(C.t("walk.stop"), "stop").merged({kind = "go"})
		out.panel = {parts = [C.words(C.t("walk.heading", {name = sel.get("name", "")}) + "<br>" + C.t("walk.time", {seconds = seconds()})), {k = "go", list = [tap]}]}
	elif panel:
		out.panel = panel
	elif gate >= 0 and Roads.leads(gate):
		out.panel = Chat.panel(C.t("sbm.gate.%d" % gate), [C.tap(C.t("field.road.set"), "road").merged({kind = "go"})])
	elif gate >= 0:
		out.panel = Chat.panel(C.t("walk.barred", {gate = C.t("sbm.gate.%d" % gate)}), [C.tap(C.t("walk.guild"), "visit", {k = "wild"}).merged({kind = "go"})])
	elif note:
		out.panel = {parts = [C.words(note)]}
	if near and not talk:
		out.near = {t = near.verb, sign = near.sign, talk = near.person, name = near.name}
	if call:
		out.call = call
	Trips.chip(out)
	_drawn = str([talk.get("line"), guide, nearest, marks, picking, panel, note, gate, out.get("near"), call.get("words"), seconds() if guided and path else 0])
	_stale = false
	return out


func landmarks() -> Array:
	var out := Map.landmarks()
	if nearest:
		out.sort_custom(func(a: Array, b: Array) -> bool: return at.distance_to(Vector2(a[1][0], a[1][1])) < at.distance_to(Vector2(b[1][0], b[1][1])))
	return out


func walkers() -> Array:
	var all := St.all_c()
	var home := all.filter(func(c: Dictionary) -> bool: return not Wild.is_out(c.name))
	return [
		C.words("<b>%s</b>" % C.t("walk.pick")),
		C.cards(
			(home if home else all).map(
				func(c: Dictionary) -> Dictionary: return {c = C.who(c), t = c.name, stars = int(c.star), what = "who", with = {k = c.name}, on = is_same(c, you)}
			),
			84
		)
	]


# The page again, when what it says has changed. (Never from under a finger on one of its buttons.)
func _again() -> void:
	if g.stage.shown[0] != "street":
		return
	var page: Control = g.stage.page
	if page.hands and page.hands.down.values().any(func(f: Dictionary) -> bool: return f.kind != "stick" and f.kind != "world"):
		_stale = true
		return
	g.stage.show_page("street", state(), true)


# ---------- what is there ----------

# Looks whether the town was built on, who is out, and as whom the player walks.
func look_round() -> void:
	var S: Dictionary = St.S
	var built := str(S.plots.map(func(p: Variant) -> Variant: return [p.k, p.l, p.hp <= 0] if p else 0), S.lodge.hp <= 0)
	if built != _built:
		_built = built
		ways.standing(S.plots)
		crowd.make_room()
		_find_places()
		var spots := Places.place_spots(S.plots)
		town.lots.show_lots(range(S.plots.size()).map(func(i: int) -> String:
			var p: Variant = S.plots[i]
			return "empty" if p == null else "bare" if spots[str(i)].has("m") else "wreck" if p.hp <= 0 else p.k as String
		))
		town.air.forge_lit = S.plots.any(func(p: Variant) -> bool: return p != null and p.hp > 0 and p.k in ["smithy", "forge"])
	var wx := Weather.wx_now()
	var late: bool = wx.h >= 23 or wx.h < 5
	if [wx.phase, wx.k, late] != [town.phase, town.weather, town.late]:
		town.hour(wx.phase, wx.k, late)
		_stale = true  # (the page names the weather)
	crowd.phase = wx.phase
	_show_works()
	var all := St.all_c()
	if all.is_empty():
		you = {}
		return
	var free := Units.free_champions()
	if you.is_empty() or not J.has(all, you) or not J.has(free if free else all, you) or (Wild.is_out(you.name) and all.any(func(c: Dictionary) -> bool: return not Wild.is_out(c.name))):
		_first(all, free)
	_dress()
	crowd.gather(you)
	if crowd.talking and crowd.find(crowd.talking) == null:
		stop()


# What the town built or celebrates on the square, who lives in the Inn Quarter, and what lies in ruins.
func _show_works() -> void:
	var now := [Looks.built(), Looks.fronts(), Looks.dark()]
	if now != _works:
		_works = now
		town.show_works.callv(now)


# Someone who is in town, if anyone is: the party may be out in the Mist.
func _first(all: Array, free: Array) -> void:
	var home := all.filter(func(c: Dictionary) -> bool: return not Wild.is_out(c.name))
	if not home:
		home = free if free else all
	you = home[0]
	for c: Dictionary in home:
		if c.name == St.S.get("walker", ""):
			you = c
	stand(START)
	say(C.t("walk.start", {name = you.name}))


# The figure they are seen as, made again when they look otherwise.
func _dress() -> void:
	var now := JSON.stringify([you.name, you.role, you.get("cls"), you.get("look"), you.get("eq"), you.get("skin"), you.star])
	if now == _who:
		return
	_who = now
	if hero:
		hero.queue_free()
	hero = Figure.new()
	add_child(hero)
	hero.scale = Vector3.ONE * GROWN
	hero.setup(you, Models.rigs())
	var ring := Shapes.new()
	var p := PackedVector3Array()
	var n := PackedVector3Array()
	var t := PackedInt32Array()
	for i in 25:
		var v := Vector3(cos(TAU * i / 24), 0, sin(TAU * i / 24))
		p.append_array([v * 0.26, v * 0.33])
		n.append_array([Vector3.UP, Vector3.UP])
		if i:
			t.append_array([i * 2, i * 2 - 1, i * 2 - 2, i * 2, i * 2 + 1, i * 2 - 1])
	ring.add([p, n, t], Color.WHITE)
	var gold := Paint.light(Color("ffd34d"))
	var paint := Paint.make({plain = true, through = true, both = true, tint = Vector4(gold.x, gold.y, gold.z, 0.8)})
	town.thing(ring.mesh(), paint, Transform3D.IDENTITY, false, hero).position.y = 0.02


static func _box(m: Array, b: Array) -> AABB:
	var move := Transform3D(Vector3(m[0], m[1], m[2]), Vector3(m[3], m[4], m[5]), Vector3(m[6], m[7], m[8]), Vector3(m[9], m[10], m[11]))
	return move * AABB(Vector3(b[0], b[1], b[2]), Vector3(b[3] - b[0], b[4] - b[1], b[5] - b[2]))


# Every place one can walk up to: { key, name, sign, q or prop, model, door, box, tag: the words over it }.
func _find_places() -> void:
	places.clear()
	var spots := Places.place_spots(St.S.plots)
	for q: Dictionary in Places.places():
		var spot: Dictionary = spots.get(q.key, {})
		if spot.is_empty():
			continue
		var p := {key = q.key, q = q, sign = "🔨" if q.get("empty") else "🌀" if q.key == "portal" else "🚪"}
		var b: Variant = q.get("p")
		var short: String = C.t("sq.lot") if q.get("empty") else "%s %s · %s" % [D.BLD[b.k].e, D.BLD[b.k].n, C.n(b.l)] if b else C.t("sq.place." + q.key)
		p.name = q.n if b else short
		p.tag = C.t("sq.wrecked", {name = D.BLD[b.k].n if b else C.t("map.lodge")}) if (b and b.hp <= 0) or (q.key == "lodge" and St.S.lodge.hp <= 0) else short
		if spot.has("m"):
			p.model = spot.model
			p.box = _box(spot.m, D.PLACES.models[spot.model].box)
		elif spot.has("lot"):
			var l: Array = spot.lot
			var high := 1.6 if b == null else 2.2 if b.hp <= 0 else 6.0
			var y := town.ground.height(l[0], l[1])
			p.box = Transform3D(Basis(Vector3.UP, l[2]), Vector3(l[0], y, l[1])) * AABB(Vector3(-l[3] / 2, 0, -l[4] / 2), Vector3(l[3], high, l[4]))
		else:
			var y := town.ground.height(spot.at[0], spot.at[1])
			p.box = AABB(Vector3(spot.at[0] - 1.5, y, spot.at[1] - 1.5), Vector3(3, 3, 3))
		var d := Places.place_door(spot)
		p.door = Vector2(d.x, d.z)
		p.mid = Vector2(p.box.get_center().x, p.box.get_center().z)
		places.append(p)
	crowd.stalls = []
	var count := {}
	for o: Dictionary in Places.props():
		count[o.k] = count.get(o.k, 0) + 1
		var p := {key = "prop-" + o.k, prop = o.k, sign = Places.PROPS[o.k].e, name = o.n, door = Vector2(o.x, o.z), box = _box(o.m, D.PLACES.models[o.model].box), nth = count[o.k]}
		p.mid = Vector2(p.box.get_center().x, p.box.get_center().z)
		places.append(p)
		if Places.STALLS.has(o.k):
			crowd.stalls.append([p.door, p.mid, o.k])


# ---------- going somewhere ----------

func stand(where: Vector2) -> void:
	at = where
	path = []
	_search = null
	arrive = false
	guided = false
	_stuck = false


## Stops where they are, and closes what is open.
func stop() -> void:
	stand(at)
	sel = {}
	talk = {}
	panel = {}
	note = ""
	guide = false
	picking = false
	crowd.talking = null
	_again()


func say(line: String) -> void:
	note = line
	_note_left = NOTE


func _to(door: Vector2, with_words: bool) -> void:
	guide = false
	picking = false
	talk = {}
	panel = {}
	note = ""
	guided = with_words
	arrive = true
	_stuck = false
	path = []
	_search = ways.find(at, door, true)
	_again()


func go_to(p: Dictionary, with_words := false) -> void:
	sel = {p = p, door = p.door, name = p.name}
	crowd.talking = null
	_to(p.door, with_words)


## A landmark of the map or the list ("sbm.square").
func lead_to(key: String) -> void:
	for l: Array in Map.landmarks():
		if l[0] == key:
			var door := Vector2(l[1][0], l[1][1])
			sel = {mark = key, door = door, name = C.t(key)}
			crowd.talking = null
			_to(door, true)


func meet(name: String) -> void:
	var m: Variant = crowd.find(name)
	if m == null:
		return
	sel = {man = name, name = name}
	crowd.talking = name
	crowd.you = at
	var far := at.distance_to(m.at)
	_to(at if far < 1.3 else m.at + (at - m.at) * (0.95 / far), false)


## Stands them at a place's door, to talk with whoever keeps it.
func see(key: String) -> void:
	stop()
	for p in places:
		if p.key == key:
			stand(p.door)
			town.look = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
			_see = key


# At the place, or whoever, they were going to.
func _there() -> void:
	if not arrive:
		return
	arrive = false
	guided = false
	path = []
	_stale = true
	if sel.has("door") and at.distance_to(sel.door) > 1.3:
		sel = {}
		return say(C.t("walk.noPath"))
	if sel.has("mark"):
		if not sel.mark.begins_with("sbm.gate."):
			say(C.t("walk.reached", {name = sel.name}))
		sel = {}
		return
	var to: Vector2
	var out: Dictionary
	if sel.has("man"):
		var m: Variant = crowd.find(sel.man)
		if m == null:
			sel = {}
			return
		to = m.at
		out = {talk = Chat.hello(m, you)}
	else:
		to = sel.p.mid
		out = Chat.place(sel.p, you)
	if to.distance_to(at) > 0.01:
		yaw = atan2(to.x - at.x, to.y - at.y)
	speak(out)


func speak(out: Dictionary) -> void:
	talk = out.get("talk", {})
	panel = out.get("panel", {}) if out.has("panel") else {parts = out.parts} if out.has("parts") else {}
	if talk:
		_said.clear()
	_stale = true


func seconds() -> int:
	var far := 0.0
	var from := at
	for p in path:
		far += from.distance_to(p)
		from = p
	return maxi(1, ceili(far / SPEED))


# ---------- every picture ----------

func _process(dt: float) -> void:
	if you.is_empty() or not hero:
		return
	dt = minf(dt, 0.05)
	var mine: bool = g.stage.shown[0] == "street"
	var quiet: bool = not mine or g.stage.shown_over[0] != "" or g.stage.turn != null
	var was := at
	ways.look()
	if not quiet:
		_t += dt
		_walk(dt)
	var moves := at.distance_to(was) > 1e-4
	if moves:
		yaw = atan2(at.x - was.x, at.y - was.y)
	if mine or not quiet:
		crowd.you = at
	crowd.step(dt)
	hero.position = Vector3(at.x, town.ground.height(at.x, at.y), at.y)
	hero.face(yaw, dt)
	hero.pace("run" if moves else "idle")
	hero.move(dt)
	var people: Array = crowd.shown()
	_doorstop(people, quiet)
	town.folk.show_people(people)
	town.follow(at.x, at.y, dt)
	if not mine:
		return
	if not quiet:
		_timers(dt)
	_ambient(people, dt)
	_names()
	if _stale or _drawn != _now():
		_again()


# Voices nearby, birds by day and crickets by night.
func _ambient(people: Array, dt: float) -> void:
	_ambient_in -= dt
	if _ambient_in > 0:
		return
	_ambient_in = 7 + 3 * sin(_t)
	if people.any(func(p: Dictionary) -> bool: return at.distance_to(Vector2(p.x, p.z)) < VOICES):
		g.sound.play("murmur")
	elif not town.weather in ["storm", "rain", "snow"]:
		g.sound.play("crickets" if town.phase == "night" else "birds")


func _now() -> String:
	var n: Variant = {t = near.verb, sign = near.sign, talk = near.person, name = near.name} if near and not talk else null
	return str([talk.get("line"), guide, nearest, marks, picking, panel, note, gate, n, call.get("words"), seconds() if guided and path else 0])


func _walk(dt: float) -> void:
	if push:
		path = []
		_search = null
		arrive = false
		guided = false
		if sel or guide or picking or talk or panel:
			sel = {}
			talk = {}
			panel = {}
			note = ""
			guide = false
			picking = false
			crowd.talking = null
		at = ways.steer(at, push.rotated(-town.turn) * SPEED * dt)
		return
	if _search:
		if not _search.done:
			return
		path = _search.way
		_search = null
		if path.is_empty():
			return _there()
	if path.is_empty():
		return
	while path and at.distance_to(path[0]) < 0.12:
		path.pop_front()
	if path.is_empty():
		return _there()
	var far := at.distance_to(path[0])
	var on := ways.walk(at, (path[0] - at) * minf(far, SPEED * dt) / far)
	if on.distance_to(at) < 1e-4:
		# (Stopped short: looks for a way again from here, once.)
		var goal: Vector2 = path[-1]
		path = []
		if _stuck:
			_there()
		else:
			_search = ways.find(at, goal, true)
		_stuck = true
	else:
		_stuck = false
	at = on


func _timers(dt: float) -> void:
	_second -= dt
	if _second <= 0:
		_second = 1.0
		look_round()
	_look -= dt
	if _look <= 0:
		_look = 0.15
		var n := nearby(REACH)
		near = {} if n and _open(n) else n
		var bearing := fposmod(rad_to_deg(atan2(at.x, -at.y)), 360)
		gate = -1
		if at.length() > EDGE - 1.6 and path.is_empty():
			for deg: int in Map.STREETS:
				if absf(angle_difference(deg_to_rad(bearing), deg_to_rad(deg))) < deg_to_rad(2.3):
					gate = deg
	if note:
		_note_left -= dt
		if _note_left <= 0:
			note = ""
	if _see and not sel:
		var key := _see
		_see = ""
		for p in places:
			if p.key == key:
				go_to(p)
	_calls()


## What is nearest within reach: { key, name, sign, verb, person, at, wide, p or man }, or {}.
func nearby(reach: float) -> Dictionary:
	var best := {}
	for p in places:
		var far: float = p.door.distance_to(at)
		var spot: Vector2 = p.door
		var keeper := Chat.keeper_of(p)
		# (The Enchanter stands some way from his door: beside him he answers as well.)
		if keeper.has("stand") and at.distance_to(Vector2(keeper.stand[0], keeper.stand[1])) < far:
			spot = Vector2(keeper.stand[0], keeper.stand[1])
			far = at.distance_to(spot)
		if far >= reach:
			continue
		reach = far
		var person := not keeper.is_empty()
		var q: Dictionary = p.get("q", {})
		var verb := "near.talk" if person else "near.look" if p.has("prop") else "near.build" if q.get("empty") else "near.enter"
		best = {name = p.name, sign = "💬" if person else p.sign, verb = C.t(verb), person = person, at = spot, wide = 1.0 if spot == p.door else 0.5, p = p}
	for m in crowd.men:
		var far: float = m.at.distance_to(at)
		if far < reach:
			reach = far
			best = {name = m.c.name, sign = "💬", verb = C.t("near.talk"), person = true, at = m.at, wide = 0.5, man = m.c.name}
	return best


# Whether what the thing says is already open.
func _open(n: Dictionary) -> bool:
	return sel.get("man", "") == n.man if n.has("man") else sel.has("p") and is_same(sel.p, n.p)


func use(n: Dictionary) -> void:
	if n.has("man"):
		meet(n.man)
	elif n:
		go_to(n.p)


# ---------- names, words over heads, the way ----------

func _screen(x: float, up: float, z: float) -> Vector2:
	return town.camera.unproject_position(Vector3(x, town.ground.height(x, z) + up, z)) - g.stage.page.global_position


# Whether a spot on the ground lies before the camera (one behind it has no place on the screen).
func _ahead(p: Vector2) -> bool:
	return not town.camera.is_position_behind(Vector3(p.x, town.ground.height(p.x, p.y), p.y))


func _names() -> void:
	var page: Control = g.stage.page
	if not page.has_method("put_names"):
		return
	var heads := []
	var lit := ""
	if sel.has("man"):
		lit = sel.man
	elif sel.is_empty() and near.has("man"):
		lit = near.man
	var shop: Dictionary = Chat.keeper_of(sel.p if sel.has("p") else near.p if near.has("p") and sel.is_empty() else {prop = ""})
	var where := {}
	for m in crowd.men:
		var id: String = m.c.name
		if not town.folk.shows(id) or not town.folk.figure(id).visible:
			continue
		var p := _screen(m.at.x, OVERHEAD, m.at.y)
		where[id] = p
		heads.append({who = id, t = (m.c.get("crest", "") + " " if m.c.get("hero") else "") + id, post = Chat.post(m), x = p.x, y = p.y - 5, lit = id == lit, far = -1.0 if id == lit else m.at.distance_to(at)})
	for k: Dictionary in _keepers():
		if k.far < 40 and town.sees_body(Vector3(k.at.x, town.ground.height(k.at.x, k.at.y), k.at.y)):
			var p := _screen(k.at.x, OVERHEAD, k.at.y)
			var on: bool = shop and k.k == shop.at
			heads.append({t = k.name, post = k.post, x = p.x, y = p.y - 5, lit = on, far = -1.0 if on else k.far})
	heads.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.far < b.far)
	heads.resize(mini(heads.size(), 6 if page.size.y < 420 else 10))
	var me := _screen(at.x, OVERHEAD, at.y)
	heads.push_front({t = you.name, x = me.x, y = me.y - 5, you = true})
	for h in heads:
		var pop: Dictionary = _pops.get(h.who if h.has("who") else you.name if h.get("you") else "", {})
		if pop and _t < pop.until:
			h.pop = pop.s
			h.grown = 0.6 + 0.4 * minf(1, (POP - pop.until + _t) / 0.15)
	var doors := places.filter(func(p: Dictionary) -> bool: return p.has("tag") and p.mid.distance_to(at) < NAMED)
	doors.sort_custom(func(a: Dictionary, b: Dictionary) -> bool: return a.door.distance_to(at) < b.door.distance_to(at))
	for p: Dictionary in doors:
		var top := Vector3(p.mid.x, p.box.end.y + (0.9 if p.has("model") else 0.6), p.mid.y)
		if not town.camera.is_position_behind(top):
			var s := town.camera.unproject_position(top) - page.global_position
			heads.append({t = p.tag, x = s.x, y = s.y + 10, door = true})
	_pass(where, heads, page.size.y)
	page.put_names(heads, _marks())


func _keepers() -> Array:
	var out := []
	var hour: float = Weather.wx_now().h
	for k: Dictionary in town.data.keepers:
		var is_a: Dictionary = Keepers.KEEPERS.filter(func(o: Dictionary) -> bool: return o.get("model", "") == (k.model if k.model else ""))[0]
		if not Keepers.is_there(is_a, hour):
			continue
		var spot := Vector2(k.at[0], k.at[2])
		out.append(Chat.called(is_a).merged({t = "", at = spot, far = spot.distance_to(at), k = is_a.at}))
	if _baker != Vector2.INF:
		out.append(Chat.called(Keepers.BAKER).merged({t = "", at = _baker, far = _baker.distance_to(at), k = "baker"}))
	return out


# People close by say a line now and then.
func _pass(where: Dictionary, heads: Array, high: float) -> void:
	_said = _said.filter(func(s: Dictionary) -> bool: return _t < s.until and where.has(s.man) and sel.get("man", "") != s.man)
	if not talk and _t > _say_next and _said.size() < (2 if high < 420 else 3):
		_say_next = _t + 0.4
		var may: Array = crowd.men.filter(func(m: Dictionary) -> bool: return m.at.distance_to(at) < PASSING and where.has(m.c.name) and _t >= _quiet.get(m.c.name, 0.0))
		if may:
			var m: Dictionary = may.pick_random()
			var line := Chat.passing(m)
			if not _said.any(func(s: Dictionary) -> bool: return s.say == line):
				_said.append({man = m.c.name, say = line, until = _t + 3 + line.length() * 0.05})
				_quiet[m.c.name] = _t + 16 + randf() * 10
				_say_next = _t + 1.2 + randf() * 2
	for s: Dictionary in _said:
		heads.append({say = s.say, x = where[s.man].x, y = where[s.man].y - 34})


# The way ahead on the ground, and the ring round what is near.
func _marks() -> Dictionary:
	var out := {}
	if arrive and path and sel.has("door"):
		var way := []
		var goal: Vector2 = path[-1]
		if goal.distance_to(at) < 15 and _ahead(goal):
			out.goal = _screen(goal.x, 0.16, goal.y)
		var gap := 1.25
		for i in range(path.size() - 2, -2, -1):
			var to: Vector2 = at if i < 0 else path[i]
			var far := to.distance_to(goal)
			while gap < far:
				var p := goal.lerp(to, gap / far)
				var d := p.distance_to(at)
				var ahead := p + (goal - to) / far * 0.3
				if d >= 1.1 and d <= 15 and _ahead(p) and _ahead(ahead):
					var a := _screen(p.x, 0.12, p.y)
					way.append([a, (_screen(ahead.x, 0.12, ahead.y) - a).normalized()])
				gap += 1.25
			gap -= far
			goal = to
		out.way = way
	if near and not talk:
		var c := _screen(near.at.x, 0, near.at.y)
		out.ring = [c, maxf(10, c.distance_to(_screen(near.at.x + near.wide, 0, near.at.y)))]
		out.glow = 0.75 + 0.25 * sin(_t * 4.5) if Prefs.SET.get("anim", true) else 1.0
	return out


# ---------- someone speaks to you unasked ----------

func _calls() -> void:
	if talk or panel or guide or picking or sel or note:
		if sel.has("man"):
			_called[sel.man] = _t + CALL.again
		elif sel.has("p") and talk:
			_called["keeper " + Chat.keeper_of(sel.p).get("at", "")] = _t + CALL.again
		call = {}
		return
	if call:
		if _t > _call_end:
			call = {}
		return
	if _t < _call_next:
		return
	var best := {}
	var reach: float = CALL.near
	for m in crowd.men:
		var far: float = m.at.distance_to(at)
		if far < reach and _t >= _called.get(m.c.name, 0.0) and not _said.any(func(s: Dictionary) -> bool: return s.man == m.c.name):
			reach = far
			best = {id = m.c.name, c = C.who(m.c), name = m.c.name, words = Chat.calls(m.c, you)}
	for k: Dictionary in _keepers():
		if k.far >= reach or _t < _called.get("keeper " + k.k, 0.0):
			continue
		for p in places:
			var who := Chat.keeper_of(p)
			if who and who.at == k.k:
				reach = k.far
				best = {id = "keeper " + k.k, c = Chat.face(who), name = k.name if k.name else k.post, words = Chat.keeper_words(who, "says", p)}
	if best:
		best.words = C.bare(best.words)
		call = best
		_called[best.id] = _t + CALL.again
		_quiet[best.id] = _t + 12
		_call_end = _t + minf(9, 2.5 + best.words.length() * 0.065)
		_call_next = _t + CALL.gap


# On a morning after the bells Orrin the baker stands on the square, and speaks as you come up to him.
func _doorstop(people: Array, quiet: bool) -> void:
	var lines: Array = Moments.doorstop_lines()
	if _baker == Vector2.INF:
		if lines.is_empty():
			return
		var spot := Keepers.baker_spot()
		_baker = Vector2(spot[0], spot[1])
	var far := _baker.distance_to(at)
	if lines.is_empty() and talk.is_empty() and far > 12:
		_baker = Vector2.INF
		return
	people.append({id = "the baker", c = Chat.face(Keepers.BAKER).merged({eq = {}, plain = true}), x = _baker.x, z = _baker.y, moves = false, pose = "", face = [at.x, at.y], duty = ""})
	if far > 4:
		_baker_heard = false
	if quiet or lines.is_empty() or far > 3 or _baker_heard or talk or guide or picking:
		return
	_baker_heard = true
	stand(at)
	sel = {}
	speak(Chat.baker())


# ---------- taps ----------

func tapped(what: String, with: Dictionary) -> void:
	match what:
		"steer": push = with.dir
		"pinch": town.zoom = clampf(town.zoom / with.by, Lens.ZOOM[0], Lens.ZOOM[1])
		"lens": _lens(with.k)
		"tap": _on_world(with.at)
		"near":
			use(near)
		"key":
			if with.key == "Enter":
				if talk:
					return _next()
				use(nearby(KEY_REACH))
			elif with.key == "Escape":
				stop()
		"next": _next()
		"stop", "bye": stop()
		"bar": _bar(with.k)
		"nearest":
			nearest = not nearest
			_again()
		"marks":
			marks = not marks
			_again()
		"landmark": lead_to(with.k)
		"visit":
			for p in places:
				if p.key == with.k:
					return go_to(p, true)
		"who", "as": walk_as(with.k)
		"to": to_map(with.k)
		"wk": to_map(with.k, "openwk")
		"in": to_map(with.k, "inside")
		"lg": to_map("lodge", "openlg")
		"df": to_map("guard", "opendef")
		"ex": to_map("wild", "openwild")
		"contracts": to_map("wild", "contracts")
		"journal": Taps.open_journal(g, with.k)
		"road": Taps.open_road(g)
		"fed", "hold": pass
		_: _chat(what)


func _bar(k: String) -> void:
	match k:
		"weather": to_map("weather")
		"map":
			Ui.town = "map"
			Taps.keep_view()
			stop()
			g.draw()
		"places":
			var on := not guide
			stop()
			guide = on
			_again()
		"pick":
			picking = not picking
			guide = false
			_again()


func _lens(k: String) -> void:
	match k:
		"left": town.turn -= PI / 6
		"right": town.turn += PI / 6
		"out": town.zoom = minf(Lens.ZOOM[1], town.zoom + 0.22)
		"in": town.zoom = maxf(Lens.ZOOM[0], town.zoom - 0.22)
		"reset":
			town.turn = 0
			town.zoom = Lens.ZOOM[2]


## Closes what is open over the streets (the phone's own back button); false when nothing is.
func close() -> bool:
	if talk or panel or guide or picking or path:
		stop()
		return true
	return false


# The conversation's arrow: what they go on to say, or goodbye after the last.
func _next() -> void:
	if not talk.get("later"):
		return stop()
	var on := talk.duplicate()
	on.line = C.said(talk.later[0])
	on.note = ""
	on.later = talk.later.slice(1)
	talk = on
	if on.later.is_empty() and on.get("told"):
		on.told.call()
	_again()


func _chat(action: String) -> void:
	var m: Variant = crowd.find(sel.get("man", ""))
	if m == null or not action in ["chat", "plans", "feel", "meal", "recall", "askquest", "promise", "rumor"]:
		return
	var said: Dictionary = Acts.talk_to(Chat.seen, you, m.c, action, m.r)
	talk = Chat.answer(m.c, action, said)
	_pops = {m.c.name: {s = said.icon, until = _t + POP}, you.name: {s = "💬", until = _t + POP}}
	_again()


## Another champion is walked as: they take over where they stand, and who it was goes on with their day.
func walk_as(name: String) -> void:
	var c: Variant = St.champion(name)
	if c == null:
		return
	var m: Variant = crowd.find(name)
	var was := you
	var stood := at
	Acts.walk_as(c)
	you = c
	stop()
	if m != null:
		stand(m.at)
		crowd.men.erase(m)
	crowd.put_back(was, stood)
	_dress()
	crowd.gather(you)
	say(C.t("walk.youAre", {name = name}))
	_again()


## To the map with a place's panel open, or to one of the town's pages; closing it comes back here.
func to_map(key: String, act := "") -> void:
	stop()
	Ui.town = "map"
	Ui.tw_back = true
	Ui.msel = key
	Ui.bk = ""
	if act:
		return Taps.act(g, act)
	g.draw()


# A tap on the view: on someone, or on a place.
func _on_world(px: Vector2) -> void:
	var best := ""
	var near_by := 26.0
	for m in crowd.men:
		if not town.folk.shows(m.c.name) or not town.folk.figure(m.c.name).visible:
			continue
		var y := town.ground.height(m.at.x, m.at.y)
		var head := town.camera.unproject_position(Vector3(m.at.x, y + 1.5, m.at.y))
		var foot := town.camera.unproject_position(Vector3(m.at.x, y, m.at.y))
		var far := Geometry2D.get_closest_point_to_segment(px, head, foot).distance_to(px)
		if far < near_by:
			near_by = far
			best = m.c.name
	if best:
		return meet(best)
	var from := town.camera.project_ray_origin(px)
	var way := town.camera.project_ray_normal(px)
	var way_out := Roads.door()
	if Roads.on_foot() and at.distance_to(way_out) < 18 and AABB(Vector3(way_out.x - 2, -1, way_out.y), Vector3(4, 6, 3)).intersects_ray(from, way) != null:
		return lead_to("sbm.gate.%d" % Roads.gate())
	var on := {}
	var reach := INF
	for p in places:
		var hit: Variant = p.box.intersects_ray(from, way)
		if hit != null:
			# (Buildings before the square's small things, when a tap meets both.)
			var far: float = from.distance_to(hit) + (3 if p.has("prop") else 0)
			if far < reach:
				reach = far
				on = p
	if on:
		return go_to(on)
	stop()
