# The right thumb's buttons, bottom right: the great attack button with four skills in an arc round it
# (black where none is learned), the potion above and the way to choose another, and a row beside them
# for whatever is more. (js/raidwheel.js, aimview.js, slidedash.js, fireview.js, potionwheel.js.)
#   put(state): { big: { pic, name }, skills: [ { id, pic or sign, name, aim, reach, wait, say, off, dry, now,
#     ripe, thru } ], potion: { k, pic, name, size, count, mana }, potions: [ the same ], more: [ { id or slot,
#     ... as a skill } ], pick: id of the skill waiting for an ally, dash: "ready" "wait" "none",
#     full (how far the dash is back, 0 to 1), danger, lesson }
#     aim: "arc" turns with the thumb; "spot" slides out over the ground; none: finds its own.
#     reach: it has a reach to show on the ground.
#   Asks: "attack" { held }: the great button goes down or is let go. It always strikes, wherever they stand.
#     "dash"; "cast" { id }; "cast" { id, dir }: turned that way; "cast" { id, off }: at a spot, off from the
#     champion by so much of its reach (one long at the most); "look" { id }: show that skill's reach on the
#     ground ("" no more); "aim" { id, dir } or { id, off } (null: called off if let go now); "self" { id }: held,
#     though it cannot be aimed; "drink" { k }; "potion" { k }: have that one ready; "use" { slot }.
extends Control

const Circle := preload("res://ui/battle/circle.gd")
const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
const Words := preload("res://ui/words.gd")
# Where each sits in the wheel's square, and how wide, in units (u) that keep their share of the screen's height. The
# owner's places and sizes, 27 December 2026; a low screen has no room for that above the great button: there the wheel
# sits nearer the corner, with the potion at its left.
const WIDE := 156.0
const BIG := Vector2(112, 112)
const BIG_WIDE := 87.0
const SKILLS: Array[Vector2] = [Vector2(27, 145), Vector2(27, 77), Vector2(77, 27), Vector2(145, 27)]
# A fifth skill, for who has one (a Guardian on a path), stands left of the first (higher, it would lie under the
# finds' card); on a low screen left of the second.
const FIFTH := [Vector2(-33, 145), Vector2(-33, 77)]
const TALLY := Vector2(112, 140)  # under the great button's picture: a Guardian's bells, or the wounds still to come
const SKILL_WIDE := 51.0
const POT := [Vector2(152, -38), Vector2(17, 14)]
const SWAP := [Vector2(92, -38), Vector2(-35, 14)]
const LOW := 480.0  # a screen this high or less is low
# Aiming, in points from where the thumb landed.
const TURN := 12.0  # a slash is turned from here on
const OFF := 22.0  # an area comes out from here on; back inside, it is called off
const FULL := 84.0  # as far as the skill reaches
const EDGE := 6.0  # nearer than this to the screen's edge a thumb is not asked to go
const PEEK := 0.4  # held longer, and let go: that was only to look

signal asked(what: String, with: Dictionary)

var state := {}
var u := 1.0  # a unit, in points
var low := false
var big := Circle.new()
var skills: Array[Circle] = []
var tally: Label
var pot := Circle.new()
var swap := Circle.new()
var size_name: Label
var row: ScrollContainer
var more: Array[Circle] = []
var pots: Control
var open := false
var press := {}  # finger: { from, slid }
var aim := {}  # the finger that aims: { id, on, from, what, dir, off, out }


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	for c: Circle in [big, pot, swap]:
		add(c, self)
	for i in 5:
		var c := Circle.new()
		add(c, self)
		skills.append(c)
	skills[4].visible = false
	tally = K.words("", {size = 12, mid = true, wrap = false, col = Color("d9b8ff")})
	tally.name = "Tally"
	var plate := StyleBoxFlat.new()
	plate.bg_color = Color("0c0a08d9")
	plate.set_corner_radius_all(7)
	plate.content_margin_left = 5
	plate.content_margin_right = 5
	tally.add_theme_stylebox_override("normal", plate)
	tally.set_meta("over", true)
	tally.visible = false
	add_child(tally)
	size_name = K.bold("", {size = 12, mid = true, wrap = false, shade = true, col = Color.WHITE})
	add_child(size_name)
	size_name.add_theme_font_size_override("font_size", mini(14, Iron.px(12)))
	size_name.set_meta("over", true)
	row = K.scroll(K.row([], 5), true)
	row.name = "More"
	add_child(row)


func add(c: Circle, to: Node) -> void:
	c.wheel = self
	to.add_child(c)


## Its place and measure on a page of that size.
func fit(page: Vector2) -> void:
	u = clampf(0.681 + 0.000504 * page.y, 0.863, 1.3)
	low = page.y <= LOW
	size = Vector2(WIDE, WIDE) * u
	position = page - size - (Vector2(40 * u, 113 - 44 * u) if low else Vector2(61, 147) * u)
	place(big, BIG * u, BIG_WIDE * u)
	for i in 4:
		place(skills[i], SKILLS[i] * u, rw())
	place(skills[4], FIFTH[int(low)] * u, rw())
	for c: Circle in [pot, swap]:
		place(c, (POT if c == pot else SWAP)[int(low)] * u, 2 * maxf(22, 24 * u))
	again()


## How wide a skill's button is: never under 48 across, whatever the screen (the owner's six, 31 December 2026).
func rw() -> float:
	return maxf(48, SKILL_WIDE * u)


## How far in from the page's right side it reaches, potions and all, on a low screen.
func reach() -> float:
	return 255 * u + 6


static func place(c: Control, mid: Vector2, wide: float) -> void:
	c.size = Vector2(wide, wide)
	c.position = mid - c.size / 2


func put(to: Dictionary) -> void:
	if to == state:
		return
	state = to
	big.put(with_kind(to.big, "big"))
	var all: Array = to.get("skills", [])
	for i in 4:
		skills[i].put(with_kind(all[i], "skill") if i < all.size() else {kind = "none", name = Words.t("raid.noSkill")})
		skills[i].held = is_held(skills[i])
	skills[4].visible = all.size() > 4
	skills[4].put(with_kind(all[4], "skill") if all.size() > 4 else {kind = "none"})
	skills[4].held = all.size() > 4 and is_held(skills[4])
	tally.visible = to.get("tally", "") != ""
	if tally.visible:
		tally.text = to.tally
		tally.tooltip_text = to.get("tallyName", "")
		tally.reset_size()
		tally.position = TALLY * u - tally.size / 2
	var p: Variant = to.get("potion")
	var several: bool = to.get("potions", []).size() > 1
	pot.visible = p != null
	swap.visible = p != null and several
	size_name.visible = p != null and p.has("size")
	if p != null:
		pot.put(with_kind(p, "pot"))
		size_name.text = p.get("size", "")
		size_name.reset_size()
		size_name.position = Vector2(POT[int(low)].x * u - size_name.size.x / 2, (-11.0 if low else -63.0) * u - size_name.size.y)
	open = open and several
	swap.put({kind = "skill", sign = "✕" if open else "⇄", name = Words.t("potion.choose")})
	lay_pots()
	# The row beside them: skills past the fifth, and what else is in the bag.
	var rest: Array = to.get("more", [])
	var line := row.get_child(0)
	while more.size() > rest.size():
		more.pop_back().queue_free()
	while more.size() < rest.size():
		var c := Circle.new()
		add(c, line)
		more.append(c)
	for i in rest.size():
		more[i].put(with_kind(rest[i], "pot" if rest[i].has("slot") else "skill"))
		more[i].custom_minimum_size = Vector2(rw(), rw())
		more[i].held = is_held(more[i])
	row.visible = rest.size() > 0 and not open
	# (Past the fifth circle, where there is one.)
	var fifth := all.size() > 4
	row.size = Vector2(minf((106 if fifth else 164) * u, rest.size() * (rw() + 5) - 5), rw())
	row.position = Vector2(-row.size.x - (38 * u + rw() / 2 if fifth else 4.0), (WIDE - 58 if low else WIDE + 14) * u - row.size.y)
	big.queue_redraw()
	queue_redraw()


static func with_kind(o: Dictionary, kind: String) -> Dictionary:
	var out := o.duplicate()
	out["kind"] = kind
	return out


func is_held(c: Circle) -> bool:
	for id: int in press:
		if press[id].on == c:
			return true
	return state.get("pick", "") != "" and c.o.get("id", "") == state.pick


# ---------- the potions laid out to choose from ----------
func lay_pots() -> void:
	if pots:
		pots.queue_free()
		pots = null
	if not open:
		return
	var g := GridContainer.new()
	g.columns = 3
	g.add_theme_constant_override("h_separation", 5)
	g.add_theme_constant_override("v_separation", 5)
	for p: Dictionary in state.potions:
		var on: bool = p.k == state.potion.k
		var in_it := K.col([K.row([K.pic(p.pic, 28), K.bold("×%d" % p.count, {wrap = false, right = true})], 2), K.bold(p.size, {mid = true, wrap = false})], 0)
		for l in in_it.find_children("*", "Label", true, false):
			l.add_theme_font_size_override("font_size", mini(15, Iron.px(12)))
		var b := K.card(in_it, choose.bind(p.k), "on" if on else "btn", 3)
		var look := Iron.look("on" if on else "btn", 3)
		look.edge = Iron.RING if on else (Iron.BLUE if p.get("mana") else Iron.RED)
		look.wide = 2.0
		for s: String in ["normal", "hover", "pressed", "hover_pressed"]:
			b.add_theme_stylebox_override(s, look)
		b.custom_minimum_size = Vector2(62, 52)
		b.tooltip_text = p.name
		g.add_child(b)
	pots = K.panel("pane", g, 5)
	pots.z_index = 4
	add_child(pots)
	pots.reset_size()
	pots.position = Vector2(-64 * u - pots.size.x, -12) if low else Vector2(-4 - pots.size.x, -62 * u)


func choose(k: String) -> void:
	open = false
	asked.emit("potion", {k = k})
	again()


func again() -> void:
	if state.is_empty():
		return
	var s := state
	state = {}
	put(s)


# ---------- the fingers ----------
func pressed_on(c: Circle, id: int, at: Vector2) -> void:
	press[id] = {on = c, from = at, slid = false}
	c.held = true
	if c == big:
		asked.emit("attack", {held = true})
		return
	if c == swap or not c.o.has("id") or not aim.is_empty():
		return
	if state.get("pick", ""):  # (an ally is being picked: what follows is a tap)
		return
	if c.o.get("reach", false):
		asked.emit("look", {id = c.o.id})
	if c.o.get("aim", ""):
		aim = {finger = id, id = c.o.id, on = c, from = at, what = c.o.aim, off = null, out = false}
	elif c.o.get("reach", false):
		get_tree().create_timer(PEEK).timeout.connect(
			func() -> void:
				if press.has(id) and press[id].on == c and press[id].from == at:
					asked.emit("self", {id = c.o.id})
		)


func slid(c: Circle, id: int, at: Vector2) -> void:
	if not press.has(id):
		return
	var by: Vector2 = at - press[id].from
	if c == big:
		# Down, and more down than sideways: the dash, once for each press.
		if not press[id].slid and by.y >= slide_least() and by.y >= absf(by.x) and state.get("dash", "none") != "none":
			press[id].slid = true
			asked.emit("dash", {})
		return
	if aim.get("finger") != id:
		return
	var d := by.length()
	if aim.what == "arc":
		if d > TURN:
			aim["dir"] = by.angle()
			asked.emit("aim", {id = aim.id, dir = aim.dir})
		return
	# Near the screen's edge there is less room to slide: the same reach on a shorter way.
	var all := get_viewport_rect().size
	var full := maxf(24, minf(FULL, minf(room(aim.from.x, by.x, all.x, d), room(aim.from.y, by.y, all.y, d))))
	var least := minf(OFF, full / 2)
	if d > least:
		aim.off = by / d * minf(1, (d - least) / (full - least))
		aim.out = true
	else:
		aim.off = null
	c.off_call = aim.out and aim.off == null
	if aim.out:
		asked.emit("aim", {id = aim.id, off = aim.off})


static func room(at: float, by: float, wide: float, d: float) -> float:
	if absf(by) < 0.01:
		return INF
	return ((wide - EDGE - at) if by > 0 else (at - EDGE)) * d / absf(by)


func slide_least() -> float:
	return minf(40, maxf(27, 30 * get_viewport_rect().size.y / 390))


func let_go(c: Circle, id: int, at: Vector2, time: float) -> void:
	if not press.has(id):
		return
	press.erase(id)
	c.held = is_held(c)
	if c == big:
		# (Two fingers on it: it is let go of by the last.)
		if not c.held:
			asked.emit("attack", {held = false})
		return
	var there := c.touches(at)
	if c == swap:
		if there:
			open = not open
			again()
		return
	if aim.get("finger") == id:
		var a := aim
		aim = {}
		c.off_call = false
		asked.emit("look", {id = ""})
		if a.what == "arc" and a.has("dir"):
			asked.emit("cast", {id = a.id, dir = a.dir})
			return
		if a.out:
			if a.off != null:
				asked.emit("cast", {id = a.id, off = a.off})
			return
	elif c.o.has("id") and c.o.get("reach", false) and aim.is_empty() and not state.get("pick", ""):
		asked.emit("look", {id = ""})
	# A quick tap casts; a long press only showed how far it goes.
	if not there or time > PEEK:
		return
	if c.o.has("id"):
		asked.emit("cast", {id = c.o.id})
	elif c.o.has("slot"):
		asked.emit("use", {slot = c.o.slot})
	elif c == pot:
		asked.emit("drink", {k = c.o.k})
	if open:
		open = false
		again()


func lost(c: Circle, id: int) -> void:
	if not press.has(id):
		return
	press.erase(id)
	c.held = is_held(c)
	if c == big:
		if not c.held:
			asked.emit("attack", {held = false})
	elif aim.get("finger") == id:
		aim = {}
		c.off_call = false
		asked.emit("look", {id = ""})
	elif c.o.has("id") and c.o.get("reach", false) and aim.is_empty() and not state.get("pick", ""):
		asked.emit("look", {id = ""})


## Too soon to dash again, or no room: the great button shakes its head.
func shake() -> void:
	var t := create_tween()
	for x: float in [-3, 3, -2, 0]:
		t.tween_property(big, "position:x", BIG.x * u - big.size.x / 2 + x, 0.07)


# The ring round the great button fills up until the next dash; the arrow under it tells of the slide.
func _draw() -> void:
	var dash: String = state.get("dash", "none")
	if dash == "none":
		return
	var ring := 49.5 * u - 2.5
	if dash == "wait":
		draw_arc(BIG * u, ring, 0, TAU, 64, Color(0.04, 0.06, 0.09, 0.75), 4, true)
		draw_arc(BIG * u, ring, -PI / 2, -PI / 2 + TAU * clampf(state.get("full", 0.0), 0, 1), 64, Color("8fe3ff"), 4, true)
	var c := Color("ffdb88") if state.get("danger") else Color("8fe3ff", 0.3 if dash == "wait" else 0.9)
	var at := Vector2(98 * u + 13, 158 * u + 6)
	var pts := PackedVector2Array([at + Vector2(-7, -4), at + Vector2(0, 3), at + Vector2(7, -4)])
	draw_polyline(pts, Color(0, 0, 0, 0.6), 6, true)
	draw_polyline(pts, c, 3, true)
