# What is heard, and when (js/audio.js). The sounds are recordings of today's own (ui/made/sounds, made by
# tools/godot-check/ui/sounds.mjs). The rules ask for them with the signal "sound"; blows are told from "fx".
extends Node

const Hooks := preload("res://rules/core/hooks.gd")
const F := preload("res://rules/battle/fight.gd")
const Prefs := preload("res://ui/real/prefs.gd")

const FROM := "res://ui/made/sounds/%s.wav"
const VOICES := 16  # how many are heard at once; after that the oldest stops
const IMPACT := 110  # ms: one blow at most in that time, however many a skill strikes
const HEAL := 350
## The same sound is never quite the same twice running: each a little higher or lower. (Not a tap, a bell or birds.)
const TUNE := [1.0, 0.93, 1.06, 0.97, 1.1, 0.9, 1.03]
const PLAIN := ["tap", "win", "lose", "birds", "crickets", "murmur", "liberate", "bells", "cheer"]

var heard: Array[String] = []  ## the last ones, for checks
var _voices: Array[AudioStreamPlayer] = []
var _next := 0
var _tune := 0
var _streams := {}
var _impact := 0
var _shield := false  # a shield took part of a blow that is yet to be told of
var _heal := 0


func _init() -> void:
	name = "Sound"


func _ready() -> void:
	for i in VOICES:
		var v := AudioStreamPlayer.new()
		add_child(v)
		_voices.append(v)
	Hooks.on("sound", _told)
	Hooks.on("fx", _fx)
	get_tree().node_added.connect(_button)


func _exit_tree() -> void:
	Hooks.off("sound", _told)
	Hooks.off("fx", _fx)
	get_tree().node_added.disconnect(_button)
	for v in _voices:
		v.stop()


static func path(key: String) -> String:
	return FROM % key.replace(":", "-").replace(" ", "_")


## How loud, 0 to 1, as the settings have it.
static func loud() -> float:
	var s := Prefs.SET
	return 0.0 if s.get("muted") else float(s.get("master", 80)) / 100 * float(s.get("sfx", 80)) / 100


# (Whoever falls is heard to as the blow that felled them is seen to land.)
func _told(key: String) -> void:
	if key == "fallen":
		get_parent().fights.noise(null, null, play.bind(key))
	elif key == "blocked":
		# (A shield rings as the blow on it is seen to land, not as it is decided: the rules tell of the blow right after.)
		_shield = true
		_ring.call_deferred()
	else:
		play(key)


# (No blow followed after all: heard now.)
func _ring() -> void:
	if _shield:
		_shield = false
		play("blocked")


func play(key: String) -> void:
	var v := loud()
	if v <= 0:
		return
	if not _streams.has(key):
		_streams[key] = load(path(key)) if ResourceLoader.exists(path(key)) else null
	if _streams[key] == null:
		return
	heard.append(key)
	if heard.size() > 200:
		heard = heard.slice(100)
	var by := _voices[_next]
	for i in VOICES:
		var free := _voices[(_next + i) % VOICES]
		if not free.playing:
			by = free
			break
	_next = (_voices.find(by) + 1) % VOICES
	by.stream = _streams[key]
	by.volume_db = linear_to_db(v)
	by.pitch_scale = 1.0
	if not key in PLAIN:
		by.pitch_scale = TUNE[_tune % TUNE.size()]
		_tune += 1
	by.play()


# Every button of the pages.
func _button(n: Node) -> void:
	if n is BaseButton and get_parent().stage.is_ancestor_of(n):
		n.pressed.connect(play.bind("tap"))


## One of the round buttons under the right thumb was tapped (they are no buttons of Godot's).
func thumb(what: String, with: Dictionary) -> void:
	if (what == "cast" and not with.has("dir") and with.get("off") == null) or what in ["use", "drink"] or (what == "attack" and not with.held):
		play("tap")


func _fx(kind: String, a: Variant = null, from: Variant = null, _colour: Variant = null, heavy: Variant = null, _e: Variant = null, _f: Variant = null) -> void:
	if F.R == null or F.R.auto:
		return
	var now := Time.get_ticks_msec()
	match kind:
		"slam": play("slam")
		"restore":
			if now >= _heal:
				_heal = now + HEAL
				play("heal")
		"hit":
			if _shield:
				_shield = false
				get_parent().fights.noise(a, from, play.bind("blocked"))
			if now >= _impact:
				_impact = now + IMPACT
				get_parent().fights.noise(a, from, play.bind(impact(a, from, heavy == true)))


## What a blow sounds like: by who takes it, what struck it, and whether it kills.
static func impact(on: F.Body, from: Variant, heavy: bool) -> String:
	if on.c:
		return "crush" if heavy else "struck"
	if on.hp <= 0:
		return "slam" if on.boss else "slain"
	if from is F.Body and from.rw:
		return "pierce" if heavy else "arrow"
	if from is F.Body and from.beh in ["ranged", "healer"]:
		return "spell" if heavy else "magic"
	return "crush" if heavy else "clash"
