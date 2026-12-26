# Whoever you talk to in the town's streets (js/talkbox.js): their framed face, their name and post, and
# their words on parchment, a few lines at a time; above it at the right what you can answer.
# talk: { c: who (their face), name, stars, post, line, note, acts: [ taps ], more: whether they go on after it }
# Says asked("act", ...) for an answer, "next" when their last line is read.
extends Control

signal asked(what: String, with: Dictionary)
const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
const Face := preload("res://ui/face.gd")
const Words := preload("res://ui/words.gd")
const INK := Color("3d2516")

var talk := {}
var page := 0
var lines := 3
var box: Control
var roll: Control
var hole: Control
var next: Button


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_anchors_preset(PRESET_FULL_RECT)


func put(to: Dictionary) -> void:
	if to.get("line") != talk.get("line"):
		page = 0
	talk = to
	build()


func _ready() -> void:
	resized.connect(build)


func build() -> void:
	K.clear(self)
	if talk.is_empty() or size.x < 50:
		return
	lines = 2 if size.y <= 460 else 3
	var high := roundf((19 if lines == 2 else 21) * Iron.ts * 1.08)
	var words := K.rich(talk.line, {size = 14.5 if lines == 2 else 15.5, col = INK, dark = true})
	words.add_theme_font_override("normal_font", Iron.font("bold", true))
	roll = K.col([words], 0)
	if talk.get("note"):
		roll.add_child(K.words(talk.note, {size = 12.5, col = Color("6f4a26"), dark = true}))
	hole = Control.new()
	hole.clip_contents = true
	hole.mouse_filter = MOUSE_FILTER_IGNORE
	hole.custom_minimum_size.y = high * lines
	hole.add_child(roll)
	var name := K.title(talk.name, 18, {col = INK, wrap = false, dark = true})
	name.size_flags_horizontal = Control.SIZE_FILL
	var head := K.row([name], 6)
	if talk.get("stars"):
		head.add_child(K.words("★".repeat(int(talk.stars)), {size = 11, wrap = false, col = Color("8a5a1c"), dark = true}))
	if talk.get("post"):
		head.add_child(K.words("[%s]" % talk.post, {size = 13, wrap = false, col = Color("8a5a1c"), dark = true}))
	var sheet := K.panel("plate", K.col([head, K.rule(Color("5d3c1e80")), hole], 3), [18, 7, 18, 8])
	sheet.add_theme_stylebox_override("panel", paper())
	var face_high := high * lines + 41
	var face := TextureRect.new()
	face.texture = Face.close(talk.c, face_high)
	face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	face.custom_minimum_size = Vector2(face_high, face_high)
	face.mouse_filter = MOUSE_FILTER_IGNORE
	sheet.size_flags_horizontal = SIZE_EXPAND_FILL
	box = K.panel("plate", K.row([face, sheet], 3), 2)
	box.add_theme_stylebox_override("panel", Iron.box({top = Color("17130f"), low = Color("17130f"), edge = Color("6f5d42"), round = 3.0}, 3))
	box.name = "TalkBox"
	var all := K.button("", turn, {kind = "bare", name = Words.t("walk.more")})
	K.holding(all, box)
	add_child(all)
	var wide := minf(780, size.x - 20)
	all.size = Vector2(wide, 0)
	var place := func() -> void:
		all.size = Vector2(wide, box.get_combined_minimum_size().y)
		all.position = Vector2((size.x - wide) / 2, size.y - all.size.y - 8)
		roll.size.x = hole.size.x
		show_page()
	all.minimum_size_changed.connect(place, CONNECT_DEFERRED)
	hole.resized.connect(place, CONNECT_DEFERRED)
	next = K.button("", turn, {kind = "bare", fill = false, wide = 48, low = 44, name = Words.t("walk.more")})
	next.draw.connect(arrow)
	all.add_child(next)
	next.set_anchors_and_offsets_preset(PRESET_TOP_RIGHT, PRESET_MODE_MINSIZE)
	next.offset_left = -50
	next.offset_right = -2
	var acts: Array = []
	for a: Dictionary in talk.get("acts", []):
		var with: Dictionary = a.get("with", {})
		var b := K.button(a.t, func() -> void: asked.emit(a.what, with), {size = 13, wrap = true, low = 44 if size.y >= 380 else 40, off = a.get("off", false)})
		acts.append(b)
	if acts:
		var last: Control = acts.pop_back() if acts.size() % 2 else null
		var g := K.col([K.grid(acts, 110, 5, 2)] if acts else [], 5)
		if last:
			g.add_child(last)
		add_child(g)
		var w := 252 + 60 * (Iron.ts - 1)
		var put_acts := func() -> void:
			g.size = Vector2(w, g.get_combined_minimum_size().y)
			g.position = Vector2(all.position.x + wide - w, all.position.y - g.size.y - 7)
		g.minimum_size_changed.connect(put_acts, CONNECT_DEFERRED)
		all.item_rect_changed.connect(put_acts, CONNECT_DEFERRED)
	place.call_deferred()


static func paper() -> StyleBox:
	var s := StyleBoxTexture.new()
	s.texture = preload("res://ui/made/parchment.png")
	s.set_texture_margin_all(12)
	s.set_content_margin_all(8)
	s.content_margin_left = 16
	s.content_margin_right = 16
	return s


func pages() -> int:
	return maxi(1, ceili((roll.get_combined_minimum_size().y - 8) / hole.size.y))


func show_page() -> void:
	page = mini(page, pages() - 1)
	roll.position.y = -page * hole.size.y
	next.queue_redraw()


# An arrow to go on; over a line when that was all.
func arrow() -> void:
	var c := Color("5a3819")
	next.draw_colored_polygon(PackedVector2Array([Vector2(17, 16), Vector2(24, 20), Vector2(31, 16), Vector2(24, 27)]), c)
	if page == pages() - 1 and not talk.get("more"):
		next.draw_rect(Rect2(17, 29, 14, 2), c)


func turn() -> void:
	if page < pages() - 1:
		page += 1
		show_page()
	else:
		asked.emit("next", {})
