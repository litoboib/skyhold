# The player's settings, kept on the device between visits (js/settings.js), and what follows from them.
extends RefCounted

const Device := preload("res://rules/town/device.gd")
const Drift := preload("res://ui/look/drift.gd")

const FILE := "settings.json"
const SIZES := [1.0, 1.15, 1.3]

## A trial build says here what a photo of the settings should show of the phone (ui/start/start.gd).
static var trial := Callable()
## And what its button there does: [its words, the deed], or none.
static var trial_go := []
static var trial_room := []  # the same for the test room
static var trial_big := []  # and for the big fight
static var trial_rise := []  # and for an area on trial (start/rise.gd)
static var trial_heath := []  # and for the second one
static var SET := {master = 80.0, music = 60.0, sfx = 80.0, muted = false, anim = true}


static func bring() -> void:
	var raw: Variant = Device.read(FILE)
	if raw is PackedByteArray:
		var had: Variant = JSON.parse_string(raw.get_string_from_utf8())
		if had is Dictionary:
			# (There is no switch for the 3D view any more, the owner, 27 December 2026: whoever had it off gets it back.)
			had.erase("t3d")
			SET.merge(had, true)
	_moving()
	draws()


## How good the 3D views are drawn (scenes/paint/quality.gd): as chosen, or by what this device keeps up with.
static func draws() -> void:
	Quality.set_level(str(SET.get("gfx", "auto")))


# Animations on or off: of the screens, and of the battles' 3D view.
static func _moving() -> void:
	Drift.moves = SET.get("anim", true)
	Fray.moves = Drift.moves


static func put(key: String, value: Variant) -> void:
	SET[key] = value
	if key == "gfx" and str(value) == "auto" or key == "lead" and str(value) == "tap":
		SET.erase(key)
	_moving()
	if key == "gfx":
		draws()
	keep()


static func keep() -> void:
	Device.write(FILE, JSON.stringify(SET).to_utf8_buffer())


static func text_size() -> float:
	var ts := float(SET.get("ts", 1))
	for s: float in SIZES:
		if is_equal_approx(s, ts):
			return s
	return 1.0


static func page() -> Dictionary:
	return {set = SET, gfxHere = Quality.here(), trial = trial.call() if trial else "", trialGo = trial_go[0] if trial_go else "", trialRoom = trial_room[0] if trial_room else "", trialBig = trial_big[0] if trial_big else "", trialRise = trial_rise[0] if trial_rise else "", trialHeath = trial_heath[0] if trial_heath else "", version = str(ProjectSettings.get_setting("application/config/version", "")), errors = 0}
