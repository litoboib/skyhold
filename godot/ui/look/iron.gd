# The menus' look: forged iron and gold (the owner's choice, 25 December 2026), with the colours and
# drawn details of css/looks/iron.css and frame.css. Every box, letter size and colour of a screen
# comes from here. All sizes are in the screen's own points (a phone held sideways is 640 to 900 wide).
const Box := preload("res://ui/look/box.gd")

const INK := Color("ece5d6")
const MUTE := Color("b7ae9b")
const GROUND_INK := Color("e8e1d2")
const GROUND_MUTE := Color("aea692")
const LINE := Color("4a4437")
const TITLE := Color("e6c27a")
const NUM := Color("ffd47a")
const STAR := Color("f0b94e")
const TRIM := Color("d2a957")
const TRIM2 := Color("8a6a34")
const RING := Color("ffd98a")
const GO_INK := Color("1f1405")
const OFF_INK := Color("a59d8c")
const ON_INK := Color("ffdf9c")
const BAD := Color("f09a84")
const GOOD := Color("8fd6a3")
const HP := Color("5fae74")
const RED := Color("b5322a")
const BLUE := Color("3f7ae0")
const ROLE := {
	tank = Color("5b7fb8"),
	healer = Color("3fa86a"),
	damage = Color("c4553c"),
	enhancer = Color("d9a43a"),
	sabotager = Color("8a5bb8"),
}

const PLAIN := preload("res://ui/fonts/nunito-sans-400.woff2")
const BOLD := preload("res://ui/fonts/nunito-sans-700.woff2")
const HEAD := preload("res://ui/fonts/medievalsharp-400.woff2")
const LIT := preload("res://ui/fonts/pictures-lit.ttf")
const DARK := preload("res://ui/fonts/pictures-ink.ttf")

## The text size of the settings: 1, 1.15, 1.3, or more. Change it with set_size().
static var ts := 1.0
static var made := {}  # the letters and the theme, once made


static func set_size(size: float) -> void:
	ts = clampf(size, 1, 2)
	made.erase("theme")


## Letters: "plain", "bold" or "head" (titles). dark: their pictures are for gold buttons and paper.
static func font(kind := "plain", dark := false) -> Font:
	var key := kind + str(dark)
	if not made.has(key):
		var f := FontVariation.new()
		f.base_font = {plain = PLAIN, bold = BOLD, head = HEAD}[kind]
		# (What titles lack, letters of other alphabets among them, comes from the plain ones, then the phone.)
		f.fallbacks = [DARK if dark else LIT, BOLD if kind == "head" else PLAIN]
		made[key] = f
	return made[key]


## A letter size as set on the text size setting.
static func px(size: float) -> int:
	return maxi(1, roundi(size * ts))


# ---------- boxes ----------
static func box(o: Dictionary, pad: Variant = 0) -> Box:
	var b := Box.new()
	for k: String in o:
		b.set(k, o[k])
	return padded(b, pad)


## Room within a box: one number, [sideways, up and down], or [left, top, right, bottom].
static func padded(b: StyleBox, pad: Variant) -> StyleBox:
	var p: Array = pad if pad is Array else [pad, pad]
	if p.size() == 2:
		p = [p[0], p[1], p[0], p[1]]
	b.content_margin_left = p[0]
	b.content_margin_top = p[1]
	b.content_margin_right = p[2]
	b.content_margin_bottom = p[3]
	return b


const LOOKS := {
	# The whole screen's ground, and the rail of tabs.
	ground = {top = Color("17191d"), low = Color("0c0d10"), grain = true, round = 0.0},
	rail = {top = Color("0b0c0e"), low = Color("1b1d21"), side = true, grain = true, round = 0.0},
	# Plates: the cards a page is made of.
	plate = {top = Color("262a30"), low = Color("1a1c20"), edge = Color("4d4a42"), lines = [[1, 2, Color(0, 0, 0, 0.3)]], lit = Color(1, 1, 1, 0.08)},
	plate_big =
	{
		top = Color("262a30"),
		low = Color("1a1c20"),
		edge = Color("4d4a42"),
		lines = [[1, 2, Color(0, 0, 0, 0.3)]],
		lit = Color(1, 1, 1, 0.08),
		corners = true
	},
	empty = {edge = Color("4b473e"), dashed = true},
	inner = {top = Color(0, 0, 0, 0.2), low = Color(0, 0, 0, 0.2), edge = LINE},
	# Slabs: dialogs and what lies over the town.
	slab =
	{
		top = Color("1d1f24"),
		low = Color("111215"),
		grain = true,
		edge = TRIM2,
		lines = [[1, 2, Color("08090b")], [3, 1, Color("3a372f")]],
		corners = true,
		round = 3.0
	},
	slab_plain = {top = Color("1d1f24"), low = Color("111215"), grain = true, edge = TRIM2},
	head = {top = Color("2b2e34"), low = Color("17191d"), round = 0.0},
	glass = {top = Color("121417eb"), low = Color("121417eb"), edge = Color("5d594f")},
	# Panes: what lies over a fight, seen through a little.
	pane = {top = Color("262a30ef"), low = Color("131518ef"), edge = TRIM2, lit = Color(1, 1, 1, 0.12), round = 3.0},
	night = {top = Color("1d293c"), low = Color("101522"), edge = Color("758eaf"), lit = Color(1, 1, 1, 0.12), round = 3.0},
	shade = {top = Color(0, 0, 0, 0.72), low = Color(0, 0, 0, 0.72), edge = Color(0.82, 0.66, 0.34, 0.45), round = 3.0},
	groove = {top = Color("0b0c0e"), low = Color("0b0c0e"), edge = Color("3f3f3f"), round = 1.0},
	chip = {top = Color("17191d"), low = Color("17191d"), edge = Color("5d594f")},
	# Buttons: plain, chosen, the one thing to do, not now, and what cannot be undone.
	btn = {top = Color("343941"), low = Color("1e2126"), edge = Color("5d594f"), lines = [[1, 2, Color(0, 0, 0, 0.3)]], lit = Color(1, 1, 1, 0.14)},
	btn_down = {top = Color("1e2126"), low = Color("2b2f36"), edge = Color("e0b862"), lines = [[1, 2, Color(0, 0, 0, 0.3)]]},
	on = {top = Color("4a3a1c"), low = Color("2a2010"), edge = Color("e0b862"), lines = [[1, 2, Color("120d05")]], under = TRIM},
	go = {top = Color("ecca80"), low = Color("b9883a"), edge = Color("ffe5ae"), lines = [[1, 2, Color("6b4a18")]]},
	go_down = {top = Color("b9883a"), low = Color("d6b064"), edge = Color("ffe5ae"), lines = [[1, 2, Color("6b4a18")]]},
	off = {top = Color("25272b"), low = Color("25272b"), edge = Color("45433d")},
	stop = {top = Color("97271c"), low = Color("5c130d"), edge = Color("d9776a"), lines = [[1, 2, Color(0, 0, 0, 0.3)]]},
	stop_down = {top = Color("5c130d"), low = Color("7a1d14"), edge = Color("d9776a"), lines = [[1, 2, Color(0, 0, 0, 0.3)]]},
	field = {top = Color(0, 0, 0, 0.6), low = Color(0, 0, 0, 0.6), edge = TRIM2},
}


static func look(name: String, pad: Variant = 0) -> Box:
	return box(LOOKS[name], pad)


# ---------- the theme ----------
const BUTTON_PAD := [12, 7]


## The look for every plain control of Godot, in the text size set now.
static func theme() -> Theme:
	if made.has("theme"):
		return made.theme
	var th := Theme.new()
	made["theme"] = th
	th.default_font = font()
	th.default_font_size = px(14)
	th.set_color("font_color", "Label", INK)
	for kind: Array in [["Button", "btn", "btn_down", INK], ["GoButton", "go", "go_down", GO_INK], ["StopButton", "stop", "stop_down", Color("fff3e6")]]:
		var k: String = kind[0]
		if k != "Button":
			th.set_type_variation(k, "Button")
		var plain := look(kind[1], BUTTON_PAD)
		var down := look(kind[2], BUTTON_PAD)
		th.set_stylebox("normal", k, plain)
		th.set_stylebox("hover", k, plain)
		th.set_stylebox("pressed", k, down)
		th.set_stylebox("hover_pressed", k, down)
		th.set_stylebox("disabled", k, look("off", BUTTON_PAD))
		th.set_stylebox("focus", k, box({edge = RING, wide = 3.0}))
		th.set_font("font", k, font("bold", k == "GoButton"))
		th.set_font_size("font_size", k, px(14))
		for c: String in ["font_color", "font_hover_color", "font_focus_color", "font_pressed_color", "font_hover_pressed_color"]:
			th.set_color(c, k, kind[3])
		th.set_color("font_disabled_color", k, OFF_INK)
	# A button that stays chosen (tabs, formations, filters).
	th.set_type_variation("Choice", "Button")
	for s: String in ["pressed", "hover_pressed"]:
		th.set_stylebox(s, "Choice", look("on", BUTTON_PAD))
	th.set_color("font_pressed_color", "Choice", ON_INK)
	th.set_color("font_hover_pressed_color", "Choice", ON_INK)
	# One with no box of its own.
	th.set_type_variation("Bare", "Button")
	for s: String in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		th.set_stylebox(s, "Bare", StyleBoxEmpty.new())
	for k: String in ["PanelContainer", "Panel"]:
		th.set_stylebox("panel", k, look("plate", 10))
	th.set_stylebox("panel", "ScrollContainer", StyleBoxEmpty.new())
	th.set_constant("line_spacing", "Label", 0)
	for k: String in ["VBoxContainer", "HBoxContainer"]:
		th.set_constant("separation", k, 8)
	# Bars to slide, thin and out of the way.
	for k: String in ["VScrollBar", "HScrollBar"]:
		var grab := box({top = Color("8a6a34b0"), low = Color("8a6a34b0"), round = 2.0}, 2)
		th.set_stylebox("scroll", k, StyleBoxEmpty.new())
		for s: String in ["grabber", "grabber_highlight", "grabber_pressed"]:
			th.set_stylebox(s, k, grab)
	var field := look("field", [10, 6])
	th.set_stylebox("normal", "LineEdit", field)
	th.set_stylebox("focus", "LineEdit", box({edge = RING, wide = 2.0}, [10, 6]))
	th.set_color("font_color", "LineEdit", INK)
	th.set_color("caret_color", "LineEdit", RING)
	th.set_font_size("font_size", "LineEdit", px(16))
	th.set_color("default_color", "RichTextLabel", INK)
	th.set_font("normal_font", "RichTextLabel", font())
	th.set_font("bold_font", "RichTextLabel", font("bold"))
	th.set_font("italics_font", "RichTextLabel", font("head"))
	for s: String in ["normal_font_size", "bold_font_size", "italics_font_size"]:
		th.set_font_size(s, "RichTextLabel", px(14))
	th.set_stylebox("normal", "RichTextLabel", StyleBoxEmpty.new())
	th.set_stylebox("panel", "PopupPanel", look("slab_plain", 6))
	return th
