# Every finger on a view of the world (a battle, the town, a room), each for itself: one walks with the
# stick while another strikes, casts or answers. (Godot's own buttons hear only the first finger, so on
# these views all touches come through here, the buttons' too.) A mouse counts as one more finger, and
# held keys as the stick.
#   What lies over the view is a child of this. One that wants the finger itself has finger_down(id, at),
#   and may have finger_move, finger_up(id, at, held: seconds) and finger_lost(id); touches(at) says
#   whether it is there (else its box does). Plain buttons are pressed as ever, lists are dragged.
# Says by `asked`:
#   "steer" { dir }      the way the player steers, one long, or none (Vector2.ZERO)
#   "tap" { at }         the world was tapped there (in points of the screen)
#   "hold" { at }        a finger is held still there
#   "key" { key }        a key: "1".."5", "Escape", "Shift", "g", "Enter"
extends Control

const Stick := preload("res://ui/touch/stick.gd")
const START := 12.0  # points a thumb slides before the stick (or a list) takes over: less is a tap
const DRAG := 10.0  # on the world, one moving this far is not a tap
const HOLD := 0.45  # seconds a finger is held to look at a thing
const MOUSE := -1
const KEYS := {
	KEY_UP: Vector2.UP,
	KEY_W: Vector2.UP,
	KEY_DOWN: Vector2.DOWN,
	KEY_S: Vector2.DOWN,
	KEY_LEFT: Vector2.LEFT,
	KEY_A: Vector2.LEFT,
	KEY_RIGHT: Vector2.RIGHT,
	KEY_D: Vector2.RIGHT,
}

signal asked(what: String, with: Dictionary)

## Nothing is heard while a page lies over the view.
var active := true
## Whether there is a stick now.
var sticks := true
var stick := Stick.new()
var down := {}  # finger: { on, from, at, t, moved, kind }
var keys := {}
var steer := Vector2.ZERO


func _init() -> void:
	set_anchors_preset(PRESET_FULL_RECT)
	mouse_filter = MOUSE_FILTER_IGNORE
	stick.set_anchors_preset(PRESET_FULL_RECT)
	add_child(stick)


func _input(e: InputEvent) -> void:
	if not active or not is_visible_in_tree():
		return
	if e is InputEventScreenTouch:
		if e.canceled:
			lost(e.index)
		elif e.pressed:
			landed(e.index, e.position)
		else:
			lifted(e.index, e.position)
	elif e is InputEventScreenDrag:
		moved(e.index, e.position)
	elif e is InputEventMouseButton or e is InputEventMouseMotion:
		# (A mouse made of the first finger, or one that already counts as a finger, says nothing new.)
		if e.device != InputEvent.DEVICE_ID_EMULATION and not Input.is_emulating_touch_from_mouse():
			if e is InputEventMouseMotion:
				moved(MOUSE, e.position)
			elif e.button_index == MOUSE_BUTTON_LEFT:
				if e.pressed:
					landed(MOUSE, e.position)
				else:
					lifted(MOUSE, e.position)
			else:
				return
	else:
		return
	# (What was tapped may have closed this very view.)
	if is_inside_tree():
		get_viewport().set_input_as_handled()


func landed(id: int, at: Vector2) -> void:
	var on := under(self, at)
	var f := {on = on, from = at, at = at, t = Time.get_ticks_msec(), moved = false, kind = "world"}
	if on and on.has_method("finger_down"):
		f.kind = "own"
	elif on is BaseButton:
		f.kind = "button"
		f.face = face(on)
		on.modulate = Color(0.8, 0.8, 0.8) if not on.disabled else on.modulate
	elif on and not on.has_meta("slides"):
		f.kind = "box"
	# (Two fingers on the world, neither on the stick, are not tapping it.)
	if f.kind == "world":
		for o: Dictionary in down.values():
			if o.kind == "world":
				o.moved = true
				f.moved = true
		f["left"] = sticks and at.x - global_position.x <= size.x / 2 and not stick.held
	down[id] = f
	if f.kind == "own":
		on.finger_down(id, at)


func moved(id: int, at: Vector2) -> void:
	if not down.has(id):
		return
	var f: Dictionary = down[id]
	if at == f.at:
		return
	var by: Vector2 = at - f.at
	f.at = at
	var far: float = at.distance_to(f.from)
	if f.kind == "own":
		if is_instance_valid(f.on) and f.on.has_method("finger_move"):
			f.on.finger_move(id, at)
	elif f.kind == "stick":
		push(at - f.from)
	elif f.kind == "world":
		# (Two on the world: they pinch it.)
		for o: Dictionary in down.values():
			if o.kind == "world" and not is_same(o, f):
				asked.emit("pinch", {by = maxf(10, at.distance_to(o.at)) / maxf(10, (at - by).distance_to(o.at))})
		if f.left and far >= START and not stick.held:
			f.kind = "stick"
			stick.held = true
			stick.from = f.from - global_position
			push(at - f.from)
		elif far >= DRAG:
			f.moved = true
	elif f.kind == "list":
		if is_instance_valid(f.list):
			f.list.scroll_vertical -= int(by.y)
			f.list.scroll_horizontal -= int(by.x)
	elif far >= START:
		if f.kind == "button":
			_again(f, at)
		var s := list_of(f.on) if is_instance_valid(f.on) else null
		if s:
			let_up(f)
			f.kind = "list"
			f["list"] = s


func lifted(id: int, at: Vector2) -> void:
	if not down.has(id):
		return
	moved(id, at)
	var f: Dictionary = down[id]
	down.erase(id)
	var held: float = (Time.get_ticks_msec() - f.t) / 1000.0
	match f.kind:
		"own":
			if is_instance_valid(f.on) and f.on.has_method("finger_up"):
				f.on.finger_up(id, at, held)
		"stick":
			let_go()
		"button":
			let_up(f)
			_again(f, at)
			if is_instance_valid(f.on) and not f.on.disabled and f.on.is_visible_in_tree() and f.on.get_global_rect().has_point(at):
				if f.on.toggle_mode:
					f.on.button_pressed = not f.on.button_pressed
				f.on.pressed.emit()
		"world":
			if not f.moved:
				if is_instance_valid(f.on) and f.on:
					f.on.tapped.emit()
				else:
					asked.emit("tap", {at = at})


# The page was drawn anew while the finger was down: the same button is there again, and is the one meant.
func _again(f: Dictionary, at: Vector2) -> void:
	if is_instance_valid(f.on) and f.on.is_inside_tree() and not f.on.is_queued_for_deletion():
		return
	var now := under(self, at)
	f.on = now if now is BaseButton and f.face and face(now) == f.face else null


## What a button is known by: a name it was given, else its words ("": nothing).
static func face(b: Control) -> String:
	return b.name if not b.name.begins_with("@") else str(b.get("text"))


func lost(id: int) -> void:
	if not down.has(id):
		return
	var f: Dictionary = down[id]
	down.erase(id)
	if f.kind == "stick":
		let_go()
	elif is_instance_valid(f.on) and f.on:
		if f.on.has_method("finger_lost"):
			f.on.finger_lost(id)
		let_up(f)


func let_up(f: Dictionary) -> void:
	if f.kind == "button" and is_instance_valid(f.on):
		f.on.modulate = Color.WHITE


func push(by: Vector2) -> void:
	stick.knob = by.limit_length(Stick.REACH)
	stick.queue_redraw()
	steered(by.normalized() if by.length() >= START else Vector2.ZERO)


func let_go() -> void:
	stick.held = false
	stick.knob = Vector2.ZERO
	stick.queue_redraw()
	steered(by_keys())


func steered(dir: Vector2) -> void:
	if not dir.is_equal_approx(steer):
		steer = dir
		asked.emit("steer", {dir = dir})


func _process(_by: float) -> void:
	for id: int in down.keys():
		var f: Dictionary = down[id]
		if f.kind == "world" and not f.moved and Time.get_ticks_msec() - f.t >= HOLD * 1000:
			f.moved = true
			f.left = false
			if not f.on:
				asked.emit("hold", {at = f.at})


# Everything is let go of when the game goes out of sight or a page comes over it.
func let_all_go() -> void:
	for id: int in down.keys():
		lost(id)
	keys.clear()
	steered(Vector2.ZERO)


func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_WINDOW_FOCUS_OUT or what == NOTIFICATION_EXIT_TREE:
		let_all_go()


func set_active(to: bool) -> void:
	if active and not to:
		let_all_go()
	active = to


# ---------- keys ----------
func by_keys() -> Vector2:
	var all := Vector2.ZERO
	for k: int in keys:
		all += KEYS[k]
	return all.normalized()


func _unhandled_key_input(e: InputEvent) -> void:
	if not active or not is_visible_in_tree() or e.ctrl_pressed or e.alt_pressed or e.meta_pressed:
		return
	var k: int = e.keycode
	if KEYS.has(k):
		if e.pressed:
			keys[k] = true
		else:
			keys.erase(k)
		if not stick.held:
			steered(by_keys())
	elif not e.pressed or e.echo:
		return
	elif k >= KEY_1 and k <= KEY_5:
		asked.emit("key", {key = str(k - KEY_0)})
	elif {KEY_ESCAPE: 1, KEY_SHIFT: 1, KEY_G: 1, KEY_ENTER: 1, KEY_SPACE: 1}.has(k):
		asked.emit("key", {key = {KEY_ESCAPE: "Escape", KEY_SHIFT: "Shift", KEY_G: "g"}.get(k, "Enter")})
	else:
		return
	if is_inside_tree():
		get_viewport().set_input_as_handled()


# ---------- what lies under a finger ----------
static func list_of(c: Control) -> ScrollContainer:
	var p: Node = c
	while p is Control:
		if p is ScrollContainer:
			return p
		p = p.get_parent()
	return null


## The topmost thing of c's there that takes a touch, or null: the world.
static func under(c: Control, at: Vector2) -> Control:
	if not c.visible:
		return null
	var here := c.get_global_rect().has_point(at)
	if c is ScrollContainer and not here:
		return null
	var kids := c.get_children().filter(func(k: Node) -> bool: return k is Control)
	kids.reverse()
	var high := kids.filter(func(k: Control) -> bool: return k.z_index > 0)
	for k: Control in high + kids:
		var got := under(k, at)
		if got:
			return got
	if c.mouse_filter == MOUSE_FILTER_IGNORE and not c.has_method("finger_down"):
		return null
	if c.has_method("touches"):
		return c if c.touches(at) else null
	if not here:
		return null
	return c if c.has_method("finger_down") or c is BaseButton or c is PanelContainer or c is ScrollContainer or c.has_meta("slides") else null
