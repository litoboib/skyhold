# Holds the screens: one page at a time, what is asked over it, and the word to turn the phone. The
# game's scenes put this over their 3D view; what a player asks for on any of them comes out of `asked`.
extends Control

const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
const Pick := preload("res://ui/look/pick.gd")
const Screen := preload("res://ui/screen.gd")
const Words := preload("res://ui/words.gd")
const HEAD := 280.0  # how much of a battle's top line the champion's portrait and bars take
const PAGES := "res://ui/pages/%s.gd"
const FIRST := ["street", "battle", "champion", "units", "inventory", "party", "town", "sheet", "store", "room", "notice", "told", "find", "journal", "settings", "road", "ask", "looks", "opening", "paths"]

signal asked(what: String, with: Dictionary)

var safe := MarginContainer.new()  # within the phone's edges
var ground := Panel.new()  # the iron behind a page (none over a 3D view)
var page: Control
var over: Control  # a dialog, or null
var turn: Control
var notice: Control  # a warning that stays (put_notice)
var above := 0.0  # the room it takes above the page
var shown := ["", {}]
var shown_over := ["", {}]


static var _pages := {}  # the pages' own scripts, kept once read: reading one takes a phone a moment


## A page's script.
static func page_of(name: String) -> GDScript:
	if not _pages.has(name):
		_pages[name] = load(PAGES % name)
	return _pages[name]


## Reads the next page ahead, so that it opens at once when it is asked for; false when all are read.
static func read_ahead() -> bool:
	for name: String in FIRST:
		if not _pages.has(name):
			page_of(name)
			return true
	return false


func _init() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	for c: Control in [ground, safe]:
		c.set_anchors_preset(Control.PRESET_FULL_RECT)
		c.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(c)


func _ready() -> void:
	get_window().size_changed.connect(fit)
	get_tree().quit_on_go_back = false
	fit()


func _exit_tree() -> void:
	_pages.clear()


## Android's back button asks "phone_back", with what is open: it does not shut the game by itself.
func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST and not Pick.shut_open():
		# (A moment later: while Godot tells everyone of the button, nothing can be laid over the page.)
		_back.call_deferred()


func _back() -> void:
	asked.emit("phone_back", {page = shown[0], over = shown_over[0]})


func fit() -> void:
	Screen.fit(get_window())
	theme = Iron.theme()
	_make_room()
	ground.add_theme_stylebox_override("panel", Iron.look("ground"))
	var up := Screen.upright(Vector2(get_window().size) / get_window().content_scale_factor)
	if up and not turn:
		turn = turn_page()
		add_child(turn)
	elif not up and turn:
		turn.queue_free()
		turn = null
	safe.visible = not up


static func turn_page() -> Control:
	var p := Panel.new()
	p.set_anchors_preset(Control.PRESET_FULL_RECT)
	p.add_theme_stylebox_override("panel", Iron.box({top = Color("15110e"), low = Color("15110e"), round = 0.0}))
	var say := K.col([K.words("📱↻", {size = 48, mid = true, wrap = false}), K.bold(Words.t("turn.phone"), {size = 18, mid = true, col = Color("f3e7d3")})], 14)
	var m := K.inset(K.mid(say), 24)
	say.custom_minimum_size.x = 250
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	p.add_child(m)
	return p


## Shows a page by its name (pages/<name>.gd); the same page again only gets the new facts.
## bare: it lies over a 3D view, with no iron behind it.
func show_page(name: String, state: Dictionary, bare := false) -> Control:
	ground.visible = not bare
	if shown[0] != name or not page:
		if page:
			safe.remove_child(page)
			page.queue_free()
		page = page_of(name).new()
		page.name = "Page"
		page.asked.connect(func(what: String, with: Dictionary) -> void: asked.emit(what, with))
		safe.add_child(page)
		# (Pages lay themselves out by their size, which a new one would only know a moment later.)
		var e := edges()
		page.size = Vector2(get_window().size) / get_window().content_scale_factor - Vector2(e[0] + e[2], e[1] + e[3])
	shown = [name, state]
	_make_room()
	page.show_state(state)
	_fingers()
	return page


# The fingers of a view of the world (touch/fingers.gd) hear nothing while something lies over it.
func _fingers() -> void:
	if page and page.get("hands") and page.hands.active != (over == null):
		page.hands.set_active(over == null)


## Shows a dialog over the page, or with no name takes it away.
func show_over(name := "", state := {}) -> Control:
	if over and (name.is_empty() or shown_over[0] != name):
		over.queue_free()
		over = null
	shown_over = [name, state]
	if name.is_empty():
		_fingers()
		return null
	if not over:
		over = page_of(name).new()
		over.name = "Over"
		over.asked.connect(func(what: String, with: Dictionary) -> void: asked.emit(what, with))
		add_child(over)
		over.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		_inset(over)
	over.show_state(state)
	_fingers()
	return over


# ---------- a warning that stays ----------

## Shows a warning above the page, which moves down for it; over a battle, which fills the screen, it lies at the top
## right. null takes it away.
func put_notice(what: Control) -> void:
	if notice:
		notice.queue_free()
	notice = what
	if notice:
		add_child(notice)
		# (How high it is shows only once its words are set in lines.)
		notice.minimum_size_changed.connect(func() -> void: _make_room.call_deferred())
	_make_room()


## The strips at the sides that a page keeps clear of: the phone's own, and the warning's above.
func edges() -> Array:
	var e := Screen.edges(get_window())
	return [e[0], e[1] + above, e[2], e[3]]


func _make_room() -> void:
	if not is_inside_tree():
		return
	above = 0.0
	if notice:
		var e := Screen.edges(get_window())
		var wide: float = get_window().size.x / get_window().content_scale_factor - e[0] - e[2]
		var battle: bool = shown[0] == "battle"
		var w := minf(460, wide - HEAD - 8) if battle else wide - 16
		notice.custom_minimum_size.x = w
		var h := notice.get_combined_minimum_size().y
		notice.position = Vector2(e[0] + wide - 8 - w, e[1] + 6)
		notice.size = Vector2(w, h)
		notice.z_index = 60
		above = 0.0 if battle else h + 10
	K.margins(safe, edges())
	if over:
		_inset(over)


func _inset(c: Control) -> void:
	var e := edges()
	c.offset_left = e[0]
	c.offset_top = e[1]
	c.offset_right = -e[2]
	c.offset_bottom = -e[3]


## The text size of the settings: everything on the screen is set again in it.
func set_text_size(to: float) -> void:
	Iron.set_size(to)
	theme = Iron.theme()
	if page:
		page.show_state(shown[1])
	if over:
		over.show_state(shown_over[1])
