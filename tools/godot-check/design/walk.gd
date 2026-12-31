# The way through the two areas of the road as the player sees it: a picture every so often along it, and one before each
# goblin group; walk.json says where things stand in each picture (in dots of it). For the layout review; changes nothing.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/design/walk.gd
#     --resolution 844x390 --audio-driver Dummy --fixed-fps 60 -- size=844x390 shots=<folder> [area=1] [way=J24,G22,E20]
#   way: only along these squares, in place of the area's roads
extends "../scenes/road.gd"

const WAYS := [
	["I30 I27 J24 L21 L20 L18 K15 H12 G9 H6 J3 J1", "L20 O21 Q20 R19"],
	["J30 J26 J23 J20 I18 G16 F14 E12 G10 I8 J7 J4 J1", "J20 M19 N17 O14 P12 N10 M8 J7"],
]


func look(name: String) -> void:
	var R: RefCounted = g.F.R
	var view: Node = g.fights.view
	R.speed = 0.0
	g.stage.visible = false
	var said := {}
	var n := 0
	for way: String in [asked.way.replace(",", " ")] if asked.has("way") else WAYS[int(R.road.i)]:
		var p := PackedVector2Array()
		for at: String in way.split(" "):
			p.append(Vector2((at.unicode_at(0) - 65) * 100 + 50, int(at.substr(1)) * 100 - 50))
		var left := 150.0
		for i in p.size() - 1:
			var on := left
			while on < p[i].distance_to(p[i + 1]):
				var at := p[i].move_toward(p[i + 1], on)
				await stand(R, view, at)
				var called := "%s-%02d" % [name, n]
				await picture(called)
				var here := []
				for o: RefCounted in R.gobs:
					var s: Vector2 = view.screen(o.x, 0.6, o.y)
					if Rect2(Vector2.ZERO, root.get_visible_rect().size).has_point(s):
						here.append([o.k, s.x, s.y])
				said[called] = {at = [at.x, at.y], gobs = here, draws = Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), triangles = Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME)}
				n += 1
				on += 330
			left = on - p[i].distance_to(p[i + 1])
	FileAccess.open("%s/walk-%s.json" % [asked.shots, name], FileAccess.WRITE).store_string(JSON.stringify(said))
	ok("%d pictures" % n, n > (0 if asked.has("way") else 5))
	g.stage.visible = true
