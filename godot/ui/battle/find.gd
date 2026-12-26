# "They found something": the card with the party's question (js/findsview.js). In the field it lies
# over the fight, which goes on; in town it is a dialog (pages/find.gd) made of the same.
#   ask: { kind, title, text, answers: [ { k, label, sub, danger, off } ], wait (0 to 1), say, ownway }
#   Asks "answer" { k }; "aside".
extends PanelContainer

const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")
const Words := preload("res://ui/words.gd")
## The card comes up where people tap to walk and to strike: for so long its answers do nothing.
const WAIT := 0.6

signal asked(what: String, with: Dictionary)
var ask := {}
var field := false
var narrow := false
var bar: Control
var say: Label
var answers: Array[Button] = []
var since := 0
var list: ScrollContainer


func put(to: Dictionary, in_field: bool, little: bool) -> void:
	var live := ["wait", "say"]
	var same := field == in_field and narrow == little and not ask.is_empty()
	for k: String in to:
		same = same and (k in live or ask.get(k) == to[k])
	if ask.get("title") != to.title or ask.get("kind") != to.kind:
		since = Time.get_ticks_msec()
	ask = to
	field = in_field
	narrow = little
	if not same:
		build()
	bar.set_share(to.get("wait", 0.0))
	say.text = to.get("say", "")


func px(size: float) -> float:
	# (On a phone its words fit the room there, whatever size is set.)
	return size / Iron.ts if field and get_viewport_rect().size.y <= 480 else size


func build() -> void:
	K.clear(self)
	answers.clear()
	var low := field and get_viewport_rect().size.y <= 480
	add_theme_stylebox_override("panel", Iron.box({top = Color("1b2c31"), low = Color("101518"), edge = Color("8fb0ad"), round = 6.0, glow = Color(0, 0, 0, 0.4)}, 1))
	mouse_filter = MOUSE_FILTER_STOP
	var shut := K.button("✕", answer.bind("aside"), {kind = "bare", fill = false, size = px(17), name = Words.t("find.later")})
	var title := K.bold(ask.title, {size = px(16 if narrow else 18), col = Color("ffdf9f")})
	var pic := K.pic("find:" + ask.kind, 34 if narrow else 100, 45 if narrow else 0.0)
	var head := K.row([pic, title, shut] if narrow else [title, shut], 6)
	var in_it := K.col([], 5 if low else 7)
	in_it.add_child(K.words(ask.text, {size = px(12 if narrow else 14), col = Color("efe7d8")}))
	for a: Dictionary in ask.answers:
		var sub := K.rich(("[color=#ffa98c][b]⚠ %s[/b][/color] " % Words.t("find.danger") if a.get("danger") else "") + K.plain(a.sub), {size = px(11 if narrow else 12.5), col = Color("e6d9bf")})
		var b := K.card(K.col([K.bold(a.label, {size = px(14 if narrow else 16), col = Color("fff1d4")}), sub], 0), answer.bind(a.k), "btn", [10, 4])
		var look := Iron.box({top = Color("4a3a26"), low = Color("2a2119"), edge = Color("d3a764"), round = 4.0})
		for s: String in ["normal", "hover", "pressed", "hover_pressed", "disabled"]:
			b.add_theme_stylebox_override(s, look)
		b.disabled = a.get("off", false)
		b.modulate.a = 0.55 if b.disabled else 1.0
		b.custom_minimum_size.y = maxf(b.custom_minimum_size.y, 46 if low else 54)
		answers.append(b)
		in_it.add_child(b)
	list = K.scroll(in_it)
	list.name = "Answers"
	list.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER
	bar = K.bar(0, Color("abede9"), "", 4)
	say = K.words("", {size = px(12), col = Color("b9cfcb")})
	var foot := K.row([K.col([bar, say], 2)], 10)
	if not ask.get("ownway"):
		foot.add_child(K.button(Words.t("find.leave"), answer.bind("leave"), {size = px(13), fill = false, wide = 88}))
	var side := K.inset(K.col([head, list, foot], 3), [9, 3, 9, 6])
	if narrow:
		add_child(side)
		return
	var row := K.row([pic, side], 0)
	pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pic.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	pic.clip_contents = true
	K.grow(pic, 0.26 if low else 0.34)
	K.grow(side, 0.74 if low else 0.66)
	add_child(row)


## How high it would be with all its words in sight.
func whole() -> float:
	list.custom_minimum_size.y = 0
	return get_combined_minimum_size().y + list.get_child(0).get_combined_minimum_size().y


func answer(k: String) -> void:
	if k == "aside":
		asked.emit("aside", {})
	elif not field or Time.get_ticks_msec() - since > WAIT * 1000:
		asked.emit("answer", {k = k})
