# Emberwick Heath of a trial build (ui/start/rise.gd), the second area on trial, by a finger: asked for in the settings,
# walked by the party in a copy of the town; its name, its own map and three ways; a powder goblin on a road for the first
# time (it lights its keg, runs, marks its circle and bursts); the Ragged Ridge to the way out, where nothing leads on; a
# party that falls there; and afterwards the town is exactly as it was, in the save too.
#   -- size=844x390 [only=walk,fall,leave]
extends "rise.gd"

func play() -> void:
	AREA = "emberwick"
	CALLED = "Emberwick Heath"
	GOBS = 20
	CAMPS = 6
	await super()


# Its name, map and ways; the powder goblin by the way in; the ridge; home from the way out.
func walk() -> void:
	var R: RefCounted = g.F.R
	ok("the party walks it: %d champions, %d goblins in %d bands" % [R.units.size(), R.gobs.size(), R.map.camps.size()], R.units.size() == S().champs.size() and R.gobs.size() == GOBS and R.map.camps.size() == CAMPS)
	ok("the top of the screen says where they are", T.t("field.road.emberwick") in words_of(g.stage.page))
	ok("its way out of the trial is on the screen", rise._leave.is_visible_in_tree() and on_screen(rise._leave))
	var named: Array = R.gobs.filter(func(o: RefCounted) -> bool: return o.named != "").map(func(o: RefCounted) -> String: return "%s:%s" % [o.named, o.k])
	ok("three have names: %s" % [named], named == ["sootwick:powder_goblin", "hauler:hobgoblin", "ironhat:hobgoblin"])
	await shot("the way in")
	await press(T.t("field.road.map"))
	await rest(0.4)
	var says := page_says()
	ok("its map has its own name and its three ways", g.stage.shown_over[0] == "road" and T.t("field.road.emberwick") in says and T.t("field.road.fuse") in says and T.t("field.road.hollow") in says and T.t("field.road.side.ridge") in says and T.t("field.road.sideHint.ridge") in says)
	ok("and nothing of the goblin road", not T.t("field.road.fields") in says and not T.t("field.road.woods") in says and not T.t("field.road.east") in says and not T.t("field.road.west") in says and g.stage.over.find_child("Stop0", true, false) == null)
	var off: Array = g.stage.over.find_children("*", "BaseButton", true, false).filter(func(b: BaseButton) -> bool: return b.is_visible_in_tree() and not on_screen(b))
	ok("every button of it is on the screen %s" % [off.map(func(b: BaseButton) -> String: return b.text)], off.is_empty())
	await shot("its map")
	await press_at(find("✕").get_global_rect().get_center())
	await rest(0.3)
	await keg()
	# By the Ragged Ridge: the lookout's band.
	var m: Dictionary = R.map
	var lookout: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.role == "lookout")[0]
	var mid: Dictionary = m.sideRoad[3]
	ok("told to, they walk up the Ragged Ridge", await walks(T.t("field.road.side.ridge"), func() -> bool: return R.lead.x > mid.x - 150 and R.lead.y < mid.y + 60))
	ok("and fought on the way: the lookout fell (%d felled)" % R.killed, lookout.dead and R.killed >= 4)
	await shot("the ridge")
	ok("from there they reach the way out", await walks(T.t("field.road.side.ridge"), func() -> bool: return Road.road_near(m.exit) and Road.road_calm(), 400))
	ok("at the way out: home, and no way on", Roads.ways().any(func(w: Dictionary) -> bool: return w.k == "home") and not Roads.ways().any(func(w: Dictionary) -> bool: return w.k == "next") and not Road.road_travel(false))
	ok("no circle was opened, and the road is as unknown as before", S().road.circles.is_empty() and S().road.get("reached") == null)
	await shot("the way out")
	if g.stage.shown_over[0] == "road":
		await press_at(find("✕").get_global_rect().get_center())
	await game(0.3)
	await rest(0.4)
	await press(T.t("field.road.home"))
	await rest(0.8)
	await as_it_was("home from the way out")


# The powder goblin by the way in, watched: nobody strikes it, so that its keg is seen from the spark to the burst.
func keg() -> void:
	var R: RefCounted = g.F.R
	var fuse: Dictionary = Tables.RAID.fuse
	var gob: RefCounted = R.gobs.filter(func(o: RefCounted) -> bool: return o.k == "powder_goblin" and o.camp == 0)[0]
	for u: RefCounted in R.units:
		u.max = 1e6
		u.hp = 1e6
		u.atk = 0.01
		u.stance = "hold"
	var from := Vector2(gob.x, gob.y)
	for u: RefCounted in R.units:
		u.x = gob.x - 60
		u.y = gob.y + 80
	ok("with the party near, it lights its keg", await walk_until(func() -> bool: return gob.fuse != null, 8))
	# (One lesson at a time: with another still on the screen, this one waits for its next chance.)
	var told: bool = R.lesson == T.t("raid.teach.fuse")
	ok("and the player is told what it is%s" % ("" if told else " (not now: “%s” is still up)" % R.msg), told or (R.msgT > 0 and R.msg == R.lesson))
	await shot("the keg is lit", 0.2)
	ok("it runs at them, and then stands on its circle", await walk_until(func() -> bool: return gob.fuse != null and gob.windup != null, fuse.run + 2.0))
	var ran := Vector2(gob.x, gob.y).distance_to(from)
	ok("it has run %d steps" % ran, ran > 20)
	ok("its circle is as wide as in the goblin town (%s)" % [gob.windup.radius if gob.windup else "none"], gob.windup != null and gob.windup.radius == fuse.r)
	var inside: Array = R.units.filter(func(u: RefCounted) -> bool: return gob.windup != null and Vector2(u.x, u.y).distance_to(Vector2(gob.windup.x, gob.windup.y)) < fuse.r)
	await shot("its circle", 0.45)
	ok("it bursts, and is gone with its keg", await walk_until(func() -> bool: return gob.dead, 4))
	await shot("the burst", 0.05)
	var hurt: Array = R.units.filter(func(u: RefCounted) -> bool: return u.hp < u.max - 1).map(func(u: RefCounted) -> float: return roundf(u.max - u.hp))
	ok("who stood in its circle is hurt (%d in it; hurt by %s)" % [inside.size(), hurt], (inside.is_empty() and hurt.is_empty()) or (not inside.is_empty() and not hurt.is_empty()))
	await game(0.5)
