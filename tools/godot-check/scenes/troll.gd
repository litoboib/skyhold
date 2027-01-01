# The Granary Troll of the goblin town, in the real game, with every other picture read back: no error, no picture that is
# mostly one colour or mostly blue, a camera that always stands somewhere, and no shader first made in the middle of the
# fight (a phone stands still for that). The party and the troll are made hard to kill, so that all of his moves come:
# the slam, the sack, the charge into a wall, being dazed, his death among other goblins.
#   xvfb-run -a -s "-screen 0 1400x1000x24" godot --path godot -s ../tools/godot-check/scenes/troll.gd --resolution 840x640
#     --audio-driver Dummy --fixed-fps 30 --rendering-driver opengl3_es -- size=840x640 [shots=<folder>] [from=0 to 4]
#     [scale=0.577: the 3D view with fewer dots, as on a phone] [step=60: another quality every so many thirtieths
#     of a second] (--fixed-fps: any rate; the fight is told by its own clock)
extends "../ui/real/battles.gd"

const Raid := preload("res://rules/battle/raidmove.gd")
const DelveWalk := preload("res://rules/battle/delvewalk.gd")
const ACROSS := 28
const DOWN := 20


class Ear:
	extends Logger
	var heard := {}

	func _log_error(function: String, file: String, line: int, code: String, why: String, _editor: bool, type: int, _traces: Array[ScriptBacktrace]) -> void:
		if type != ERROR_TYPE_WARNING:
			var what := "%s (%s:%d %s)" % [why if why else code, file.get_file(), line, function]
			heard[what] = heard.get(what, 0) + 1


var ear := Ear.new()
var pictures := 0
var odd: Array[String] = []
var lost := 0  # pictures whose camera stood nowhere
var made := {}  # the shaders there were as the fight began


func shaders() -> Dictionary:
	var out := {}
	for k: String in Paint._shaders:
		out[k.left(400)] = 1
	for k: String in Paint._files:
		out[k] = 1
	return out


func look(when: String) -> void:
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	pictures += 1
	if g.fights.view and not g.fights.view.camera.global_transform.is_finite():
		lost += 1
	var all := root.get_texture().get_image()
	var small: Image = all.duplicate()
	small.resize(ACROSS, DOWN, Image.INTERPOLATE_NEAREST)
	small.convert(Image.FORMAT_RGB8)
	var many := {}
	var blue := 0
	for y in DOWN:
		for x in ACROSS:
			var c := small.get_pixel(x, y)
			var k := Vector3i(c.r8, c.g8, c.b8) / 8
			many[k] = many.get(k, 0) + 1
			blue += int(c.b > 0.2 and c.b > c.r * 1.35)
	if many.values().max() > ACROSS * DOWN * 0.75 or blue > ACROSS * DOWN * 0.45:
		odd.append(when)
		if asked.shots:
			all.save_png("%s/odd%d.png" % [asked.shots, odd.size()])


func play() -> void:
	OS.add_logger(ear)
	Quality._set = "medium"
	await ready_town(5)
	var five: Array = S().champs
	S().champs = (five + five).slice(int(asked.get("from", "2"))).slice(0, 3)
	S().champs[0].hero = true
	S().bench = []
	g.Taps.act(g, "enter")
	if asked.has("scale"):
		root.scaling_3d_scale = float(asked.scale)
	for i in 30:
		await process_frame
		await look("entering")
	made = shaders()
	var R: RefCounted = g.F.R
	var troll: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.mini)[0]
	for i in 3:
		var u: RefCounted = R.units[i]
		u.x = troll.x - 30 + i * 30
		u.y = troll.y + [30, 60, 130][i]
		u.max *= 60
		u.hp = u.max
	var others: Array = R.gobs.filter(func(o: RefCounted) -> bool: return o != troll).slice(0, 6)
	for i in others.size():
		var o: RefCounted = others[i]
		o.x = troll.x + cos(i) * 45
		o.y = troll.y + 30 + sin(i) * 40
		Raid.raid_wake(o)
	troll.max *= 60
	troll.hp = troll.max
	Raid.raid_wake(troll)
	var seen := {}
	var from_t: float = R.t
	var home := thumb()
	touch(home, true, 1)
	# Forty seconds of the fight, by the fight's own clock and not by counting pictures: the same fight at 20, 30
	# or 60 pictures a second. (Counted in pictures, it was half as long at 60 as at 30, and he died in time by luck.)
	var next := {steer = 0.0, tap = 1.0 / 6, look = 0.0, step = 0.0}
	var taps := 0
	var steps := 0
	for i in 40 * 240:
		await process_frame
		var gone: float = R.t - from_t
		if gone > 40:
			break
		var now: String = "death" if troll.dead else ("charge" if troll.charge else ("aim" if troll.aim else (troll.act if troll.windup else ("" if troll.daze <= 0 else ("stuck" if troll.act == "slam" else "dazed")))))
		if now and not seen.has(now):
			seen[now] = snappedf(gone, 0.1)
		# (Close enough for his fists at first, then far off for the sack and the charge.)
		var u: RefCounted = R.units[0]
		if gone >= next.steer:
			next.steer += 1.0
			var far := 170.0 if seen.has("stuck") else 25.0
			if not seen.has("stuck") and not troll.windup:
				u.x = troll.x + 20
				u.y = troll.y + 20
				troll.tgt = u
			var way := Vector2(u.x - troll.x, u.y - troll.y).normalized().rotated(0.5) * far + Vector2(troll.x - u.x, troll.y - u.y)
			slide(home + way.normalized() * 40, way.normalized() * 40, 1)
		if gone >= next.tap:
			next.tap += 35.0 / 30
			taps += 1
			var ready: Array = g.stage.page.wheel.skills.filter(func(c: Control) -> bool: return c.o.has("id") and not c.o.off)
			if ready:
				var at: Vector2 = ready[taps % ready.size()].get_global_rect().get_center()
				touch(at, true, 3)
				await process_frame
				touch(at, false, 3)
		if asked.has("step") and gone >= next.step:
			next.step += int(asked.step) / 30.0
			steps += 1
			Quality._set = ["medium", "low", "medium", "high"][(steps - 1) % 4]
			get_nodes_in_group("quality").map(func(n: Node) -> void: n.renew_quality())
			root.scaling_3d_scale = float(asked.get("scale", "1")) * (0.67 if Quality._set == "low" else 1.0)
			await look("quality " + Quality._set)
		if gone >= next.look:
			next.look += 1.0 / 15
			await look("%s at %.1f s" % [now if now else "between", gone])
		# (Until he has thrown his sack, somebody stands where he can: far off, and in his sight.)
		if seen.has("stuck") and not seen.has("sack") and not troll.windup:
			stand_off(R.units[2], troll)
		if seen.has("stuck") and (seen.has("sack") and gone > 10 or gone > 25) and troll.hp > troll.max * 0.45:
			troll.hp = troll.max * 0.45
		# The first charge ends at the last open spot on his line, towards the edge of the town: there a wall stops him,
		# and the party can still reach him (at the very edge he may stand behind a wall from them).
		if troll.charge and not seen.has("dazed") and not troll.dead:
			var side := -1.0 if cos(troll.aim.a) < 0 else 1.0
			while troll.x + side * 8 > 24 and troll.x + side * 8 < R.w - 24 and DelveWalk.d_walk(troll.x + side * 8, troll.y):
				troll.x += side * 8
			troll.charge.left = 300.0
		if (seen.has("dazed") or gone > 32) and not troll.dead:
			troll.hp = minf(troll.hp, 1)
			# (Each where nothing stands between them and him: a wall's end may reach in beside him.)
			for k in 3:
				R.units[k].x = troll.x + (40 if troll.x < R.w / 2 else -40)
				for down: float in [k * 20.0, k * 8.0, 0.0]:
					R.units[k].y = troll.y + down
					if DelveWalk.clear_line(R.units[k].x, R.units[k].y, troll.x, troll.y, 0.0):
						break
		if seen.has("death"):
			if not seen.has("over"):
				seen.over = gone
			elif gone - seen.over > 6:
				break
	touch(home, false, 1)
	seen.erase("over")
	print("      seen: ", seen)
	for k: String in ["slam", "stuck", "sack", "aim", "charge", "dazed", "death"]:
		ok("the troll's %s was seen" % k, seen.has(k))
	ok("no error: %s" % ear.heard, ear.heard.is_empty())
	ok("%d pictures, none of them mostly one colour or mostly blue: %s" % [pictures, odd.slice(0, 5)], odd.is_empty())
	ok("the camera always stood somewhere", lost == 0)
	var late := shaders().keys().filter(func(k: String) -> bool: return not made.has(k))
	ok("no shader was first made in the fight: %s" % [late], late.is_empty())


## Puts u about 150 from him, on open ground that he sees. (They stay where they are if they stand well already.)
func stand_off(u: RefCounted, troll: RefCounted) -> void:
	var off := Vector2(u.x - troll.x, u.y - troll.y).length()
	if off > 115 and off < 250 and DelveWalk.d_clear(troll, u):
		return
	for i in 24:
		var at := Vector2(troll.x, troll.y) + Vector2.from_angle(i * TAU / 24) * 150
		if at.x > 30 and at.y > 30 and at.x < g.F.R.w - 30 and at.y < g.F.R.h - 30 and DelveWalk.d_walk(at.x, at.y, true) and DelveWalk.d_clear(troll, {x = at.x, y = at.y}):
			u.x = at.x
			u.y = at.y
			return


func thumb() -> Vector2:
	var s: Control = g.stage.page.hands.stick
	return s.global_position + s.home_rect().get_center()
