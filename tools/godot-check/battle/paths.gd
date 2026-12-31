## What paths.js asks of today's game, asked of godot/rules/core/guardpath.gd.
extends SceneTree

const State := preload("res://rules/core/state.gd")
const G := preload("res://rules/core/guardpath.gd")
const DIR := "res://"


func _init() -> void:
	var all: Array = JSON.parse_string(FileAccess.get_file_as_string(DIR + "paths.json"))
	var judged := []
	for q: Dictionary in all:
		var c := {name = "Aria"}
		c.merge(q)
		var j := G.judge_path(c, c.get("path"))
		var m: Variant = G.mastery_of(c)
		var placed: Variant = null
		if q.has("put"):
			var p := G.place_skill(c, q.put[0], q.put[1], q.waits)
			placed = [p.error, p.get("pick"), p.get("waits"), p.get("warnings")]
		judged.append([
			j.error, j.warnings, j.active, G.path_rank(c), G.ultimate_of(c), G.path_slots(c), m.id if m else null,
			G.path_open(c), G.path_level(c), G.path_of(c) != null, placed,
		])
	# The player's choices at home, one after another; the champion's path after each.
	State.S = State.fresh()
	var c := {name = "Aria", role = "tank", star = 1.0, tier = 1.0, v = 1.0, lv = 40.0}
	State.S.champs.append(c)
	var steps := []
	var did := func(v: Variant) -> void: steps.append([v, c.get("path").duplicate(true) if c.get("path") else null])
	did.call(G.equip_skill(c, "vanguard_shield_rush", 3))
	did.call(G.choose_mastery(c, "vanguard_bulwark"))
	did.call(G.choose_path(c, "nosuch"))
	did.call(G.choose_path(c, "vanguard"))
	did.call(G.choose_path(c, "vanguard"))
	did.call(G.equip_skill(c, "vanguard_shield_rush", 3))
	did.call(G.equip_skill(c, "vanguard_shield_rush", 2))
	did.call(G.equip_skill(c, "vanguard_shield_rush", 5))
	did.call(G.equip_skill(c, "vanguard_sentry_cut", 1))
	did.call(G.choose_mastery(c, "revenant_long_fuse"))
	did.call(G.choose_mastery(c, "vanguard_bulwark"))
	did.call(G.choose_mastery(c, "vanguard_reprisal"))
	did.call(G.choose_path(c, "revenant"))
	State.RUN.busy = true
	did.call(G.choose_path(c, "gravewarden"))
	did.call(G.equip_skill(c, "revenant_grave_step", 3))
	did.call(G.choose_mastery(c, "revenant_long_fuse"))
	State.RUN.busy = false
	c.lv = 14.0
	did.call(G.choose_path(c, "gravewarden"))
	c.lv = 15.0
	did.call(G.choose_path(c, "gravewarden"))
	did.call(G.equip_skill(c, "gravewarden_knell", 1))
	did.call(G.choose_mastery(c, "gravewarden_shelter"))
	c.role = "healer"
	did.call(G.choose_path(c, "vanguard"))
	var file := FileAccess.open(DIR + "paths-gd.json", FileAccess.WRITE)
	file.store_string(JSON.stringify({judged = judged, steps = steps, v = State.SAVE_V}))
	file.close()
	quit()
