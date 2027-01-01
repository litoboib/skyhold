# The small pieces every screen is built from, in the menus' look (look/iron.gd). A screen says what
# it shows; how a plate, a title or a button looks is said once, here.
const Iron := preload("res://ui/look/iron.gd")
const Art := preload("res://ui/art.gd")

## As low as a button may be, for a thumb.
const THUMB := 42.0


# ---------- words ----------
## A line of words. o: size, col, kind ("plain", "bold", "head"), wrap (true), mid, right.
static func words(text: String, o := {}) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", Iron.font(o.get("kind", "plain"), o.get("dark", false)))
	l.add_theme_font_size_override("font_size", Iron.px(o.get("size", 14)))
	l.add_theme_color_override("font_color", o.get("col", Iron.INK))
	if o.get("wrap", true):
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		l.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	if o.get("mid", false):
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	elif o.get("right", false):
		l.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	if o.get("shade", false):
		l.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.9))
		l.add_theme_constant_override("shadow_offset_x", 0)
		l.add_theme_constant_override("shadow_offset_y", 1)
		l.add_theme_constant_override("shadow_outline_size", 3)
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return l


static func bold(text: String, o := {}) -> Label:
	return words(text, merged({kind = "bold"}, o))


static func mute(text: String, o := {}) -> Label:
	return words(text, merged({size = 13, col = Iron.MUTE}, o))


static func title(text: String, size := 18.0, o := {}) -> Label:
	return words(text, merged({kind = "head", size = size, col = Iron.TITLE}, o))


## Words of more than one kind in a line, in BBCode ([b], [i] for the titles' letters, [color]).
static func rich(text: String, o := {}) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	r.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for s: String in ["normal_font_size", "bold_font_size", "italics_font_size"]:
		r.add_theme_font_size_override(s, Iron.px(o.get("size", 14)))
	r.add_theme_color_override("default_color", o.get("col", Iron.INK))
	r.text = "[center]" + text + "[/center]" if o.get("mid", false) else text
	return r


## A name or other words a player typed, safe within rich().
static func plain(text: String) -> String:
	return text.replace("[", "[lb]")


static func merged(a: Dictionary, b: Dictionary) -> Dictionary:
	var out := a.duplicate()
	out.merge(b, true)
	return out


# ---------- buttons ----------
## o: kind ("btn", "go", "stop", "choice", "bare"), size, off, on, wide, wrap, low (its least height), name.
static func button(text: String, tap: Callable, o := {}) -> Button:
	var b := Button.new()
	var kind: String = o.get("kind", "btn")
	b.theme_type_variation = {btn = "", go = "GoButton", stop = "StopButton", choice = "Choice", bare = "Bare"}[kind]
	b.text = text
	b.add_theme_font_size_override("font_size", Iron.px(o.get("size", 14)))
	b.custom_minimum_size = Vector2(maxf(THUMB, o.get("wide", 0)), o.get("low", THUMB))
	b.disabled = o.get("off", false)
	if b.disabled and kind == "go":
		b.add_theme_font_override("font", Iron.font("bold"))
	if kind == "choice":
		b.toggle_mode = true
		b.button_pressed = o.get("on", false)
		# (What is chosen is told by the state shown next, not by the tap itself.)
		b.toggled.connect(func(_on: bool) -> void: b.set_pressed_no_signal(o.get("on", false)))
	if o.get("fill", true):
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	else:
		b.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	if o.get("wrap", false):
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	if o.has("name"):
		b.tooltip_text = o.name
	b.focus_mode = Control.FOCUS_ALL
	b.mouse_filter = Control.MOUSE_FILTER_PASS
	if tap.is_valid():
		b.pressed.connect(tap)
	return b


static func go(text: String, tap: Callable, o := {}) -> Button:
	return button(text, tap, merged({kind = "go"}, o))


## A card that is itself a button: whatever it holds lets the finger through to it.
static func card(inside: Control, tap: Callable, look := "plate", pad: Variant = 8, on := false) -> Button:
	var b := button("", tap, {kind = "bare"})
	var box := Iron.look(look, pad)
	if on:
		box.edge = Iron.RING
		box.wide = 2.0
	for s: String in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
		b.add_theme_stylebox_override(s, box)
	holding(b, inside, [box.content_margin_left, box.content_margin_top, box.content_margin_right, box.content_margin_bottom])
	return b


## Puts other pieces inside a button, which is then never smaller than they need. (A button does not
## grow with what lies in it by itself.)
static func holding(b: Button, inside: Control, pad: Variant = 0) -> Button:
	quiet(inside)
	var hold := MarginContainer.new()
	hold.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hold.set_anchors_preset(Control.PRESET_FULL_RECT)
	margins(hold, pad)
	hold.add_child(inside)
	b.add_child(hold)
	var least := b.custom_minimum_size
	var fit := func() -> void: b.custom_minimum_size = hold.get_combined_minimum_size().max(least)
	hold.minimum_size_changed.connect(fit)
	fit.call()
	return b


## No part of it takes a touch.
static func quiet(c: Node) -> void:
	if c is Control:
		c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	for k in c.get_children():
		quiet(k)


# ---------- laying out ----------
static func fill(box: Node, inside: Array) -> void:
	for c: Variant in inside:
		if c is Node:
			box.add_child(c)


static func col(inside: Array, gap := 8, wide := true) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", gap)
	v.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if wide:
		v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	fill(v, inside)
	return v


static func row(inside: Array, gap := 8) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", gap)
	h.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fill(h, inside)
	return h


## In a row that goes on below when it is full.
static func flow(inside: Array, gap := 8) -> HFlowContainer:
	var h := HFlowContainer.new()
	h.add_theme_constant_override("h_separation", gap)
	h.add_theme_constant_override("v_separation", gap)
	h.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fill(h, inside)
	return h


## In columns as many as fit, each at least so wide (in the text size set).
static func grid(inside: Array, least: float, gap := 8, most := 99) -> Container:
	var g := preload("res://ui/look/columns.gd").new()
	g.least = least
	g.gap = gap
	g.most = most
	g.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	g.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fill(g, inside)
	return g


static func panel(look: String, inside: Control, pad: Variant = 10) -> PanelContainer:
	var p := PanelContainer.new()
	p.add_theme_stylebox_override("panel", Iron.look(look, pad))
	p.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	p.mouse_filter = Control.MOUSE_FILTER_PASS
	p.add_child(inside)
	return p


static func margins(m: MarginContainer, pad: Variant) -> MarginContainer:
	var p: Array = pad if pad is Array else [pad, pad, pad, pad]
	if p.size() == 2:
		p = [p[0], p[1], p[0], p[1]]
	var sides := ["left", "top", "right", "bottom"]
	for i in 4:
		m.add_theme_constant_override("margin_" + sides[i], int(p[i]))
	return m


static func inset(inside: Control, pad: Variant) -> MarginContainer:
	var m := margins(MarginContainer.new(), pad)
	m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	m.mouse_filter = Control.MOUSE_FILTER_IGNORE
	m.add_child(inside)
	return m


static func mid(inside: Control) -> CenterContainer:
	var c := CenterContainer.new()
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.add_child(inside)
	return c


## Empty room: of a size, or whatever is left.
static func gap(high := 0.0, wide := 0.0) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(wide, high)
	c.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if not high and not wide:
		c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		c.size_flags_vertical = Control.SIZE_EXPAND_FILL
	return c


static func rule(col := Iron.LINE) -> ColorRect:
	var r := ColorRect.new()
	r.color = col
	r.custom_minimum_size.y = 1
	r.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


## A page longer than the screen, moved with a finger.
static func scroll(inside: Control, sideways := false) -> ScrollContainer:
	var s := ScrollContainer.new()
	s.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s.size_flags_vertical = Control.SIZE_EXPAND_FILL
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER if sideways else ScrollContainer.SCROLL_MODE_DISABLED
	s.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED if sideways else ScrollContainer.SCROLL_MODE_AUTO
	s.scroll_deadzone = 10
	s.follow_focus = true
	inside.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	s.add_child(inside)
	return s


static func grow(c: Control, share := 1.0, down := false) -> Control:
	c.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	c.size_flags_stretch_ratio = share
	if down:
		c.size_flags_vertical = Control.SIZE_EXPAND_FILL
	return c


## How full something is, with words on it (or none).
static func bar(share: float, fill_col: Color, text := "", high := 22.0) -> Control:
	var b := preload("res://ui/look/bar.gd").new()
	b.share = clampf(share, 0, 1)
	b.col = fill_col
	b.custom_minimum_size.y = high if text.is_empty() else maxf(high, Iron.px(12) * 1.5 + 2)
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if not text.is_empty():
		var l := bold(text, {size = 12, mid = true, wrap = false, col = Color.WHITE})
		l.set_anchors_preset(Control.PRESET_FULL_RECT)
		b.add_child(l)
	return b


## A drawing (art.gd), so many points high.
static func pic(name: String, high: float, wide := 0.0) -> TextureRect:
	var r := TextureRect.new()
	r.texture = Art.get_pic(name, high)
	r.custom_minimum_size = Vector2(wide if wide else high, high)
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	return r


## The mark of a Hardcore town (js/modeview.js): a black pennant with a skull, so high at the usual text size.
const PENNANT := '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="30" viewBox="0 0 24 30"><path d="M2 2h20v25l-10-6-10 6z" fill="#1a1013" stroke="#d8a04c" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 6.2c-3.4 0-5.6 2.3-5.6 5.1 0 1.8.9 3 2.2 3.8v1.8h6.8v-1.8c1.3-.8 2.2-2 2.2-3.8 0-2.8-2.2-5.1-5.6-5.1z" fill="#f0dfc0"/><path d="M9.7 10.1a1.5 1.7 0 1 0 .01 0zM14.3 10.1a1.5 1.7 0 1 0 .01 0zM12 12.9l-.9 1.5h1.8z" fill="#1a1013"/></svg>'


static func pennant(high := 21.0) -> TextureRect:
	var r := TextureRect.new()
	var tall := high * Iron.ts
	r.texture = Art.draw("pennant", PENNANT, tall)
	r.custom_minimum_size = Vector2(tall * 0.8, tall)
	r.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	r.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	r.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	r.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	r.name = "Pennant"
	return r


## The words "Hardcore" beside the pennant, for wherever the town is named.
static func hard_mark(words: String, px := 13.0) -> Control:
	var made := row([pennant(px + 8), bold(words, {size = px, col = Color("ffc9b8"), wrap = false})], 5)
	made.name = "HardMark"
	return made


static func clear(c: Node) -> void:
	for k in c.get_children():
		c.remove_child(k)
		k.queue_free()


## Something that stands free, so wide and as high as that makes it, now and whenever its words change.
## place(c) puts it where it belongs.
static func settle(c: Control, wide: float, place: Callable) -> void:
	var fit := func() -> void:
		if is_instance_valid(c):
			c.size = Vector2(wide, c.get_combined_minimum_size().y)
			place.call(c)
	c.minimum_size_changed.connect(fit, CONNECT_DEFERRED)
	c.size.x = wide
	fit.call_deferred()
