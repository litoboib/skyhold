# Inside a building (js/interior.js, interiorwalk.js, interiorbuild.js, the room's part of nearby.js): who is there and
# how they move about, what is picked, and furnishing. The view (scenes/rooms/room.gd) draws `room`, whose names are
# today's IN; the rules (rules/town/rooms.gd) say what stands where, the ways round it and what may be placed.
# game.gd owns it: enter(), on(), state(), asked(), leave().
extends Node3D

const C := preload("res://ui/real/tell.gd")
const Ui := preload("res://ui/real/ui.gd")
const Taps := preload("res://ui/real/taps.gd")
const Chat := preload("res://ui/real/chat.gd")
const Say := preload("res://ui/real/roomsay.gd")
const Screen := preload("res://ui/screen.gd")
const D := preload("res://rules/town/data.gd")
const J := preload("res://rules/town/js.gd")
const St := preload("res://rules/town/state.gd")
const Acts := preload("res://rules/town/acts.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Rules := preload("res://rules/town/rooms.gd")
const Wander := preload("res://rules/town/wander.gd")
const Weather := preload("res://rules/town/weather.gd")

const REACH := 70.0  # how near something must be for its button to show
const KEY_REACH := 110.0  # and for the keyboard's Enter
const LOOK := 0.15  # seconds between looks at what is near

var g: Node  # game.gd
var view: Room
var room := {}  # as the view reads it; empty: nobody is in a room
var key := ""  # the building: a plot's number, "lodge" or "guard"
var parts: Array = []  # what the panel says
var _dir := Vector2.ZERO  # the stick's way
var _arrive := false
var _seen := {}  # what this visit has seen of whoever was talked with (Acts.talk_to)
var _why := ""  # why a piece cannot stand there
var _near := {}
var _look := 0.0
var _taken := Vector2(60, 0)  # what the panel takes of the view: below, and at the right


func _init(of: Node) -> void:
	g = of
	name = "Rooms"


func _ready() -> void:
	set_process(false)


## Whether a room is what the screen shows.
func on() -> bool:
	return not room.is_empty()


# ---------- in and out ----------

func enter(to: String) -> void:
	var p: Variant = St.S.plots[int(to)] if to.is_valid_int() else null
	var k: String = p.k if p else to
	if not D.ROOMS.has(k) or St.busy or on():
		return
	key = to
	var props := Rules.room_props(key)
	var people := Rules.room_people(key)
	# You walk in as a champion who is inside, or else one with free time (or yourself).
	var free: Array = Wander.free_champs()
	var you: Variant = people[0].c if people else free[0] if free else null
	if you and people.is_empty():
		people.append({c = you, r = "visit"})
	var men: Array = []
	for i in people.size():
		var o: Dictionary = people[i]
		var m := _man(o.c, o.r, Rules.W / 2 + (i % 5) * 22 - 44, Rules.H - 30 - i / 5 * 24)
		var at := _furniture_for(m, props) if o.r != "visit" else []
		if at:
			# (They are already at work when you come in.)
			var q: Dictionary = at[i % at.size()]
			var s := _spot(q, true)
			m.atFurniture = q.n
			m.x = s.x
			m.y = s.y
		men.append(m)
	if not you:
		men.append(_man(null, "visit", Rules.W / 2, Rules.H - 30))
	men[0].mine = true
	room = {k = k, room = {props = props}, men = men, you = men[0], sel = null, tap = null, build = false, bsel = null, pick = "", t = 0.0}
	_dir = Vector2.ZERO
	_arrive = false
	_seen = {}
	_near = {}
	_why = ""
	parts = [C.words(C.t("in.start", {name = you.name}) if you else C.t("in.alone"))]
	if g.streets:
		g.streets.make_room(true)
	view = Room.new()
	add_child(view)
	for c in view.get_children():
		if c is CanvasLayer:
			c.layer = -1  # (under the page's buttons)
	view.show_room(room, _rigs())
	view.camera.make_current()
	get_viewport().disable_3d = false
	set_process(true)


static func _rigs() -> Dictionary:
	return JSON.parse_string(FileAccess.get_file_as_string(Models.MADE + "town/town.json")).rigs


static func _man(c: Variant, r: String, x: float, y: float) -> Dictionary:
	return {c = c, r = r, x = x, y = y, path = [], wait = 0.5 + randf() * 2, atFurniture = "", mine = false, mv = false, pose = "", say = null}


## Out of the room, to where the player came from. (A battle that begins takes the light over by itself.)
func leave(battle := false) -> void:
	if not on():
		return
	set_process(false)
	room = {}
	parts = []
	view.queue_free()
	remove_child(view)
	view = null
	if g.streets and not battle:
		g.streets.make_room(false)
	St.save()


# ---------- the page ----------

## For pages/room.gd.
func state() -> Dictionary:
	var out := {name = _name(), build = room.build}
	if room.build:
		out.panel = {parts = _furnishing()}
	elif parts:
		out.panel = {parts = parts}
	if _near and not room.build and not _busy():
		out.near = {t = _near.verb, sign = _near.sign, talk = _near.person, name = _near.name}
	return out


func _name() -> String:
	if key.is_valid_int():
		return "%s %s" % [D.BLD[room.k].e, D.BLD[room.k].n]
	return "🏠 " + C.t("in.lodge") if key == "lodge" else "🛡️ " + C.t("map.guard")


# Whether the panel has something to tap: then the button for what is near waits.
func _busy() -> bool:
	return parts.any(func(p: Dictionary) -> bool: return p.k == "go")


func _again() -> void:
	if on() and g.stage.shown[0] == "room":
		g.stage.show_page("room", state(), true)


func _tell(to: Array) -> void:
	parts = to
	_again()


# ---------- walking ----------

# Where someone stands to use a piece. spread: somewhere along it.
static func _spot(q: Dictionary, spread := false) -> Vector2:
	var s := Rules.spot(q)
	return Vector2(s[0] + ((randf() - 0.5) * maxf(0, q.w - 24) if spread else 0.0), s[1])


func _go(m: Dictionary, to: Vector2) -> void:
	m.path = Rules.path(room.room.props, [m.x, m.y], [to.x, to.y])
	m.wait = 0.0


# The pieces someone heads for, by why they are here.
static func _furniture_for(m: Dictionary, props: Array) -> Array:
	var all := props.filter(func(q: Dictionary) -> bool: return true if q.get(m.r) else false)
	if m.r != "rest" or not m.c:
		return all
	var does: String = m.c.get("life", {}).get("activity", "")
	var words: Array = ["table"] if does == "Eating" else ["cot", "bed", "couch"] if does in ["Sleeping", "Resting"] else []
	var best := props.filter(func(q: Dictionary) -> bool: return words.any(func(w: String) -> bool: return q.n.to_lower().contains(w)))
	return best if best else all


func _wander(m: Dictionary) -> void:
	var at := _furniture_for(m, room.room.props)
	if at and randf() < 0.8:
		var q: Dictionary = at.pick_random()
		m.atFurniture = q.n
		return _go(m, _spot(q, true))
	m.atFurniture = ""
	for i in 20:
		var to := Vector2(30 + randf() * (Rules.W - 60), Rules.WALL + 20 + randf() * (Rules.H - Rules.WALL - 60))
		if not Rules.blocked(room.room.props, to.x, to.y):
			return _go(m, to)


# The held stick: straight on if it is clear, else sliding along whatever is in the way.
func _steer() -> void:
	if not _dir or room.build:
		return
	var you: Dictionary = room.you
	for d: Vector2 in [_dir, Vector2(signf(_dir.x), 0), Vector2(0, signf(_dir.y))]:
		if not d:
			continue
		for far: float in [24.0, 12.0]:
			var to: Vector2 = Vector2(you.x, you.y) + d * far
			if not Rules.blocked(room.room.props, to.x, to.y):
				you.path = [[to.x, to.y]]
				return _let_go()
	_let_go()


# Whoever walks on is done with what they stood at.
func _let_go() -> void:
	if room.sel or parts:
		room.sel = null
		_arrive = false
		_tell([])


func _process(dt: float) -> void:
	if not on() or g.stage.turn:
		return
	var mine: bool = g.stage.shown[0] == "room" and g.stage.shown_over[0] == ""
	dt = minf(dt, 0.05)
	if mine:
		_steer()
		_step(dt)
		_look -= dt
		if _look <= 0:
			_look = LOOK
			_look_round()
	if not on():
		return
	_free()
	view.hour = Weather.wx_now().phase
	view.near = {} if _near.is_empty() or room.build or _busy() else {x = _near.at.x, y = _near.at.y, r = _near.r, name = "" if _near.person else _near.name}
	view.step(dt)


func _step(dt: float) -> void:
	room.t += dt
	for m: Dictionary in room.men.duplicate():
		if m.say:
			m.say.t -= dt
			if m.say.t <= 0:
				m.say = null
		m.mv = false
		if not m.mine and room.sel and is_same(room.sel.get("m"), m):
			continue
		if m.path.is_empty():
			if not m.mine:
				m.wait -= dt
				if m.wait <= 0:
					_wander(m)
			continue
		var by: Vector2 = Vector2(m.path[0][0], m.path[0][1]) - Vector2(m.x, m.y)
		var s := (120 if m.mine else 60) * dt
		m.pose = ""
		m.mv = true
		if by.length() > s:
			m.x += by.normalized().x * s
			m.y += by.normalized().y * s
			continue
		m.x = m.path[0][0]
		m.y = m.path[0][1]
		m.path.pop_front()
		if m.path.is_empty():
			m.wait = 3 + randf() * 6
			if m.mine and _arrive:
				_arrive = false
				_reached()
	if room.tap:
		room.tap.t -= dt


# What the bars and the panel leave free: the room is shown in the middle of that.
func _free() -> void:
	var e := Screen.edges(get_window())
	var page: Control = g.stage.page
	if g.stage.shown[0] == "room" and page.get("takes") != null:
		_taken = page.takes
	view.top = 56.0 + e[1]
	view.below = _taken.x + e[3]
	view.right = _taken.y + e[2]


# ---------- what is near ----------

static func _uses(q: Dictionary) -> bool:
	return ["say", "act", "rest", "job", "cook", "decor"].any(func(k: String) -> bool: return true if q.get(k) else false)


## The nearest within reach: { at, r, name, sign, verb, person }, or {}.
func nearby(reach: float) -> Dictionary:
	var best := {}
	var you := Vector2(room.you.x, room.you.y)
	for m: Dictionary in room.men:
		var at := Vector2(m.x, m.y)
		if is_same(m, room.you) or at.distance_to(you) >= reach:
			continue
		reach = at.distance_to(you)
		best = {at = at, r = 16.0, name = m.c.name if m.c else C.t("near.someone"), sign = "💬", verb = C.t("near.talk"), person = true}
	for q: Dictionary in room.room.props:
		if not _uses(q):
			continue
		var box := Rect2(q.x, q.y, q.w, q.h)
		var far := you.clamp(box.position, box.end).distance_to(you)
		if far >= reach:
			continue
		reach = far
		best = {at = box.get_center(), r = clampf(maxf(q.w, q.h) / 2, 14, 60), name = q.n, sign = q.e if q.get("e") else q.get("icon", "🔎"), verb = C.t("near.look"), person = false}
	return best


func _look_round() -> void:
	# (Someone may have left the town meanwhile.)
	var all := St.all_c()
	var here: Array = room.men.filter(func(m: Dictionary) -> bool: return m.c == null or J.has(all, m.c))
	if here.size() < room.men.size():
		room.men = here
		if not J.has(here, room.you):
			leave()
			return g.draw()
		if room.sel and room.sel.get("m") and not J.has(here, room.sel.m):
			room.sel = null
			parts = []
	var was: String = _near.get("name", "") + _near.get("verb", "")
	_near = nearby(REACH)
	if was != _near.get("name", "") + _near.get("verb", ""):
		var page: Control = g.stage.page
		if not page.hands or not page.hands.down.values().any(func(f: Dictionary) -> bool: return f.kind != "stick" and f.kind != "world"):
			_again()


# ---------- picking something ----------

# The spot of the room under a finger: a person, else what Room.pick() finds. (Godot's rays do not know that this
# camera's picture is moved aside, scenes/rooms/room.gd _shift: the finger is moved as far, or a tap lands beside it.)
func _pick(finger: Vector2) -> Vector2:
	var best := Vector2.INF
	var how := 24.0
	for s: Dictionary in view.shown if not room.build else ([] as Array[Dictionary]):
		var d := Geometry2D.get_closest_point_to_segment(finger, s.foot, s.head).distance_to(finger)
		if d < how and not is_same(s.m, room.you):
			best = Vector2(s.m.x, s.m.y)
			how = d
	if best != Vector2.INF:
		return best
	var people := view.shown
	view.shown = []
	best = view.pick(finger + view._shift)
	view.shown = people
	return best


func _tap(x: float, y: float) -> void:
	if room.build:
		return _place(x, y)
	var you: Dictionary = room.you
	var at := Vector2(x, y)
	var who: Array = room.men.filter(func(m: Dictionary) -> bool: return not is_same(m, you) and Vector2(m.x, m.y).distance_to(at) < 20)
	if who:
		var m: Dictionary = who[0]
		room.sel = {m = m}
		_go(you, Vector2(m.x + (-26 if you.x < m.x else 26), m.y))
	else:
		# (What is only for looks counts as the floor it stands on.)
		var on_it: Array = room.room.props.filter(func(q: Dictionary) -> bool: return _uses(q) and x > q.x and x < q.x + q.w and y > q.y and y < q.y + q.h)
		if on_it.is_empty():
			room.sel = null
			return _tell([])
		room.sel = {q = on_it[0]}
		_go(you, _spot(on_it[0]))
	room.tap = {x = x, y = y, t = 0.5}
	_arrive = true
	_tell([])
	if you.path.is_empty():
		# (Already there, or no way through: from here.)
		_arrive = false
		_reached()


static func _pose_for(q: Dictionary) -> String:
	var called: String = q.n.to_lower()
	if q.get("cook") or called.contains("table"):
		return "Eat"
	if ["bed", "cot", "couch"].any(func(w: String) -> bool: return called.contains(w)):
		return "Sleep"
	return "Sit" if q.get("rest") else "Work"


# You stand at what was tapped.
func _reached() -> void:
	if not room.sel:
		return
	if room.sel.has("m"):
		return _meet(room.sel.m)
	var q: Dictionary = room.sel.q
	var line := "<b>%s %s</b><br>%s" % [q.get("e", ""), q.n, Say.says(q, key)]
	var acts := []
	if q.get("rest") or q.get("job") or q.get("cook"):
		var pose := _pose_for(q)
		acts.append(C.tap(C.t("in.pose." + pose), "pose", {k = pose}))
	if q.get("act") == "fallen":
		var names: Array = St.S.get("fallen", []).slice(-6).map(func(f: Dictionary) -> String: return f.n)
		names.reverse()
		line += "<br>" + (C.t("in.carved", {names = ", ".join(names)}) if names else C.t("in.noNames"))
	elif q.get("act"):
		acts.append(C.tap(C.t({openwk = "walk.workers", openlg = "walk.lodge", opendef = "walk.defenses"}.get(q.act, "in.use")), "page", {k = q.act}))
	_tell([C.words(line)] + ([C.go(acts)] if acts else []))


func _meet(m: Dictionary) -> void:
	var c: Dictionary = m.c
	var mood: Dictionary = Lodge.mood(c)
	var line := "<b>%s %s</b> · %s %s<br>%s" % [c.name, "★".repeat(int(c.star)), mood.e, mood.n, C.t("in.why." + m.r)]
	var acts := []
	if room.you.c:
		var rel := Rel.rel_lab(Rel.rel_v(room.you.c.name, c.name))
		line += " " + C.t("walk.with", {rel = "%s %s" % [rel.e, rel.n], name = room.you.c.name})
		acts.append(C.tap(C.t("walk.chat"), "chat"))
	acts.append(C.tap(C.t("in.control", {name = c.name}), "swap"))
	_tell([C.words(line), C.go(acts)])


func _talk(action: String) -> void:
	var m: Variant = room.sel.get("m") if room.sel else null
	if not m or not room.you.c:
		return
	if action == "bye":
		room.sel = null
		return _tell([])
	var said: Dictionary = Acts.talk_to(_seen, room.you.c, m.c, action, m.r)
	m.say = {s = said.icon, t = 2.5}
	room.you.say = {s = "💬", t = 2.5}
	var talk := Chat.answer(m.c, action, said)
	var out: Array = [{k = "words", t = "[b]%s[/b] “%s”" % [talk.name, talk.line]}]
	if talk.note:
		out.append({k = "words", t = C.said(talk.note), mute = true})
	for b: Dictionary in talk.acts:
		b.kind = "go"
	_tell(out + [{k = "go", list = talk.acts, two = true}])


# You are now the person picked.
func _swap() -> void:
	var m: Variant = room.sel.get("m") if room.sel else null
	if not m:
		return
	var was: Dictionary = room.you
	was.mine = false
	was.path = []
	if not was.c:
		room.men = room.men.filter(func(o: Dictionary) -> bool: return not is_same(o, was))
	room.you = m
	m.mine = true
	m.path = []
	room.sel = null
	_tell([C.words(C.t("walk.youAre", {name = m.c.name}))])


# ---------- furnishing ----------

func _furnishing() -> Array:
	if room.bsel:
		var F: Dictionary = D.FURNITURE[room.bsel.f]
		var out: Array = [C.words("<b>%s %s</b>" % [_sign(F), F.n]), C.words(C.t("in.placed"), true)]
		if _why:
			out.append(C.words("<b>%s</b>" % _why))
		return out + [C.go([C.tap(C.t("in.toStorage"), "store"), C.tap(C.t("in.done"), "done")])]
	var cards := []
	for f: String in D.FURNITURE:
		var F: Dictionary = D.FURNITURE[f]
		var own := Rules.furniture_owned(f)
		var cost: String = C.t("in.inStorage", {n = J.num(own)}) if own else " ".join(F.cost.keys().map(func(k: String) -> String: return D.RESI[k] + J.num(F.cost[k])))
		cards.append({ic = _sign(F), t = F.n, lines = [cost], what = "pick", with = {f = f}, on = room.pick == f, off = not own and not St.afford(F.cost)})
	return [C.words(C.t("in.place" if room.pick else "in.pick") + (" <b>%s</b>" % _why if _why else "")), C.cards(cards, 70)]


static func _sign(F: Dictionary) -> String:
	return F.icon if F.get("icon") else F.e


func _furnish() -> void:
	room.build = not room.build
	room.pick = ""
	room.bsel = null
	room.sel = null
	_why = ""
	_arrive = false
	room.you.path = []
	_tell([] if room.build else [C.words(C.t("in.builtDone"))])


func _place(x: float, y: float) -> void:
	_why = ""
	if not room.pick:
		for q: Dictionary in room.room.props:
			if q.has("decor") and x > q.x and x < q.x + q.w and y > q.y and y < q.y + q.h:
				room.bsel = null if is_same(room.bsel, q.decor) else q.decor
				return _again()
	if not room.pick and not room.bsel:
		return
	if room.pick:
		var f: String = room.pick
		_why = Rules.furnish(key, f, x, y)
		if not Rules.furniture_owned(f) and not St.afford(D.FURNITURE[f].cost):
			room.pick = ""
	else:
		_why = Rules.move_piece(key, room.bsel, x, y)
	if not _why:
		_make_way()
	_again()


# A chair can land under someone, or across a walk already begun.
func _make_way() -> void:
	room.room.props = Rules.room_props(key)
	var props: Array = room.room.props
	for m: Dictionary in room.men:
		if Rules.blocked(props, m.x, m.y):
			var out := Rules.path(props, [m.x, m.y], [Rules.W / 2, Rules.H - 40])
			m.x = out[0][0] if out else Rules.W / 2
			m.y = out[0][1] if out else Rules.H - 40
			m.path = []
		elif m.path:
			var end: Array = m.path[-1]
			_go(m, Vector2(end[0], end[1]))
			m.wait = 3.0


# ---------- taps ----------

func asked(what: String, with: Dictionary) -> void:
	match what:
		"steer":
			_dir = with.dir
			if not _dir:
				room.you.path = []
		"tap":
			var at := _pick(with.at)
			if at != Vector2.INF:
				_tap(at.x, at.y)
		"near":
			if _near:
				_tap(_near.at.x, _near.at.y)
		"key":
			if with.key == "Enter" and not room.build:
				var n := nearby(KEY_REACH)
				if n:
					_tap(n.at.x, n.at.y)
			elif with.key == "Escape":
				back()
		"build": _furnish()
		"leave":
			leave()
			g.draw()
		"phone_back": back()
		"pose":
			room.you.pose = with.k
			_tell([C.words(C.t("in.posing"))])
		"page":
			var to := key
			leave()
			Ui.msel = to
			Taps.act(g, with.k)
		"swap": _swap()
		"pick":
			room.pick = "" if room.pick == with.f else with.f
			room.bsel = null
			_why = ""
			_again()
		"store":
			if room.bsel and not g.twice():
				Rules.store_piece(key, room.bsel)
				room.bsel = null
				room.room.props = Rules.room_props(key)
				_again()
		"done":
			room.bsel = null
			_why = ""
			_again()
		"chat", "plans", "feel", "meal", "recall", "askquest", "promise", "rumor", "bye": _talk(what)


## The phone's own back button: closes what is open, then leaves.
func back() -> void:
	if room.build:
		return _furnish()
	if room.sel:
		room.sel = null
		_arrive = false
		return _tell([])
	leave()
	g.draw()
