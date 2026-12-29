# Shows today's towns (towns.json, from samples.js --town) on the real pages of godot/ui/real, and says where
# a page is told something else than today's game shows: -- <towns.json> [name]
extends SceneTree

const SKIP := ["battle", "room", "street", "told", "find"]
const NOT := ["trip", "trip report", "the town has fallen", "the road to the goblin town", "settings", "champions, the fallen", "champions, a swap"]  # (the trips are the battle side's; the others were put together by hand)

# What the samples put otherwise on purpose (samples/*.js), or the page needs more of than was written down.
const KNOWN := {
	"the name": [".words"], "lobby first": [""], "town, a landmark": [".goal", ".here", ".line", ".find.at", ".find.go"], "lobby, a new version": [".update"], "champions": [".legends"], "champion, skills": [".parts[1].list"],
	"champion, skins": [".parts[0].list[0].ic"], "champion, gear": [".gear", ".bag", ".stash", ".parts"], "inventory": [".parts"],
	"inventory, a piece picked": [".cells[0]", ".tabs[0]", ".parts", ".pots"], "store": [".list[1]", ".list[2]"], "brewing": [".parts[9]"],
	"homes": [".parts"], "guild": [".foot"], "the thirty names": [".foot", ".parts"], "who comes along": [".you"],
	"the hero, a tank": ["over.c.col"], "the hero, a mage": ["over.c.col"],
}

var shown := 0
var known: Array = []


func _initialize() -> void:
	var args := OS.get_cmdline_user_args()
	root.size = Vector2i(844, 390)
	var Device: GDScript = load("res://rules/town/device.gd")
	var Clock: GDScript = load("res://rules/core/clock.gd")
	Device.folder = "user://same"
	DirAccess.make_dir_recursive_absolute("user://same")
	for f in DirAccess.get_files_at("user://same"):
		DirAccess.remove_absolute("user://same/" + f)
	var g: Node = load("res://ui/real/game.gd").new()
	root.add_child(g)
	await process_frame
	g.set_process(false)
	var St: GDScript = g.St
	var Ui: GDScript = g.Ui
	Clock.clock_held(func() -> bool: return true)
	var bad := 0
	for x: Dictionary in JSON.parse_string(FileAccess.get_file_as_string(args[0])):
		if x.page in SKIP or x.name in NOT or (x.get("over") and x.over[0] in SKIP) or (args.size() > 1 and not x.name.contains(args[1])):
			continue
		Device.clock = func() -> float: return x.real
		Clock.real = Device.clock
		Device.offset = func(_at: float) -> float: return x.zone
		Ui.reset()
		Ui.town = "map"
		Ui.sf = "all"
		Ui.legends = false
		Ui.lobby_note = ""
		for k: String in x.ui:
			var to: String = {usel = "usel", stashPage = "stash_page", brewN = "brew_n", syF = "syf", twBack = "tw_back", promoMsg = "promo_msg"}.get(k, k)
			if to in ["busy", "mscroll", "syc", "gfxTouched", "gfxDown", "gfxAdapt", "town"]:
				continue
			var v: Variant = x.ui[k]
			var was: Variant = Ui.get(to)
			if v == null:
				v = {TYPE_STRING: "", TYPE_INT: -1, TYPE_NIL: null}.get(typeof(was), was)
			elif was is String:
				v = str(int(v)) if v is float else (v.substr(1) if to == "lsel" else v)
			elif was is int:
				v = int(v)
			Ui.set(to, v)
		St.S = x.S
		Clock.set_world(x.now)
		g.question = {}
		g.told = {}
		g.over = ""
		g.hero = false
		g.Start.tailor = {}
		g._shown = {}
		if x.page == "lobby":
			Ui.view = "lobby"
		prepare(g, x)
		g._screen = ",".join([Ui.view, Ui.tab, str(Ui.tab == "units" and (Ui.ugrid or Ui.usw))])
		if x.get("over") and x.over[0] == "ask":
			g.ask(x.over[1], func() -> void: pass)
		g.draw()
		var out := []
		known = KNOWN.get(x.name, [])
		if x.page == "looks":
			differ(x.state, g.stage.shown_over[1], "", out)
		elif x.get("over"):
			pass  # (the page behind was cut short in the samples)
		elif g.stage.shown[0] != x.page:
			out.append("page: %s, not %s" % [g.stage.shown[0], x.page])
		else:
			differ(x.state, g.stage.shown[1], "", out)
		if x.get("over"):
			if g.stage.shown_over[0] != x.over[0]:
				out.append("over it: %s, not %s" % [g.stage.shown_over[0], x.over[0]])
			else:
				differ(x.over[1], g.stage.shown_over[1], "over", out)
		shown += 1
		if out:
			bad += 1
			print("\n== ", x.name)
			for l: String in out.slice(0, 14):
				print("  ", l)
			if out.size() > 14:
				print("  ... and %d more" % (out.size() - 14))
	print("\n%d pages, %d told something else" % [shown, bad])
	quit(1 if bad else 0)


# What today's game keeps to itself: where the player is in the opening, the journal, the hero's page.
func prepare(g: Node, x: Dictionary) -> void:
	var S: GDScript = g.Start
	var s: Dictionary = x.over[1] if x.get("over") else x.state
	if x.page == "opening":
		S.step = x.S.opening.step
		S.line = {"the gift": 1, "the guard": 2}.get(x.name, 0)
		S.pick = -1
		S.duo = []
		for i in s.cast.size():
			if s.cast[i].on:
				S.pick = i
		S.naming = s.has("input")
		S.typed = s.input.text if S.naming else ""
		S.why = ""
	if x.page == "looks":
		var c: Variant = null
		for q: Dictionary in x.S.get("opening", {}).get("five", []) + x.S.champs + x.S.get("bench", []):
			if q.name == s.name:
				c = q
		S.looks_open(c, func() -> void: pass)
		S.tailor.tab = s.tab
		S.tailor.near = s.get("near", false)
	if x.get("over"):
		match x.over[0]:
			"settings": g.over = "settings"
			"journal":
				g.over = "journal"
				for q: Dictionary in s.tabs:
					if q.get("on"):
						g.Journal.tab = q.with.value
				g.Journal.first = ""
				g.Journal.second = ""
			"creator":
				g.hero = true
				var h := {name = s.name, role = "", cls = "", el = "", skills = [], pers = "", crest = "", col = ""}
				for p: Dictionary in s.parts:
					for q: Dictionary in p.get("list", []):
						if q.get("on"):
							h[q.with.k] = q.with.v
				S.hero = h
	g.Guild.reset()


func plain(t: String) -> String:
	var r := RegEx.create_from_string("\\[/?b\\]|\\s+")
	return r.sub(t.replace("[lb]", "["), " ", true).strip_edges().replace("  ", " ")


func none(v: Variant) -> bool:
	return v == null or (v is bool and not v) or (v is String and v == "") or (v is Array and v.is_empty()) or (v is Dictionary and v.is_empty())


func differ(a: Variant, b: Variant, at: String, out: Array) -> void:
	if (none(a) and none(b)) or known.any(func(k: String) -> bool: return at.begins_with(k)) or (at.ends_with(".bad") and not a) or at.begins_with(".folk["):
		return
	if (a is float or a is int) and (b is float or b is int):
		if absf(a - b) > (1.1 if at.begins_with(".pins") else 0.01):
			out.append("%s: %s, not %s" % [at, b, a])
	elif a is String and b is String:
		if plain(a).to_lower() != plain(b).to_lower():
			out.append("%s: “%s”, not “%s”" % [at, plain(b), plain(a)])
	elif a is Array and b is Array:
		if a.size() != b.size():
			out.append("%s: %d of them, not %d" % [at, b.size(), a.size()])
		for i in mini(a.size(), b.size()):
			differ(a[i], b[i], "%s[%d]" % [at, i], out)
	elif a is Dictionary and b is Dictionary:
		var keys: Array = a.keys()
		for k: Variant in b:
			if not a.has(k):
				keys.append(k)
		for k: Variant in keys:
			differ(a.get(k), b.get(k), "%s.%s" % [at, k], out)
	elif typeof(a) != typeof(b) or a != b:
		out.append("%s: %s, not %s" % [at, JSON.stringify(b).left(120), JSON.stringify(a).left(120)])
