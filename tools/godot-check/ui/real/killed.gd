# Someone falls, and the game's own process is killed on the spot, as a phone does it; another run opens the town they
# left behind. (run.js play killed runs both)   -- size=844x390 part=1, then part=2
extends "battles.gd"


func play() -> void:
	var note: String = Device.folder + "-who"
	if asked.get("part", "1") == "1":
		await ready_town(3)
		g.Taps.act(g, "enter")
		await rest(0.2)
		var r: RefCounted = g.F.R
		for o: RefCounted in r.gobs:
			o.atk *= 20
		var home: Vector2 = g.stage.page.hands.stick.global_position + g.stage.page.hands.stick.home_rect().get_center()
		touch(home, true, 1)
		slide(home + Vector2(0, -40), Vector2(0, -40), 1)
		await walk_until(func() -> bool: return r.units.any(func(u: RefCounted) -> bool: return u.dead), 40)
		var fell: Array = r.units.filter(func(u: RefCounted) -> bool: return u.dead).map(func(u: RefCounted) -> String: return u.name)
		var f := FileAccess.open(note, FileAccess.WRITE)
		f.store_string(",".join(fell))
		f.close()
		OS.kill(OS.get_process_id())
		return
	var fell := FileAccess.get_file_as_string(note).split(",", false)
	ok("someone fell before the game was killed: " + ", ".join(fell), fell.size() > 0)
	for n in fell:
		ok("%s is dead in the new run, and has a grave" % n, not n in names(g.St.all_c()) and S().get("fallen", []).any(func(x: Dictionary) -> bool: return x.n == n))
	print("      it says: ", g.Ui.lobby_note)
