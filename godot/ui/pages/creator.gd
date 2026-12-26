# Making the town's hero (js/hero.js), in a town whose hero has died or that never had one.
# state: { c: the hero so far, sign: their role's, name, sub: stars, role and the rest, intro, parts: [ look/parts.gd ],
#   why: what is still missing, or "" }
# Asks "appearance", "go", "later", and what the parts ask.
extends "res://ui/pages/dialog.gd"

const Parts := preload("res://ui/look/parts.gd")


func build() -> void:
	var disc := Panel.new()
	disc.custom_minimum_size = Vector2(54, 54)
	disc.mouse_filter = Control.MOUSE_FILTER_IGNORE
	disc.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	disc.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	disc.add_theme_stylebox_override("panel", Iron.box({top = Color("2a2f33"), low = Color("15181a"), edge = Color(state.c.col), wide = 4.0, round = 27.0}))
	var sign := K.words(state.sign, {size = 22 / Iron.ts, mid = true, wrap = false})
	sign.set_meta("small", true)
	disc.add_child(sign)
	sign.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	sign.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	var crest := K.words(state.c.crest, {size = 13 / Iron.ts, mid = true, wrap = false})
	crest.set_meta("small", true)
	var spot := K.panel("plate", crest, 0)
	spot.add_theme_stylebox_override("panel", Iron.box({top = Color(state.c.col), low = Color(state.c.col), edge = Color("15181a"), wide = 2.0, round = 12.0}))
	spot.set_meta("over", true)
	crest.set_meta("over", true)
	crest.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	disc.add_child(spot)
	spot.position = Vector2(34, 34)
	spot.size = Vector2(24, 24)
	var who := K.row([disc, K.col([K.bold(state.name, {size = 18}), K.words(state.sub, {size = 13, col = Iron.MUTE})], 0)], 12)
	var inside := K.col([K.mute(state.intro), who, K.button(t("look.customize"), asks("appearance"), {low = 44})] + Parts.make(state.parts, ask), 8)
	var foot: Array = [K.button(t("hero.later"), asks("later"), {fill = false, low = 46, size = 13, wrap = false}), K.go(t("hero.raise"), asks("go"), {low = 46, size = 15, off = state.why != ""})]
	var all: Array = [K.title(t("hero.yours"), 19), K.rule(), body(K.inset(inside, [0, 0, 8, 4])), K.rule()]
	if state.why:
		all.append(K.words(state.why, {size = 13, col = Iron.BAD}))
	slab(K.col(all + [K.row(foot, 8)], 6), 600)
