# The tank's Sweeping Slash in the real game, picture by picture: the blade goes round with the trail, the fight stands
# still for four pictures as it lands, whoever is struck is white in the first and black in the second, and nothing else is;
# they light up and reel back only then.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/sweep.gd --resolution 840x640
#     --audio-driver Dummy --fixed-fps 60 -- size=840x640 [shots=<folder>] [dir=0] [look=own or usual]
#     [still=1: with Animations off in the settings]
extends "../ui/real/battles.gd"

const Skills := preload("res://rules/battle/raidskills.gd")


func drawn() -> Image:
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	return root.get_texture().get_image()


# How much of a picture is all but white, and all but black.
func plain(im: Image) -> Vector2:
	im = im.duplicate()
	im.resize(60, 46, Image.INTERPOLATE_NEAREST)
	var n := Vector2.ZERO
	for y in 46:
		for x in 60:
			var c := im.get_pixel(x, y)
			n += Vector2(float(c.get_luminance() > 0.7), float(c.get_luminance() < 0.04)) / (60.0 * 46)
	return n


# What somebody's own paint makes of them in this picture: "white", "black" or "" (themselves). (On a small screen sparks
# and numbers cover most of a goblin: the picture alone does not tell.)
func inked(view: BattleView, o: Dictionary) -> String:
	var f: Fighter = view.fighters.body(o)
	if not f:
		return ""
	var says := {}
	for p: ShaderMaterial in ([f._beast.paint] if f._beast else f._figure._paints):
		var glow: Variant = p.get_shader_parameter("glow")
		var flat: bool = p.get_shader_parameter("over") == Vector4(0, 0, 0, 1)
		says["" if not flat else "white" if glow == Vector3.ONE * 60 else "black" if glow == Vector3.ZERO else ""] = true
	return says.keys()[0] if says.size() == 1 else "in part"


func play() -> void:
	Quality._set = "high"
	await ready_town(3)
	if asked.get("look") == "own":  # (the model tanks have)
		for c: Dictionary in S().champs:
			c.look = null
	elif asked.get("look") == "usual":
		for c: Dictionary in S().champs:
			c.look = {frame = 1}
	g.Taps.act(g, "enter")
	await rest(0.5)
	var R: RefCounted = g.F.R
	var u: RefCounted = R.units.filter(func(m: RefCounted) -> bool: return m.beh == "tank")[0]
	g.fights.RaidOrders.raid_select(u)
	var dir := deg_to_rad(float(asked.get("dir", "0")))
	var view: BattleView = g.fights.view
	var foes: Array = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead and not o.boss).slice(0, 5)
	# Five in the arc before the tank, where the tank stands now.
	var around := func() -> void:
		for i in foes.size():
			foes[i].x = u.x + cos(dir + (i - 2) * 0.65) * (46 + 8 * (i % 2))
			foes[i].y = u.y + sin(dir + (i - 2) * 0.65) * (46 + 8 * (i % 2))
	around.call()
	for i in foes.size():
		var o: RefCounted = foes[i]
		o.hp = 1e6 if i != 1 else 1.0
		o.max = 1e6
		o.snared = 99.0
		o.cd = 99.0
	for m: RefCounted in R.units:
		m.hp = m.max
		m.cd = 99.0
	# (The buttons take up more of a small screen: the fight's picture is judged without them.)
	g.stage.hide()
	for i in 20:
		await process_frame
		await drawn()
	if asked.has("still"):
		await without(R, u, dir, foes[2])
		return
	# (Again, as the blow starts: in the pictures since, the tank may have walked a step after a goblin, and two of
	# the five then stood outside the arc. That, and not a busy machine, made this check fail now and then.)
	around.call()
	u.ccd = 0.0
	ok("it swings", Skills.raid_sweep(u, dir))
	var stood := 0
	var whole := []
	var others := []
	var whites := []
	var blacks := []
	var lit := []
	var last: float = R.t
	var o0: Dictionary = g.fights.mirror.of(foes[2])
	# (34 pictures at 60 a second; as long a time at any other rate.)
	for i in ceili(34.0 / 60 / root.get_process_delta_time()):
		await process_frame
		var im := await drawn()
		if asked.shots:
			im.save_png("%s/%02d.png" % [asked.shots, i])
		if R.t == last and whites:
			stood += 1
		last = R.t
		var p := plain(im)
		if p.x > 0.25 or p.y > 0.4:
			whole.append(i)
		var is_now := foes.map(func(o: RefCounted) -> String: return inked(view, g.fights.mirror.of(o)))
		if is_now.all(func(c: String) -> bool: return c == "white"):
			whites.append(i)
		elif is_now.all(func(c: String) -> bool: return c == "black"):
			blacks.append(i)
		elif is_now.any(func(c: String) -> bool: return c != ""):
			others.append(i)
		for m: RefCounted in R.units + R.gobs.filter(func(o: RefCounted) -> bool: return not o in foes):
			if inked(view, g.fights.mirror.of(m)):
				others.append(i)
		if view.fx.flash(o0) > 0.5:
			lit.append(i)
	print("struck: white %s, black %s, stood still %d pictures, lit in %s" % [whites, blacks, stood, lit])
	# (Each for a sixtieth of a second: one picture, or two on a screen that draws 90 or 120 a second.)
	var each := ceili(1.0 / 60 / root.get_process_delta_time() - 0.01)
	var runs := func(a: Array) -> bool: return a.size() == each and a[-1] - a[0] == each - 1
	ok("whoever is struck is white for a sixtieth of a second and black for the next (%d pictures each)" % each, runs.call(whites) and runs.call(blacks) and blacks[0] == whites[-1] + 1)
	ok("and nobody else ever is (%s)" % [others], others.is_empty())
	ok("the screen as a whole does not flash (%s)" % [whole], whole.is_empty())
	# (A twentieth of a second: four pictures at 60 a second, the first of them the one it lands in. At another
	# rate, the pictures it takes for that time to pass: two more at 30 a second, three at 45.)
	var dt := root.get_process_delta_time()
	var more := ceili(0.05 / dt - 0.01)
	ok("the fight stands still for a twentieth of a second from the picture it lands in (%d more pictures of %.0f ms, for %d)" % [stood, dt * 1000, more], stood == more)
	ok("they light up as it lands, not before", not lit.is_empty() and not whites.is_empty() and lit[0] == whites[0])
	ok("all is as it was afterwards", view.camera.cull_mask == Paint.MAIN and not view.fx.still and view.sweep._now.is_empty())
	# With nobody there: the slash alone.
	for o: RefCounted in foes:
		o.x += 400
	await rest(0.3)
	u.ccd = 0.0
	Skills.raid_sweep(u, dir)
	last = R.t
	stood = 0
	for i in 20:
		await process_frame
		var p := plain(await drawn())
		stood += int(R.t == last or p.x > 0.4)
		last = R.t
	ok("with nobody struck nothing stands still or flashes", stood == 0)
	# The slash that ends the battle: the picture must not stay as it was at the blow.
	for o: RefCounted in R.gobs:
		if o != foes[0]:
			o.dead = true
			o.hp = 0
	foes[0].x = u.x + cos(dir) * 40
	foes[0].y = u.y + sin(dir) * 40
	foes[0].hp = 1.0
	await rest(0.1)
	u.ccd = 0.0
	Skills.raid_sweep(u, dir)
	await rest(1.5)
	ok("after the last one falls the picture is as usual", foes[0].dead and view.camera.cull_mask == Paint.MAIN and not view.fx.still and view.fx.flash(g.fights.mirror.of(foes[0])) == 0)


## With Animations off: the plain mark of before, and nothing flashes or stands still.
func without(R: RefCounted, u: RefCounted, dir: float, foe: RefCounted) -> void:
	g.Prefs.put("anim", false)
	var view: BattleView = g.fights.view
	var o: Dictionary = g.fights.mirror.of(foe)
	u.ccd = 0.0
	var hp: float = foe.hp
	ok("it swings", Skills.raid_sweep(u, dir))
	var bad := []
	var mark := false
	var last: float = R.t
	for i in 34:
		await process_frame
		var im := await drawn()
		if asked.shots:
			im.save_png("%s/still-%02d.png" % [asked.shots, i])
		var p := plain(im)
		if R.t == last or p.x > 0.4 or p.y > 0.6 or view.fx.flash(o) > 0 or view.fx.reels(o) > 0 or view.fx.waits(o) or not view.sweep._now.is_empty():
			bad.append(i)
		last = R.t
		mark = mark or Fray.list(Fray.R, "fx").any(func(f: Dictionary) -> bool: return f.k == "sweep" and not f.get("own"))
	ok("nothing flashes, stands still or reels (%s)" % [bad], bad.is_empty())
	ok("the plain mark shows, and the blow counts", mark and foe.hp < hp)
	g.Prefs.put("anim", true)
