# What is heard: every sound the game asks for is there, the right one at the right moment, none when they are off, and
# none of a trip that nobody watches.   -- size=844x390
extends "battles.gd"

const Prefs := preload("res://ui/real/prefs.gd")


func heard() -> Array:
	return g.sound.heard


func play() -> void:
	# Each that anything in the game asks for by name.
	var asks := {}
	var re := RegEx.create_from_string("(?:emit\\(\"sound\", |sound\\.play\\(|\\b_?sound\\()(.*)")
	var name := RegEx.create_from_string("\"([\\w: ]+)\"")
	for f in files("res://rules") + files("res://ui"):
		if f.ends_with("real/sound.gd") or f.ends_with("core/hooks.gd"):
			continue
		for m in re.search_all(FileAccess.get_file_as_string(f)):
			for n in name.search_all(m.get_string(1)):
				asks[n.get_string(1)] = f
	for k: String in ["s:", "night", "mistRun"]:  # (in the same lines, but no sounds)
		asks.erase(k)
	for k: String in ["Vigor", "Fury", "Haste", "Ward", "Focus", "Edge", "Pierce", "War Banner", "Slow", "Hex", "Silence", "Wither", "Snare"]:
		asks["s:" + k] = ""
	for k: String in ["slam", "heal", "crush", "struck", "slain", "pierce", "arrow", "spell", "magic", "clash", "tap"]:
		asks[k] = ""
	var none := asks.keys().filter(func(k: String) -> bool: return not ResourceLoader.exists(g.Sound.path(k)))
	ok("each of the %d sounds that are asked for is there %s" % [asks.size(), none], none.is_empty() and asks.size() > 45)
	heard().clear()
	await press("Town")
	# (First the town's mode is asked, in silence; the bells ring once it is founded.)
	ok("a new town: the question of its mode, and no bells yet", g.stage.shown[1].get("look") == "mode" and not "bells" in heard())
	await press(T.t("mode.hardcore"))
	await press(T.t("mode.go.hardcore"))
	ok("founded: the bells", "bells" in heard() and "tap" in heard())
	await ready_town(3)
	heard().clear()
	await rest(4)
	ok("in the streets, birds, crickets or voices (%s)" % [heard()], heard().any(func(k: String) -> bool: return k in ["birds", "crickets", "murmur"]))
	heard().clear()
	await press(T.t("walk.places"))
	ok("a button: one tap", heard().count("tap") == 1)
	g.streets.guide = false
	# A fight.
	g.Taps.act(g, "enter")
	await rest(0.3)
	heard().clear()
	for o: RefCounted in g.F.R.gobs:
		o.atk *= 4
	await fight("the goblin town", 300)
	ok("blows, the button's tap, and how it ends", heard().any(func(k: String) -> bool: return k in ["clash", "crush", "arrow", "pierce", "magic", "spell"]) and "struck" in heard() and "tap" in heard() and ("lose" in heard() or "win" in heard()))
	# A trip that nobody watches.
	if S().champs.is_empty():
		S().champs = [S().bench.pop_front()]
	S().manaCrystals = 50.0
	S().res.merge({food = 400.0, wood = 400.0}, true)
	g.draw()
	await shut()
	g.Taps.act(g, "mist")
	await rest(0.4)
	await press("To town")
	g.Ui.town = "map"
	g.draw()
	await rest(0.2)
	heard().clear()
	for i in 200:
		now += 3000.0
		g.Trip.trip_tick()
	ok("a trip that nobody watches is not heard", g.Trip.trip() == null or heard().is_empty())
	# Off, and softer.
	heard().clear()
	Prefs.SET.muted = true
	g.sound.play("tap")
	ok("muted, nothing is", heard().is_empty())
	Prefs.SET.muted = false
	Prefs.SET.master = 50.0
	Prefs.SET.sfx = 50.0
	g.sound.play("bells")
	var by: Array = g.sound._voices.filter(func(v: AudioStreamPlayer) -> bool: return v.playing and v.stream == g.sound._streams.bells)
	ok("half and half is a quarter as loud", by.size() == 1 and absf(db_to_linear(by[0].volume_db) - 0.25) < 0.01)
	for i in 40:
		g.sound.play("tap")
	ok("many at once do not grow without end", g.sound.get_child_count() == g.Sound.VOICES)


static func files(dir: String) -> Array:
	var out := []
	for f in DirAccess.get_files_at(dir):
		if f.ends_with(".gd"):
			out.append(dir + "/" + f)
	for d in DirAccess.get_directories_at(dir):
		if d != "made" and d != "tests":
			out += files(dir + "/" + d)
	return out
