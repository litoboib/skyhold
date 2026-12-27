# The player's settings, kept on the device between visits (js/settings.js), and what follows from them.
extends RefCounted

const Device := preload("res://rules/town/device.gd")
const Drift := preload("res://ui/look/drift.gd")

const FILE := "settings.json"
const SIZES := [1.0, 1.15, 1.3]

static var SET := {master = 80.0, music = 60.0, sfx = 80.0, muted = false, anim = true, t3d = true}


static func bring() -> void:
	var raw: Variant = Device.read(FILE)
	if raw is PackedByteArray:
		var had: Variant = JSON.parse_string(raw.get_string_from_utf8())
		if had is Dictionary:
			SET.merge(had, true)
	_moving()


# Animations on or off: of the screens, and of the battles' 3D view.
static func _moving() -> void:
	Drift.moves = SET.get("anim", true)
	Fray.moves = Drift.moves


static func put(key: String, value: Variant) -> void:
	SET[key] = value
	if key == "gfx" and str(value) == "auto" or key == "lead" and str(value) == "tap":
		SET.erase(key)
	_moving()
	keep()


static func keep() -> void:
	Device.write(FILE, JSON.stringify(SET).to_utf8_buffer())


## Whether the town and what is in it are shown in 3D ("3D view").
static func solid() -> bool:
	return SET.get("t3d", true) != false


static func text_size() -> float:
	var ts := float(SET.get("ts", 1))
	for s: float in SIZES:
		if is_equal_approx(s, ts):
			return s
	return 1.0


static func page() -> Dictionary:
	return {set = SET, version = str(ProjectSettings.get_setting("application/config/version", "")), errors = 0}
