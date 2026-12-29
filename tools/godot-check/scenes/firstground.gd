# The first pictures of a battle in the open: the ground must be there from the very first one, in its own colour. (Its
# painted picture is ready a moment later; until 29 December 2026 the ground was a black hole for that moment.)
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/firstground.gd
#     --resolution 640x360 --audio-driver Dummy --fixed-fps 60 -- size=640x360
extends "../ui/real/battles.gd"


func play() -> void:
	await ready_town(3)
	RenderingServer.render_loop_enabled = true
	g.Taps.act(g, "enter")
	var light: Array[float] = []
	for i in 600:
		await RenderingServer.frame_post_draw
		if g.fights.view:
			light.append(brightness(root.get_texture().get_image()))
		if light.size() == 12:
			break
	RenderingServer.render_loop_enabled = false
	print("      how bright, picture by picture: ", light.map(func(v: float) -> String: return "%.3f" % v))
	ok("twelve pictures of the battle's opening were read", light.size() == 12)
	ok("the ground is there from the first picture", light.size() == 12 and light.slice(0, 6).min() > light[11] * 0.75)
	# The other kinds of open ground, by their picture alone: what it begins with beside what it becomes.
	# (Asked of a copy of what is drawn, while the game stands still.)
	g.process_mode = Node.PROCESS_MODE_DISABLED
	var real := Fray.R
	for kind: Array in [
		["a town's defense", "defense", {theme = "defense"}, null],
		["the Mist's woods", "raid", {theme = "mist"}, {region = "woods"}],
		["the frozen Mist", "raid", {theme = "mist"}, {region = "frost"}],
		["woods beside frost", "raid", {theme = "mist", divide = real.map.w / 2, eastRoad = real.map.road}, {region = "woods"}],
	]:
		var m: Dictionary = real.map.duplicate()
		m.merge(kind[2], true)
		Fray.R = real.duplicate()
		Fray.R.merge({mode = kind[1], map = m, mist = kind[3]}, true)
		var pic := GroundPaint.picture(root, m, func(_x: Pen) -> void: pass)
		var first := pic.get_image()
		RenderingServer.render_loop_enabled = true
		for i in 4:
			await RenderingServer.frame_post_draw
		RenderingServer.render_loop_enabled = false
		var last := pic.get_image()
		for side: float in [0.02, 0.98]:
			var a := middle(first, side)
			var b := middle(last, side)
			var off := absf(a.r - b.r) + absf(a.g - b.g) + absf(a.b - b.b)
			ok("%s begins in its own colour: #%s, then #%s" % [kind[0], a.to_html(), b.to_html()], last.get_width() > first.get_width() and a.a > 0.99 and off < 0.15)
	Fray.R = real
	g.process_mode = Node.PROCESS_MODE_INHERIT


# How bright the ground is, in a band beside the leader where no buttons lie.
static func brightness(im: Image) -> float:
	var sum := 0.0
	for x in 24:
		for y in 8:
			sum += im.get_pixel(int(im.get_width() * (0.3 + 0.35 * x / 24)), int(im.get_height() * (0.62 + 0.3 * y / 8))).get_luminance()
	return sum / 192


# A picture's colour down one side.
static func middle(im: Image, side: float) -> Color:
	var sum := Color(0, 0, 0, 0)
	for y in 40:
		sum += im.get_pixel(int(im.get_width() * side), int(im.get_height() * (y + 0.5) / 40)) / 40
	return sum
