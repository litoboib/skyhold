# Holds the screens: one page at a time, what is asked over it, and the word to turn the phone. The
# game's scenes put this over their 3D view; what a player asks for on any of them comes out of `asked`.
extends Control

const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
const Screen := preload("res://ui/screen.gd")
const Words := preload("res://ui/words.gd")
const PAGES := "res://ui/pages/%s.gd"

signal asked(what: String, with: Dictionary)

var safe := MarginContainer.new()  # within the phone's edges
var ground := Panel.new()  # the iron behind a page (none over a 3D view)
var page: Control
var over: Control  # a dialog, or null
var turn: Control
var shown := ["", {}]
var shown_over := ["", {}]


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


## Android's back button asks "phone_back", with what is open: it does not shut the game by itself.
func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_GO_BACK_REQUEST:
		asked.emit("phone_back", {page = shown[0], over = shown_over[0]})


func fit() -> void:
	Screen.fit(get_window())
	theme = Iron.theme()
	K.margins(safe, Screen.edges(get_window()))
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
		page = load(PAGES % name).new()
		page.name = "Page"
		page.asked.connect(func(what: String, with: Dictionary) -> void: asked.emit(what, with))
		safe.add_child(page)
		# (Pages lay themselves out by their size, which a new one would only know a moment later.)
		var e := Screen.edges(get_window())
		page.size = Vector2(get_window().size) / get_window().content_scale_factor - Vector2(e[0] + e[2], e[1] + e[3])
	shown = [name, state]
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
		over = load(PAGES % name).new()
		over.name = "Over"
		over.asked.connect(func(what: String, with: Dictionary) -> void: asked.emit(what, with))
		add_child(over)
		over.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		var e := Screen.edges(get_window())
		over.offset_left = e[0]
		over.offset_top = e[1]
		over.offset_right = -e[2]
		over.offset_bottom = -e[3]
	over.show_state(state)
	_fingers()
	return over


## The text size of the settings: everything on the screen is set again in it.
func set_text_size(to: float) -> void:
	Iron.set_size(to)
	theme = Iron.theme()
	if page:
		page.show_state(shown[1])
	if over:
		over.show_state(shown_over[1])
