# A practice floor for the battle's controls, to feel them on a phone: a disc walks by the stick, swings,
# casts, dashes and drinks. It is a toy for trying the touch and says so: no rule of the game is in it.
extends Control

const Iron := preload("res://ui/look/iron.gd")
const REACH := 90.0
const WAIT := 4.0

var demo: Control
var on := Vector2.ZERO  # where they stand on the floor
var way := Vector2.ZERO
var face := Vector2.RIGHT
var state := {}
var maps := {}
var waits := {}
var held := false
var swing := 0.0
var dash := 0.0
var look := ""
var aim := {}
var struck: Array = []  # [where, how long still, how large]


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE


func start(of: Dictionary, all: Array) -> void:
	state = of.duplicate(true)
	waits.clear()
	for s: Dictionary in all:
		if s.state is Dictionary and s.state.get("map"):
			maps["mist" if s.state.map.get("far") else "town"] = s.state.map
	state.erase("map")


func heard(what: String, with: Dictionary) -> void:
	match what:
		"steer":
			way = with.dir
			if way:
				face = way.normalized()
		"attack":
			held = with.held
		"dash":
			if dash <= 0:
				dash = 2.0
				on += face * 80
		"look":
			look = with.id
			aim = {}
		"aim":
			aim = with
		"cast", "self":
			if waits.get(with.get("id", ""), 0.0) <= 0 and with.has("id"):
				waits[with.id] = WAIT
				if with.get("dir") != null:
					face = Vector2.from_angle(with.dir)
				struck.append([on + (with.off * REACH if with.get("off") else face * 40), 0.6, 44.0])
		"drink":
			for u: Dictionary in state.units:
				if u.get("sel"):
					u.hp = minf(u.max, u.hp + 60)
			for p: Dictionary in state.wheel.potions + [state.wheel.potion]:
				if p.k == with.k:
					p.count = maxi(0, int(p.count) - 1)
		"potion":
			for p: Dictionary in state.wheel.potions:
				if p.k == with.k:
					state.wheel.potion = p.duplicate()
		"pick":
			for i in state.units.size():
				state.units[i].sel = i == with.i
			state.main = with.i
		"map":
			state.map = maps["mist" if state.has("find") or state.has("job") else "town"] if with.open else null
			if not with.open:
				state.erase("map")
		"answer":
			state.erase("find")
			state.again = false
		"aside":
			state.find_kept = state.get("find")
			state.erase("find")
			state.again = true
		"again":
			state.find = state.get("find_kept")
			state.again = false
		"foe_close":
			state.erase("foe")
		"tap", "hold":
			struck.append([with.at - size / 2 + on, 0.4, 12.0])
			return
		_:
			return
	if what not in ["steer", "aim"]:
		state.news = "%s %s" % [what, ", ".join(with.values().map(func(v: Variant) -> String: return str(v)))]


func _process(dt: float) -> void:
	if not visible or state.is_empty():
		return
	on += way * 120 * dt
	dash -= dt
	swing -= dt
	if held and swing <= 0:
		swing = 0.6
	for s: Array in struck:
		s[1] -= dt
	struck = struck.filter(func(s: Array) -> bool: return s[1] > 0)
	if state.get("wheel"):
		state.wheel.dash = "wait" if dash > 0 else "ready"
		state.wheel.full = 1.0 - maxf(0, dash) / 2.0
		for a: Dictionary in state.wheel.skills + state.wheel.more:
			var w: float = maxf(0, waits.get(a.id, 0.0) - dt)
			waits[a.id] = w
			a.merge({wait = w / WAIT, say = "%.1fs" % w if w > 0 else "", off = w > 0, dry = false}, true)
	demo.stage.page.show_state(state.duplicate(true))
	queue_redraw()


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), Color("23272b"))
	var mid := size / 2
	var step := 70.0
	var x := fposmod(mid.x - on.x, step)
	while x < size.x:
		draw_line(Vector2(x, 0), Vector2(x, size.y), Color("30363b"))
		x += step
	var y := fposmod(mid.y - on.y, step)
	while y < size.y:
		draw_line(Vector2(0, y), Vector2(size.x, y), Color("30363b"))
		y += step
	if look:
		draw_arc(mid, REACH, 0, TAU, 60, Color("ffd34d88"), 2, true)
		if aim.get("off") != null:
			draw_circle(mid + aim.off * REACH, 30, Color("ffd34d55"))
		elif aim.get("dir") != null:
			draw_line(mid, mid + Vector2.from_angle(aim.dir) * REACH, Color("ffd34d"), 3, true)
	for s: Array in struck:
		draw_arc(s[0] - on + mid, s[2] * (1.2 - s[1]), 0, TAU, 40, Color(1, 0.8, 0.4, s[1]), 4, true)
	draw_circle(mid, 16, Color("5a7fb8"), true, -1, true)
	draw_line(mid, mid + face * 24, Color.WHITE, 3, true)
	if swing > 0.35:
		draw_arc(mid, 36, face.angle() - 1, face.angle() + 1, 20, Color("ffe9b0"), 5, true)
