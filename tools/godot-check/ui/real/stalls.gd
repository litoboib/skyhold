# Where a phone would stand still: Godot makes a shader ready the first time something is drawn with it, and writes it down
# (user://shader_cache). Once the town has made everything ready beforehand (scenes/paint/beforehand.gd), nothing new may
# be written there, wherever the player goes and whatever they do. Each place and page is gone to, drawn for a while, and
# what was made ready only then is named. (No phone: the same shaders, made by this machine's graphics.)
#   -- size=640x360 [only=town,pages,rooms,goblins,road,mist,defense,map,hud] [secs=25: of each fight] [write=1: what the town did not know goes on its list]
extends "audit.gd"

const Road := preload("res://rules/battle/road.gd")
const CACHE := "user://shader_cache"

var was := {}
var met := {}


# Every file of the cache, with its size and when it was written.
func kept(folder := CACHE, out := {}) -> Dictionary:
	if DirAccess.dir_exists_absolute(folder):
		for f in DirAccess.get_files_at(folder):
			var p := folder.path_join(f)
			out[p.trim_prefix(CACHE + "/")] = [FileAccess.get_file_as_bytes(p).size(), FileAccess.get_modified_time(p)]
		for d in DirAccess.get_directories_at(folder):
			kept(folder.path_join(d), out)
	return out


# Drawn for so many seconds of the game; then: what was made ready meanwhile.
func drawn(what: String, s := 2.0) -> void:
	RenderingServer.render_loop_enabled = true
	await game(s)
	var now := kept()
	var new := now.keys().filter(func(k: String) -> bool: return not was.has(k))
	var more := now.keys().filter(func(k: String) -> bool: return was.has(k) and was[k] != now[k])
	was = now
	var told := new.map(func(k: String) -> String: return "new " + k.get_slice("/", 0).trim_suffix("ShaderGLES3")) + more.map(func(k: String) -> String: return "more of " + k.get_slice("/", 0).trim_suffix("ShaderGLES3") + " " + k.get_file().left(6))
	ok("%s: nothing is made ready only now %s" % [what, told if told else ""], told.is_empty())
	var seen := {}
	strangers(root, seen)
	for k: String in seen:
		if not met.has(k):
			met[k] = true
			if not told.is_empty() or asked.has("all"):
				print("      new here: ", k, "   (", seen[k], ")")


# What is painted with something the town does not make ready: by kind, and one place where it is.
func strangers(n: Node, out: Dictionary) -> void:
	var paints := []
	if n is GeometryInstance3D:
		paints.append_array([n.material_override, n.material_overlay])
		var mesh: Mesh = n.mesh if n is MeshInstance3D else n.multimesh.mesh if n is MultiMeshInstance3D and n.multimesh else null
		if n.material_override == null and mesh:
			for i in mesh.get_surface_count():
				var own: Material = n.get_surface_override_material(i) if n is MeshInstance3D else null
				paints.append(own if own else mesh.surface_get_material(i) if mesh.surface_get_material(i) else "no paint at all")
		elif n.material_override == null and not n is MeshInstance3D and not n is MultiMeshInstance3D:
			paints.append("its own (%s)" % n.get_class())
	elif n is CanvasItem and n.material:
		paints.append(n.material)
	for m: Variant in paints:
		var k := ""
		if m is String:
			k = m
		elif m is ShaderMaterial:
			var code: String = m.shader.resource_path if m.shader and m.shader.resource_path else m.shader.code if m.shader else ""
			if not Beforehand.known.has(code) and m != Paint.shade():
				k = "a shader the town does not know: " + (code if code.begins_with("res://") else str(code.hash()) + " " + code.left(300).replace("\n", " | "))
		elif m is Material:
			k = m.get_class()
			if m is BaseMaterial3D:
				k += " transparency %d shading %d cull %d tex %s vcol %s bill %d" % [m.transparency, m.shading_mode, m.cull_mode, m.albedo_texture != null, m.vertex_color_use_as_albedo, m.billboard_mode]
		if k and not out.has(k):
			out[k] = str(n.get_path()).right(110)
	for c in n.get_children(true):
		strangers(c, out)


func play() -> void:
	Quality.adapts = false
	# (Drawn from the start: what is not drawn is not made ready.)
	RenderingServer.render_loop_enabled = true
	# (The game this check began with was not drawn, and went through the town's list all the same: once more, drawn.)
	Beforehand._left = [null]
	Beforehand._kinds = false
	Beforehand.known = {}
	var began := Time.get_ticks_msec()
	await fresh()
	print("  (opened in %.1f s)" % ((Time.get_ticks_msec() - began) / 1000.0))
	RenderingServer.render_loop_enabled = true
	print("  (as the game opened: %d shaders kept, %s left to make)" % [kept().size(), "all" if Beforehand._left == [null] else str(Beforehand._left.size())])
	g.Ui.town = "walk"
	g.draw()
	ok("the town makes everything ready beforehand", await until(func() -> bool: return Beforehand.done(), 240.0))
	await game(2.0)
	was = kept()
	print("  (%d shaders kept)" % was.size())
	for k: String in str(asked.get("only", "town,pages,rooms,goblins,road,mist,defense")).split(","):
		await call(k)
	# write=1: what was painted with a shader the town did not know goes onto its list (as scenes/enter.gd does).
	var more := Paint.all().filter(func(k: String) -> bool: return not Beforehand.known.has(k))
	if asked.has("write") and more:
		var all: Array = JSON.parse_string(FileAccess.get_file_as_string(Beforehand.LIST))
		FileAccess.open("/home/user/skyhold/godot/scenes/paint/battle_shaders.json", FileAccess.WRITE).store_string(JSON.stringify(all + more, "\t") + "\n")
		print("  (%d more written on the list)" % more.size())
	else:
		ok("the town knew every shader that was used: %s" % [more.map(func(k: String) -> String: return k.left(160))], more.is_empty())


func town() -> void:
	await drawn("standing in the street")
	for a: float in [0.0, PI / 2, PI, -PI / 2]:
		var by := Vector2.from_angle(a) * 45
		touch(thumb(), true, 1)
		slide(thumb() + by, by, 1)
		await game(2.5)
		touch(thumb() + by, false, 1)
	await drawn("walking round the square")
	for phase: String in ["dusk", "night", "dawn", "day"]:
		g.streets.town.hour(phase)
		await drawn("the town at " + phase, 1.0)
	g.Ui.town = "map"
	g.draw()
	await drawn("the town's map")
	g.Ui.town = "walk"
	g.draw()
	await drawn("the street again", 1.0)


# The first map and the first battle alone (quick).
func map() -> void:
	g.Ui.town = "map"
	g.draw()
	await drawn("the town's map")
	g.Ui.town = "walk"
	g.draw()


func hud() -> void:
	Road.on = false
	g.fights.Raid.start_town(1)
	ok("a battle is on", g.fights.on())
	await drawn("the goblin town, the first pictures", 1.0)
	g.F.R.over = true
	g.fights.Raid.raid_close()
	g.St.busy = false
	await rest(0.5)
	await into_town()


func pages() -> void:
	for tab: String in ["units", "inv", "store", "town"]:
		g.Ui.tab = tab
		g.draw()
		await drawn("the page “%s”" % tab, 1.0)
	for over: String in ["settings", "road"]:
		g.over = over
		g._show_over()
		await drawn("the page “%s”" % over, 1.0)
		g.over = ""
		g._show_over()
	await into_town()


func rooms() -> void:
	for room: String in ["guard", "lodge", "forge", "tower"]:
		g.rooms.enter(room)
		if g.rooms.on():
			await drawn("the room “%s”" % room)
			g.rooms.leave()
			await rest(0.3)
	await drawn("the street after the rooms", 1.0)


# Fights for a while: nobody falls, and everyone uses what they have.
func fought(what: String) -> void:
	ok(what + ": a battle is on", g.fights.on())
	if not g.fights.on():
		return
	await drawn(what + ", the first pictures", 1.0)
	for u: RefCounted in g.F.R.units:
		u.max *= 1000
		u.hp = u.max
	g.CoreState.flags.skyAuto = true
	await drawn(what + ", fighting", float(asked.get("secs", "25")))
	g.CoreState.flags.erase("skyAuto")
	g.F.R.over = true
	g.fights.Raid.raid_close()
	g.St.busy = false
	S().erase("trip")
	await rest(0.5)
	await into_town()
	await drawn("the street after " + what, 1.0)


func goblins() -> void:
	Road.on = false
	g.fights.Raid.start_town(1)
	await fought("the goblin town")


func road() -> void:
	Road.on = true
	Road.road_upgrade()
	for i in 2:
		g.St.busy = false
		S().road = {circles = [0.0, 1.0], version = 2.0}
		Road.road_set_out(i)
		await fought("the road, area %d" % (i + 1))


func mist() -> void:
	g.Taps.act(g, "mist")
	await rest(0.5)
	await fought("the Mist")


func defense() -> void:
	S().breakQ = 1.0
	g.St.busy = false
	g.RaidDefense.maybe_defend()
	await fought("a defense")
