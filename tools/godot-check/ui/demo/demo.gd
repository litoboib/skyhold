# Shows the screens of godot/ui with facts written out by today's game (samples.json): one after the
# other to photograph or to check (run.js), or to try by hand.
#   sample: { name, page, state, over: [page, state], bare }
extends Control

const Stage := preload("res://ui/stage.gd")
const Iron := preload("res://ui/look/iron.gd")
const Play := preload("res://demo/play.gd")
const Fit := preload("res://demo/fit.gd")

var stage := Stage.new()
var samples: Array = []
var at := 0
var trying := false
var floor_under := Play.new()


func _ready() -> void:
	samples = JSON.parse_string(FileAccess.get_file_as_string("res://samples.json"))
	add_child(stage)
	stage.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var args := OS.get_cmdline_user_args()
	if args.is_empty():
		by_hand()
		return
	var some := Array(args.slice(3))
	Iron.set_size(float(args[2]))
	stage.theme = Iron.theme()
	# (Drawing is the slow part without a graphics card: only what is photographed is drawn. It needs
	# --fixed-fps, which run.js gives.)
	RenderingServer.render_loop_enabled = false
	if args[0] == "touches":
		RenderingServer.render_loop_enabled = false
		get_tree().quit(await load("res://demo/touches.gd").new().run(self))
		return
	if args[0] == "faults":
		await faults()
		return
	var bad := 0
	for i in samples.size():
		var s: Dictionary = samples[i]
		if some.size() and not some.any(func(w: String) -> bool: return str(s.name).contains(w)):
			continue
		show_sample(i)
		for k in 5:
			await get_tree().process_frame
		# (The road's land comes a moment after its names.)
		var land: Node = stage.find_child("Land", true, false)
		while land and not land.ready_to_see():
			await get_tree().process_frame
		if args[0] == "shots":
			RenderingServer.render_loop_enabled = true
			for k in 3:
				await RenderingServer.frame_post_draw
			RenderingServer.render_loop_enabled = false
			var size := get_window().size
			var dir := "%s/%dx%d-%s" % [args[1], size.x, size.y, args[2]]
			DirAccess.make_dir_recursive_absolute(dir)
			var file := "%s/%s" % [dir, str(s.name).to_lower().replace(" ", "-").replace(",", "")]
			get_viewport().get_texture().get_image().save_png(file + ".png")
			# (What lies further down a long page: <name>+1.png and on.)
			for part in range(1, 6):
				if not await further(part):
					break
				get_viewport().get_texture().get_image().save_png("%s+%d.png" % [file, part])
		else:
			var wrong: Array = await Fit.look(self, stage)
			if wrong.size():
				bad += 1
				print("%dx%d text %s, %s:" % [get_window().size.x, get_window().size.y, args[2], s.name])
				for w: String in wrong:
					print("    ", w)
	get_tree().quit(1 if bad else 0)


func further(part: int) -> bool:
	for n: String in ["Pages", "Bag", "Body"]:
		var s: ScrollContainer = (stage.over if stage.over else stage.page).find_child(n, true, false)
		if s and s.get_v_scroll_bar().max_value > s.size.y * part + 6:
			s.scroll_vertical = int(s.size.y * part)
			RenderingServer.render_loop_enabled = true
			for k in 3:
				await RenderingServer.frame_post_draw
			RenderingServer.render_loop_enabled = false
			return true
	return false


# Does the check find what is wrong, when something is?
func faults() -> void:
	var page: Control = load("res://demo/faults.gd").new()
	stage.add_child(page)
	page.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	await get_tree().process_frame
	page.show_state({})
	stage.over = page
	for k in 5:
		await get_tree().process_frame
	var got: Array = await Fit.look(self, stage)
	var missed: Array = page.WANTED.filter(func(w: String) -> bool: return not got.any(func(g: String) -> bool: return g.contains(w)))
	print("The check missed: ", missed, "\n", "\n".join(got)) if missed.size() else print("The check finds every kind of fault.")
	get_tree().quit(1 if missed.size() else 0)


# To try: a floor to walk on behind the battles, and a small row at the top to go from screen to screen.
func by_hand() -> void:
	floor_under.demo = self
	add_child(floor_under)
	move_child(floor_under, 0)
	floor_under.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	stage.asked.connect(asked)
	var row := HBoxContainer.new()
	row.z_index = 50
	row.add_theme_constant_override("separation", 2)
	for by: int in [-1, 1]:
		var b := Button.new()
		b.text = "‹" if by < 0 else "›"
		b.theme = Iron.theme()
		b.custom_minimum_size = Vector2(40, 40)
		b.focus_mode = Control.FOCUS_NONE
		b.modulate.a = 0.75
		b.pressed.connect(func() -> void: show_sample(posmod(at + by, samples.size())))
		row.add_child(b)
	add_child(row)
	row.set_anchors_and_offsets_preset(Control.PRESET_CENTER_BOTTOM, Control.PRESET_MODE_MINSIZE, 12)
	row.grow_vertical = Control.GROW_DIRECTION_BEGIN
	trying = true
	named("lobby")


func show_sample(i: int) -> void:
	at = i
	var s: Dictionary = samples[i]
	stage.show_over()
	stage.show_page(s.page, s.state, s.get("bare", false))
	if s.get("over"):
		stage.show_over(s.over[0], s.over[1])
	floor_under.visible = trying and s.page == "battle"
	if floor_under.visible:
		floor_under.start(s.state, samples)


func named(n: String) -> bool:
	for i in samples.size():
		if samples[i].name == n:
			show_sample(i)
			return true
	return false


# Where a tap leads by hand: "what" or "what key" to the sample that shows it.
const LEADS := {
	"settings": "settings",
	"journal": "journal",
	"town": "town",
	"trip": "trip",
	"look": "",
	"add": "champions, a swap",
	"swap": "champions, a swap",
	"swap_off": "champions",
	"back": "champions",
	"appearance": "looks, hair",
	"cancel": "champion",
	"apply": "champion",
	"act openlg": "inn",
	"act openwild": "guild",
	"act openwk": "smithy",
	"act opendef": "defense",
	"act openjail": "jail",
	"act inside": "room",
	"act build": "town, the forge",
	"act enter": "battle",
	"act mist": "mist",
	"act walk": "street",
	"act close": "town",
	"act leave": "town",
	"hall guard": "defense",
	"hall jail": "jail",
	"near": "street, a champion talks",
	"in lodge": "room",
	"lg": "inn",
	"to lodge": "town, the inn hurt",
	"to portal": "town, the portal",
	"bar map": "town",
	"bar pick": "street, who to walk as",
	"who": "street",
	"legends": "champions, the fallen",
	"bar places": "street, places",
	"bar weather": "town, the weather",
	"bar leave": "battle, won",
	"bar pack": "pack, the bag",
	"tab found": "pack, what was found",
	"tab made": "pack, supplies",
	"tab stash": "inventory",
	"visit portal": "street, the portal",
	"visit lodge": "street, a shopkeeper talks",
	"next": "street",
	"nearest": "street, places",
	"build": "room, furnishing",
	"leave": "town",
	"op line": "the gift",
	"op gift": "the guard",
	"op fight": "who comes along",
	"op go": "battle",
	"op looks": "looks, hair",
	"op naming": "the name",
	"op named": "the choice",
	"op take": "the crowd",
	"found": "bells",
	"tale": "town",
	"trip look": "mist",
	"answer": "trip, what came of it",
}
const PINS := {
	"portal": "town, the portal",
	"guard": "town, the hall",
	"chamber": "town, the summoning hall",
	"lodge": "town, the inn hurt",
	"0": "town, the forge",
	"1": "town, the farm wrecked",
	"weather": "town, the weather",
	"wild": "guild",
	"synth": "synthesis",
}
const PEOPLE := {"combat": "champion", "social": "champion, social", "skills": "champion, skills", "gear": "champion, gear", "skins": "champion, skins"}


# By hand: what a tap asks for leads to the sample that shows it.
func asked(what: String, with: Dictionary) -> void:
	if what == "phone_back":
		if with.over:
			stage.show_over()
		else:
			named("lobby")
		return
	if floor_under.visible and not stage.over:
		floor_under.heard(what, with)
		if what != "bar" or with.get("k") not in ["pack", "leave"]:
			return
	var k := str(with.get("k", ""))
	if what == "op" and samples[at].name == "bells":
		named("the five")
		return
	match what:
		"go":
			if with.has("tab"):
				named({units = "champions", party = "party", inv = "inventory", recruit = "chamber", store = "store", town = "town", lobby = "lobby"}.get(with.tab, ""))
		"pin":
			named(PINS.get(k, "town, a free lot"))
		"card":
			named("champion")
		"pick":
			named("the choice")
		"tab":
			if samples[at].page == "champion":
				named(PEOPLE.get(k, "champion"))
			elif samples[at].page == "looks":
				named("looks, " + k.to_lower())
			else:
				named(LEADS.get("tab " + k, ""))
		"j":
			for n: String in ["quests", "bonds", "market", "square", "heroes"]:
				if with.get("value") and str(with.value).to_lower() == n:
					named("journal, the square" if n == "square" else "journal, " + n)
					return
			if with.get("value") == "Gazette":
				named("journal")
		"close", "yes", "no", "aside", "later", "tax", "done":
			stage.show_over()
		"set":
			if stage.over:
				stage.shown_over[1].set[with.key] = with.value
				if with.key == "ts":
					stage.set_text_size(with.value)
				elif not with.value is float:
					stage.over.show_state(stage.shown_over[1])
		_:
			if what.ends_with("b") and what in ["lgb", "wdb", "wkb", "dfb", "syb", "hmb"]:
				named("town")
			elif not named(LEADS.get(what + " " + k, LEADS.get(what, ""))) and stage.over and what == "trip":
				stage.show_over()
