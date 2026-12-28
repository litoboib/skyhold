# What the party leaves behind, in the real game: a mana crystal, a chest's name, a puddle of numbers or a bolt that passes
# under the camera must never cover the picture. (The owner's phone, 28 December 2026: one picture of plain blue, "at the
# Granary Troll". It was a crystal's glow, seen from next to nothing.)
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/behind.gd
#     --resolution 640x360 --audio-driver Dummy --fixed-fps 60 -- size=640x360
extends "../ui/real/battles.gd"


func play() -> void:
	await ready_town(3)
	g.Taps.act(g, "enter")
	await rest(0.4)
	var R: RefCounted = g.F.R
	var view: Node = g.fights.view
	R.speed = 0.0
	var u: RefCounted = R.units[0]
	u.y = 1500.0
	R.units[1].dead = true
	R.units[2].dead = true
	view.look = Vector3.INF
	for i in 20:
		await process_frame
	var screen := root.get_visible_rect().size
	# Every spot from the leader to far behind the camera, at three heights: how large a metre looks there.
	var large := 0.0
	var where := 0.0
	var normal: float = view.screen(u.x, 0, u.y).y - view.screen(u.x, 1, u.y).y
	var inside := []
	for back in range(0, 900):
		for side: float in [-150.0, 0.0, 90.0]:
			var foot: Vector2 = view.screen(u.x + side, 0, u.y + back)
			var tall: float = absf(foot.y - view.screen(u.x + side, 1, u.y + back).y)
			if not (tall <= large):
				large = tall
				where = back
			var seen: bool = view.sees(Vector3(u.x + side, 0, u.y + back) * Fray.S, 0.5)
			if not seen and Rect2(Vector2.ZERO, screen).has_point(foot):
				inside.append(back)
	ok("a metre looks %.1f times as tall as at the leader at the most (%.0f behind)" % [large / normal, where], large < normal * 4)
	ok("nothing from beside the picture lands in it: %s" % [inside.slice(0, 5)], inside.is_empty())
	# And drawn: a crystal lies far behind, and the party walks on from it, step by step.
	var edge := 0
	while edge < 900 and (view.camera.global_position - Vector3(u.x, 0, u.y + edge) * Fray.S).dot(view.camera.global_basis.z) > 0:
		edge += 1
	var worst := 0.0
	var drawn := 0
	for back in range(edge - 60, edge + 12, 2):
		view.over.loot._heaps.clear()
		view.over.loot.drop({x = u.x + 60.0, y = u.y + back}, 3)
		view.over.loot._now += 1.0
		R.fog.seen.fill(1)
		R.fog.vis.fill(1)
		Fray.watch()
		drawn += int(Fray.in_sight(view.over.loot._heaps[0]))
		RenderingServer.render_loop_enabled = true
		await RenderingServer.frame_post_draw
		await RenderingServer.frame_post_draw
		RenderingServer.render_loop_enabled = false
		worst = maxf(worst, blue(root.get_texture().get_image()))
	ok("a crystal left behind never covers the picture: %.0f%% of it blue at the most (in sight %d times)" % [worst * 100, drawn], worst < 0.1 and drawn > 20)


# What share of the picture is bright blue.
static func blue(im: Image) -> float:
	var n := 0
	for x in 16:
		for y in 9:
			var c := im.get_pixel(int((x + 0.5) * im.get_width() / 16), int((y + 0.5) * im.get_height() / 9))
			n += int(c.b > 0.45 and c.b > c.r * 1.25)
	return n / 144.0
