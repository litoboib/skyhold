# Settings (js/settingsview.js), two columns.
# state: { set: { master, music, sfx, muted, anim, gfx, lead, ts }, gfxHere, version, errors, trial: words, trialGo, trialRoom, trialBig: the buttons of a trial build,
#   reset: whether the town can be given up now (today's game has Start over under every page) }
# Asks "set" { key, value }, "errors_copy", "errors_clear", "trial_go", "trial_room", "trial_big", "trial_rise", "trial_heath", "restart", "close".
extends "res://ui/pages/dialog.gd"

const Slide := preload("res://ui/look/slide.gd")


func build() -> void:
	var s: Dictionary = state.set
	var all: Array = [volume("master", "set.master"), volume("music", "set.music"), volume("sfx", "set.sfx")]
	all.append(tick("set.mute", s.get("muted", false), "muted"))
	all.append(tick("set.anim", s.get("anim", true) != false, "anim"))
	if state.get("gfxHere"):
		all.append(
			pick(
				"set.gfx",
				"gfx",
				[["auto", t("set.gfx.autoHere", {level = state.gfxHere})], ["low", t("set.gfx.low")], ["medium", t("set.gfx.medium")], ["high", t("set.gfx.high")]],
				s.get("gfx", "auto") if s.get("gfx") else "auto"
			)
		)
	all.append(pick("set.lead", "lead", [["tap", t("set.lead.tap")], ["self", t("set.lead.self")]], s.get("lead", "tap") if s.get("lead") else "tap"))
	all.append(pick("set.text", "ts", [[1.0, t("set.text.normal")], [1.15, t("set.text.large")], [1.3, t("set.text.larger")]], float(s.get("ts", 1)) if s.get("ts") else 1.0))
	var g := K.grid(all, 180, 4, 2)
	g.least = 200
	g.across = 20
	var rest: Array = [K.words(t("set.musicLater"), {size = 13, col = Iron.MUTE}), K.words(t("set.version", {v = state.get("version", "")}), {size = 13, col = Iron.MUTE})]
	if state.get("trial"):
		rest.append(K.words(state.trial, {size = 13, col = Iron.MUTE}))
	if state.get("trialGo"):
		rest.append(K.button(state.trialGo, asks("trial_go"), {wrap = true}))
	if state.get("trialRoom"):
		rest.append(K.button(state.trialRoom, asks("trial_room"), {wrap = true}))
	if state.get("trialBig"):
		rest.append(K.button(state.trialBig, asks("trial_big"), {wrap = true}))
	if state.get("trialRise"):
		rest.append(K.button(state.trialRise, asks("trial_rise"), {wrap = true}))
	if state.get("trialHeath"):
		rest.append(K.button(state.trialHeath, asks("trial_heath"), {wrap = true}))
	if state.get("errors", 0):
		rest.append(K.words(t("set.errors") + ": " + str(state.errors)))
		rest.append(K.row([K.go(t("set.errors.copy"), asks("errors_copy")), K.go(t("set.errors.clear"), asks("errors_clear"))]))
	rest.append(K.go(t("set.done"), asks("close")))
	if state.get("reset"):
		var over := K.button(t("set.reset"), asks("restart"), {kind = "bare", low = 44, fill = false, wrap = false, size = 13})
		over.name = "StartOver"
		over.add_theme_color_override("font_color", Iron.MUTE)
		rest.append(over)
	slab(
		K.col(
			[
				K.row([K.title(t("set.title"), 22), K.button("✕", asks("close"), {fill = false, name = t("set.close")})]),
				body(K.inset(K.col([g] + rest), [0, 0, 8, 0])),
			],
			0
		),
		600,
		"close"
	)


func volume(key: String, name: String) -> Control:
	var s := Slide.new()
	s.value = float(state.set.get(key, 80))
	s.off = state.set.get("muted", false)
	var says := K.bold(str(int(s.value)) + "%", {wrap = false})
	s.moved.connect(func(to: float) -> void: says.text = str(int(to)) + "%")
	s.done.connect(func(to: float) -> void: ask("set", {key = key, value = to}))
	return K.col([K.row([K.words(t(name)), says]), s], 0)


func tick(name: String, on: bool, key: String) -> Button:
	var b := K.button("", asks("set", {key = key, value = not on}), {kind = "bare", low = 44})
	var box := Panel.new()
	box.custom_minimum_size = Vector2(22, 22)
	box.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	box.add_theme_stylebox_override("panel", Iron.look("on" if on else "btn"))
	if on:
		var mark := K.words("✓", {size = 15, col = Iron.RING, mid = true, wrap = false})
		mark.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		box.add_child(mark)
	return K.holding(b, K.row([box, K.words(t(name))]))


func pick(name: String, key: String, list: Array, now: Variant) -> Control:
	return K.col([K.words(t(name)), Pick.make(list, now, func(v: Variant) -> void: ask("set", {key = key, value = v}))], 4)


const Pick := preload("res://ui/look/pick.gd")
