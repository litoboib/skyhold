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


# How much is all but black, and all but white, where somebody stands on the screen.
func body(im: Image, view: BattleView, o: Dictionary) -> Vector2:
	var k := im.get_height() / root.get_visible_rect().size.y
	var foot: Vector2 = view.screen(o.x, 0, o.y) * k
	var top: Vector2 = view.screen(o.x, 0.9, o.y) * k
	var half := (foot.y - top.y) / 3
	var r := Rect2i(Rect2(foot.x - half, top.y, half * 2, foot.y - top.y)).intersection(Rect2i(Vector2i.ZERO, im.get_size()))
	var n := Vector2.ZERO
	for y in range(r.position.y, r.end.y):
		for x in range(r.position.x, r.end.x):
			var l := im.get_pixel(x, y).get_luminance()
			n += Vector2(float(l < 0.08), float(l > 0.85))
	return n / maxi(1, r.get_area())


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
	for i in foes.size():
		var o: RefCounted = foes[i]
		var at := dir + (i - 2) * 0.65
		o.x = u.x + cos(at) * (46 + 8 * (i % 2))
		o.y = u.y + sin(at) * (46 + 8 * (i % 2))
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
	u.ccd = 0.0
	var began: float = R.t
	ok("it swings", Skills.raid_sweep(u, dir))
	var stood := 0
	var whole := []
	var whites := []
	var blacks := []
	var lit := []
	var last: float = R.t
	var o0: Dictionary = g.fights.mirror.of(foes[2])
	for i in 34:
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
		var c := body(im, view, o0)
		if c.y > 0.3:
			whites.append(i)
		if c.x > 0.1:
			blacks.append(i)
		if view.fx.flash(o0) > 0.5:
			lit.append(i)
	print("struck: white %s, black %s, stood still %d pictures, lit in %s" % [whites, blacks, stood, lit])
	ok("whoever is struck is white and then black", whites.size() >= 1 and blacks.size() == 1 and blacks[0] == whites[0] + 1)
	ok("the screen as a whole does not flash (%s)" % [whole], whole.is_empty())
	ok("the fight stands still for four pictures, the first of them the one it lands in", stood == 3)
	ok("they light up as it lands, not before", not lit.is_empty() and lit[0] == whites[0])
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
