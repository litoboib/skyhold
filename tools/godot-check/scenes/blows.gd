# Ordinary blows in the real game, picture by picture: the number, the flash, the light, the recoil, the health bar and the sound come
# together, as the arm is there and never more than 0.17 s after the rules struck; whoever dies of it falls only then; so
# for two at once, for the last blow of a battle, and with Animations off all of it at once.
#   xvfb-run -a -s "-screen 0 1000x700x24" godot --path godot -s ../tools/godot-check/scenes/blows.gd --resolution 840x640
#     --audio-driver Dummy --fixed-fps 60 -- size=840x640
extends "../ui/real/battles.gd"

const Hits := preload("res://rules/battle/raidhits.gd")
const Monsters := preload("res://rules/battle/raidmonsters.gd")
const MOST := 0.17  # seconds

var view: BattleView
var R: RefCounted


func play() -> void:
	await ready_town(3)
	g.Taps.act(g, "enter")
	for i in 60:
		if g.fights.view:
			break
		await process_frame
	view = g.fights.view
	var ground := func() -> Variant: return view.place._grid.material_override.get_shader_parameter("picture")
	var first: Variant = ground.call()
	RenderingServer.render_loop_enabled = true
	await game(0.5)
	ok("no bare ground in a battle's first picture, and its own picture after", first is ViewportTexture and ground.call() is ImageTexture and ground.call().get_width() > 64)
	R = g.F.R
	# (Nothing here is judged by its pixels.)
	RenderingServer.render_loop_enabled = false
	var foes: Array = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead and not o.boss).slice(0, 4)
	quiet()
	for u: RefCounted in R.units:
		place(foes, u)
		await still_now()
		await blow("%s strikes" % u.c.get("cls", u.beh), func() -> void: Hits.raid_strike(u, foes[0]), foes[0], u)
	var u: RefCounted = R.units[0]
	for o: RefCounted in foes.slice(0, 2):
		place([o], u)
		await still_now()
		await blow("%s strikes" % o.k, func() -> void: Monsters._strike(o, u, 1.0), u, o)
	# Every skill has a body move: its own, a clip, or the prayer.
	var bare := Effects.table().keys().filter(func(id: String) -> bool:
		return not id[0] in ["a", "g", "h"] and not SkillMoves.MOVES.has(id) and not id in ["c:sweep", "k:bash", "d:bleed", "d:finish", "d:whirl", "d:charge"])
	ok("no skill without a move (%s)" % [bare], bare.is_empty() and SkillMoves.MOVES.values().all(func(m: Array) -> bool: return SkillMoves.POSES.has(m[0])))
	# Every ordinary blow of a row is at its mark when the number shows: the hand that strikes is furthest out, or on its way down.
	var late := []
	for how: String in SkillMoves.BLOWS:
		for its: Array in SkillMoves.BLOWS[how]:
			if not Effects.table()[its[1]].has("hit"):
				late.append(its)
			if its[0]:
				var far := func(t: float) -> float:
					var h := SkillMoves.hold(its[0], t)
					return maxf(h.main.z, h.off.z if h.off != null else 0.0)
				if far.call(Fx.HITS) < 0.45 or far.call(0.02) > 0.3 or far.call(Fx.HITS) < far.call(0.3) - 0.01:
					late.append(its)
	ok("each blow in a row has a move and a mark, and is at its mark in time (%s)" % [late], late.is_empty())
	# Whoever shoots has a shot of their own, that flies and lands.
	var odd := []
	for who: Array in [["Mage", "fire"], ["Mage", "water"], ["Mage", "earth"], ["Mage", "wind"], ["Mage", "lightning"], ["Necromancer", null], ["Healer", null]]:
		var id := Effects.shot({c = {cls = who[0], el = who[1], role = "healer" if who[0] == "Healer" else "damage"}})
		if id == "a:bolt" or not Effects.table()[id].has("flight") or not Effects.table()[id].has("hit"):
			odd.append(who)
	ok("every caster has a shot of their own (%s)" % [odd], odd.is_empty())
	# While a monster is after them they stand on their guard, and turn to it; and no longer than that.
	place(foes, u)
	foes[0].aggro = true
	# (whom they struck before is forgotten by then)
	for i in 240:
		quiet()
		foes[0].aggro = true
		await process_frame
	var mine: Fighter = body(u)
	var feet: Array[Vector3] = mine._figure.toes()
	ok("on their guard, feet apart: %.2f m (%.2f)" % [feet[0].distance_to(feet[1]), mine._ready_k], mine._ready_k == 1 and feet[0].distance_to(feet[1]) > 0.35)
	var after: Array = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead and o.aggro)
	after.sort_custom(func(a: RefCounted, b: RefCounted) -> bool: return Vector2(a.x - u.x, a.y - u.y).length() < Vector2(b.x - u.x, b.y - u.y).length())
	var off := absf(angle_difference(mine._figure.rotation.y, atan2(after[0].x - u.x, after[0].y - u.y)))
	ok("and turned to the monster nearest to them (%.2f off, of %d)" % [off, after.size()], off < 0.15)
	ok("their feet are on the ground (%.3f, %.3f)" % [feet[0].y, feet[1].y], minf(feet[0].y, feet[1].y) > -0.03 and maxf(feet[0].y, feet[1].y) < 0.12)
	var was: Array = R.gobs.map(func(o: RefCounted) -> bool: return o.aggro)
	for o: RefCounted in R.gobs:
		o.aggro = false
	# (Only drawn, by hand: the rules would wake those who are near at once.)
	for i in 40:
		quiet()
		for o: RefCounted in R.gobs:
			o.aggro = false
		R.t += 1.0 / 60
		g.fights._paint(1.0 / 60)
	ok("nobody after them: they stand at ease (%s)" % mine._now, mine._now == "idle" and not view.fighters.on_guard and mine._ready_k == 0 and mine._figure._braced == 0)
	# A monster that notices them gives a start: up, and down again, and once only.
	foes[0].aggro = true
	var starts := 0
	var high := 0.0
	var its := body(foes[0])
	for i in 90:
		quiet()
		foes[0].aggro = true
		R.t += 1.0 / 60
		g.fights._paint(1.0 / 60)
		high = maxf(high, its.position.y)
		starts += 1 if its.noticed() < INF else 0
	ok("a monster that notices them hops (%.2f m high, %d pictures long)" % [high, starts], high > 0.15 and starts > 20 and starts < 50)
	ok("and is on the ground again", its.position.y == 0 and its.noticed() == INF)
	# Dazed, it sways, and stands straight again afterwards.
	var leans := func() -> float: return its._lean.basis.y.normalized().angle_to(Vector3.UP)
	foes[0].daze = 1.0
	for i in 5:
		R.t += 1.0 / 60
		g.fights._paint(1.0 / 60)
	var sways: float = leans.call()
	foes[0].daze = 0.0
	R.t += 1.0 / 60
	g.fights._paint(1.0 / 60)
	ok("a dazed monster sways (%.2f), and then no more (%.2f)" % [sways, leans.call()], sways > 0.1 and sways < 0.25 and leans.call() < 0.001)
	for i in was.size():
		R.gobs[i].aggro = was[i]
	# What is gathered sparkles in their hands, once.
	view.effects.alive.clear()
	view.over.loot.drop({x = u.x, y = u.y}, 5.0)
	var sparkled := [0, 0]
	for i in 150:
		await game(1.0 / 60)
		var now: int = view.effects.alive.filter(func(b: Effects.Bit) -> bool: return b.of == "a:take").size()
		sparkled = [maxi(sparkled[0], now), now]
	ok("crystals gathered sparkle for a moment, and no longer: %s" % [sparkled], sparkled[0] > 0 and sparkled[1] == 0)
	place(foes, u)
	await still_now()
	var row := []
	for i in 3:
		Hits.raid_strike(u, foes[0])
		await game(0.5)
		row.append(body(u).blow())
	ok("three blows in a row are not three times the same: %s" % [row], row[0] != row[1] and row[1] != row[2])
	await flinches(foes[0], u)
	await gathering(foes[0], u)
	strikers(foes[0], u)
	await sips(u)
	await still_now()
	resting()
	await still_now()
	picture_table()
	crowd(u)
	# Two at once, one from near and one from afar, and one of them kills.
	place(foes, u)
	await still_now()
	foes[1].hp = 1.0
	var o1: Dictionary = g.fights.mirror.of(foes[1])
	Hits.raid_strike(u, foes[1])
	await process_frame
	Hits.raid_strike(R.units[1], foes[0])
	var fell := -1
	var up := true
	for i in 16:
		await process_frame
		if fell < 0 and view.fx.down(o1):
			fell = i + 1
			up = body(foes[1])._now != "death" or view.fx.flash(o1) > 0.5 or view.fx._blows[o1.vid].has("fell")
	ok("struck dead: dead for the rules at once, seen to fall %d pictures later, thrown back" % fell, foes[1].dead and fell in range(5, 11) and up)
	ok("two at once: both landed, nothing is left waiting", view.fx._coming.is_empty() and view.fx._told.is_empty())
	# (Not the one the rest of this is tried on.)
	await falls(foes[2], foes[3], u)
	# A blow by somebody who is gone before it lands.
	place(foes, u)
	await still_now()
	Hits.raid_strike(u, foes[0])
	await process_frame
	g.Prefs.put("anim", false)
	await process_frame
	await process_frame
	ok("Animations off while one is on its way: it lands", view.fx._coming.is_empty())
	g.sound.heard.clear()
	g.sound._impact = 0
	var hp: float = foes[0].hp
	Hits.raid_strike(u, foes[0])
	ok("Animations off: heard at once", not g.sound.heard.is_empty())
	await process_frame
	await process_frame
	var o0: Dictionary = g.fights.mirror.of(foes[0])
	ok("  and seen at once", foes[0].hp < hp and not view.fx.waits(o0) and view.fx.health(o0) == foes[0].hp and R.txt.all(func(t: Dictionary) -> bool: return view.fx.late(t) != INF) and view.fx.flash(o0) == 0)
	g.Prefs.put("anim", true)
	# The last blow.
	for o: RefCounted in R.gobs:
		if o != foes[0]:
			o.dead = true
			o.hp = 0
	place(foes.slice(0, 1), u)
	await game(0.1)
	foes[0].hp = 1.0
	Hits.raid_strike(u, foes[0])
	# (The rules' clock stands still from here on, as when a battle ends.)
	R.over = true
	await game(1.5)
	ok("the last blow: it fell, and nothing hangs", foes[0].dead and view.fx.down(o0) and view.fx._coming.is_empty() and view.fx.flash(o0) == 0 and view.fx.offset(g.fights.mirror.of(u)) == Vector2.ZERO)


# How far the head lies from the hips along the way of a blow, in metres.
func leans(b: RefCounted, by: RefCounted) -> float:
	var sk: Skeleton3D = body(b)._figure.bones
	var spots := {}
	for i in sk.get_bone_count():
		for part: String in ["Head", "Hips", "pelvis"]:
			if sk.get_bone_name(i).ends_with(part) and not spots.has(part):
				spots[part] = sk.global_transform * sk.get_bone_global_pose(i).origin
	var d: Vector3 = spots.Head - spots.get("Hips", spots.get("pelvis"))
	return Vector2(d.x, d.z).dot(Vector2(b.x - by.x, b.y - by.y).normalized())


# Whoever is struck flinches, away from it; more at a heavy blow, now and then under many; it stops nothing, and is over soon.
func flinches(o: RefCounted, u: RefCounted) -> void:
	place([o], u)
	var far := {}
	for who: Array in [["a light one", o, u, false], ["a heavy one", o, u, true], ["a champion", u, o, false]]:
		await still_now()
		var m: Dictionary = g.fights.mirror.of(who[1])
		# (Each time from the same moment of their breath, which moves the head as well.)
		body(who[1])._figure._player.seek(0, true)
		var was := leans(who[1], who[2])
		var most := 0.0
		view.fx._told.append({o = m, by = null, big = who[3], a = atan2(who[1].y - who[2].y, who[1].x - who[2].x), hp = m.hp, sparks = [], glint = {}, x = m.x, y = m.y})
		for i in 45:
			quiet()
			await process_frame
			most = maxf(most, leans(who[1], who[2]) - was)
		far[who[0]] = snappedf(most, 0.01)
		ok("  %s: over, nothing stays bent" % who[0], view.fx.flinch(m) == 0 and body(who[1])._figure._bent.is_empty())
	ok("whoever is struck flinches away from it, more at a heavy blow (%s m)" % far, far["a light one"] > 0.05 and far["a heavy one"] > far["a light one"] * 1.3 and far["a champion"] > 0.08)
	# Ten blows a second for two seconds, in the middle of a blow of their own.
	await still_now()
	var mu: Dictionary = g.fights.mirror.of(u)
	Hits.raid_strike(u, o)
	var began := 0
	var last := 0.0
	var own := true
	for i in 120:
		if i % 6 == 0:
			view.fx._told.append({o = mu, by = null, big = false, a = 0.0, hp = mu.hp, sparks = [], glint = {}, x = mu.x, y = mu.y})
		quiet()
		await process_frame
		own = own and (i > 10 or body(u)._now == "attack")
		var at: float = view.fx._flinches.get(mu.vid, {}).get("at", 0.0)
		began += int(at != last)
		last = at
	ok("under ten blows a second they flinch %d times in two seconds, and their own blow goes on" % began, began in [2, 3] and own)
	g.Prefs.put("anim", false)
	view.fx._told.append({o = mu, by = null, big = true, a = 0.0, hp = mu.hp, sparks = [], glint = {}, x = mu.x, y = mu.y})
	await process_frame
	await process_frame
	ok("Animations off: nobody flinches", view.fx.flinch(mu) == 0 and body(u)._figure._bent.is_empty())
	g.Prefs.put("anim", true)


# How high the highest and the lowest bone of somebody are, in metres.
func heights(b: RefCounted) -> Vector2:
	var sk: Skeleton3D = body(b)._figure.bones
	var out := Vector2(-9, 9)
	for i in sk.get_bone_count():
		var y: float = (sk.global_transform * sk.get_bone_global_pose(i).origin).y
		out = Vector2(maxf(out.x, y), minf(out.y, y))
	return out


# What gathers round whoever is still at something (a chant, a boss's blow) is there as long as that lasts, and no longer.
func gathering(o: RefCounted, u: RefCounted) -> void:
	for what: Array in [["g:chanting", false], ["g:gather", true]]:
		place([o], u)
		await still_now()
		var was: Variant = o.boss
		o.boss = what[1]
		var its := {from = R.t, end = R.t + 0.8, x = u.x, y = u.y, radius = 30.0, target = u}
		if what[1]:
			o.windup = its
		else:
			o.cast = its
		var held := func() -> int: return view.effects.alive.filter(func(b: Effects.Bit) -> bool: return b.of == what[0]).size()
		for i in 20:
			quiet()
			await process_frame
		var there: int = held.call()
		o.windup = null
		o.cast = null
		for i in 75:
			quiet()
			await process_frame
		o.boss = was
		ok("%s: %d small pictures while it lasts, none after" % [what[0], there], there >= 8 and held.call() == 0)


# A knight's sword, the warchief's cleaver and a troll's fist look like themselves, and go the way of the blow.
func strikers(foe: RefCounted, u: RefCounted) -> void:
	var m: Dictionary = g.fights.mirror.of(foe)
	var was := [m.get("k"), m.get("lgAt"), m.get("lgA")]
	var at := Vector2(u.x, u.y)
	var way := at - Vector2(m.x, m.y)
	var seen := []
	var ahead := true
	for kind: String in ["goblin", "goblin_knight", "goblin_warchief", "granary_troll"]:
		m.k = kind
		m.lgAt = R.t - 0.02
		m.lgA = way.angle()
		var its: Array = view.effects._striker(at)
		seen.append(its[0])
		ahead = ahead and way.dot(its[1] - at) > 0
	m.k = was[0]
	m.lgAt = was[1]
	m.lgA = was[2]
	ok("each monster's ordinary blow: %s, the way it struck" % [seen], ahead and seen == ["g:claw", "g:cleave", "g:cleave", "g:fist"])


# Every potion is drunk: the other hand goes to the mouth, the bottle is there, and what it does is a light of its own.
func sips(u: RefCounted) -> void:
	const Orders := preload("res://rules/battle/raidorders.gd")
	place([], u)
	var had: Variant = u.c.inv[0]
	var most := [u.max, u.hp, u.mp]
	var wrong := []
	var pictures := []
	for id: String in ["potionS", "potion", "potionL", "tonicS", "tonic", "tonicL", "stoneskin"]:
		await still_now()
		u.hp = u.max * 0.5
		u.mp = 0.0
		u.bagCd = 0.0
		u.tagT = 0.0
		u.c.inv[0] = {k = id, q = 2.0}
		var said: Variant = Orders.raid_use_item(u, 0)
		for i in 18:
			quiet()
			await process_frame
		var its: Array = view.effects.alive.filter(func(b: Effects.Bit) -> bool: return b.of == "p:" + id)
		var bottle: Array = its.filter(func(b: Effects.Bit) -> bool: return b.line.picture == "bottle")
		var far := hand_from_head(u)
		pictures.append(its.size())
		if said or bottle.size() != 1 or far > 0.4:
			wrong.append([id, said, bottle.size(), far])
	u.c.inv[0] = had
	u.hp = most[1]
	u.mp = most[2]
	u.tagT = 0.0
	ok("all that is drunk is seen to be drunk, a larger one more so: %s pictures %s" % [pictures, wrong], wrong.is_empty() and pictures[0] < pictures[1] and pictures[1] < pictures[2] and pictures[3] < pictures[4] and pictures[4] < pictures[5])


# A party sits down, and lies down to sleep: near the ground all the way, each in their own way, and on their feet after.
func resting() -> void:
	g.process_mode = Node.PROCESS_MODE_DISABLED
	var paint := func(n: int, each: Callable) -> void:
		for i in n:
			R.t += 1.0 / 60
			g.fights._paint(1.0 / 60)
			each.call()
	var figs: Array = R.units.map(func(u: RefCounted) -> Figure: return body(u)._figure)
	var hips := func() -> Array: return figs.map(func(f: Figure) -> float: return (f.global_transform * f.hips()).y)
	var stood: Array = hips.call()
	var mist: Variant = R.mist
	# (First: a place is won. Everybody shows their joy, hands up, and some hop; then it is over.)
	var k: Dictionary = R.map.camps[0]
	var was := [k.freed, k.cheer]
	k.freed = true
	var highest := [0.0, 0.0, 0.0]
	var hop := [0.0]
	k.cheer = 4.0
	paint.call(2, func() -> void: pass)
	ok("a place is won: no joy while a monster is after them", view.fighters.won == INF)
	var after: Array = R.gobs.map(func(o: RefCounted) -> Variant: return o.aggro)
	for o: RefCounted in R.gobs:
		o.aggro = false
	paint.call(150, func() -> void:
		k.cheer = maxf(0, k.cheer - 1.0 / 60)
		for i in 3:
			highest[i] = maxf(highest[i], maxf(figs[i].hand_at("main").origin.y, figs[i].hand_at("off").origin.y) / figs[i].tall())
			hop[0] = maxf(hop[0], figs[i].get_parent().position.y))
	k.freed = was[0]
	k.cheer = was[1]
	for i in after.size():
		R.gobs[i].aggro = after[i]
	paint.call(20, func() -> void: pass)
	ok("  and else hands up %s, a hop of %.2f, and it is over" % [round2(highest), hop[0]], highest.min() > 1.15 and hop[0] > 0.08 and figs.all(func(f: Figure) -> bool: return f.get_parent().position.y == 0.0))
	R.rest = true
	paint.call(90, func() -> void: pass)
	var sat: Array = hips.call()
	var ways := figs.map(func(f: Figure) -> Vector3: return f.hand_at("off").origin.snappedf(0.05))
	R.rest = false
	paint.call(60, func() -> void: pass)
	var up: Array = hips.call()
	R.mist = {region = "woods", sleepUntil = R.t + 50, camp = {x = R.units[0].x, y = R.units[0].y, wake = R.t + 50}}
	var most := [0.0]
	var n := [0]
	paint.call(180, func() -> void:
		n[0] += 1
		if n[0] > 40:
			most[0] = maxf(most[0], hips.call().max()))
	var lies: Array = R.units.map(func(u: RefCounted) -> float:
		var h := heights(u)
		return h.x - h.y)
	var asleep: Array = hips.call()
	R.mist = mist
	paint.call(60, func() -> void: pass)
	var woke: Array = hips.call()
	g.process_mode = Node.PROCESS_MODE_INHERIT
	ok("they sit by the ground: hips %s, then %s; no two alike" % [round2(stood), round2(sat)], range(3).all(func(i: int) -> bool: return sat[i] < stood[i] * 0.45 and absf(up[i] - stood[i]) < 0.08) and ways[0] != ways[1] and ways[1] != ways[2])
	ok("they lie down from there, never rising (%.2f at most), and lie flat: %s high" % [most[0], round2(lies)], most[0] < stood.min() * 0.6 and lies.max() < 0.75 and asleep.max() < 0.35)
	ok("woken, they stand: %s" % [round2(woke)], range(3).all(func(i: int) -> bool: return absf(woke[i] - stood[i]) < 0.08))


func round2(all: Array) -> Array:
	return all.map(func(v: float) -> float: return snappedf(v, 0.01))


# How far the left hand is from the head, in metres.
func hand_from_head(b: RefCounted) -> float:
	var sk: Skeleton3D = body(b)._figure.bones
	var at := {}
	for i in sk.get_bone_count():
		var called := sk.get_bone_name(i).to_lower().trim_prefix("mixamorig_").trim_prefix("mixamorig:")
		if called in ["head", "lefthand", "hand_l", "hand.l"]:
			at["head" if called == "head" else "hand"] = sk.global_transform * sk.get_bone_global_pose(i).origin
	return at.head.distance_to(at.hand) if at.size() == 2 else INF


func low_one(b: RefCounted) -> String:
	var sk: Skeleton3D = body(b)._figure.bones
	var all := range(sk.get_bone_count())
	all.sort_custom(func(i: int, j: int) -> bool: return (sk.global_transform * sk.get_bone_global_pose(i).origin).y < (sk.global_transform * sk.get_bone_global_pose(j).origin).y)
	return sk.get_bone_name(all[0])


# A monster that is killed goes down in the way that is its own (a goblin of ours as Falls says), and lies there.
func falls(o1: RefCounted, o2: RefCounted, u: RefCounted) -> void:
	for how: Array in [[o1, "light"], [o2, "heavy"]]:
		var o: RefCounted = how[0]
		place([o], u)
		await still_now()
		var m: Dictionary = g.fights.mirror.of(o)
		m.vid = int(m.vid)
		var stood := heights(o)
		view.fx._told.append({o = m, by = null, big = how[1] == "heavy", a = 0.4, hp = m.hp, sparks = [], glint = {}, x = m.x, y = m.y})
		o.dead = true
		o.hp = 0.0
		var lowest := 9.0
		var who := ""
		for i in 51:
			await process_frame
			if heights(o).y < lowest:
				lowest = heights(o).y
				who = low_one(o)
		var its: String = body(o)._falls
		ok("a monster falls (%s, %s): it lies within 0.85 s and never in the ground (%.2f m high, was %.2f; lowest %.2f %s)" % [how[1], its if its else "as its clip has it", heights(o).x, stood.x, lowest, who], heights(o).x < stood.x * 0.62 and lowest > -0.12 and its == (Falls.how(m, body(o)._pack, how[1] == "heavy") if body(o)._pack else ""))
		await game(1.4)
		ok("  and falls apart", body(o) == null or body(o).is_gone())


# The table of effects: nothing missing, nothing misspelled, and the red warnings on the ground stay the only ones.
func picture_table() -> void:
	const WORDS := ["picture", "color", "till", "size", "reach", "grow", "time", "wait", "count", "apart", "spread", "speed", "rise", "fall", "turn", "spin", "swings", "cone", "along", "height", "lies", "stands", "stretch", "follows", "solid", "frames", "strong", "hot", "body", "over", "rim", "ahead", "again", "lands", "springs", "lean", "held"]
	var sheet: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(Effects.ART + "sheet.json"))
	var bare := []
	var wrong := []
	var red := []
	for id: String in Effects.table():
		var moments: Dictionary = Effects.table()[id]
		var seen := false
		for m: String in moments:
			if m != "name" and not m in ["cast", "flight", "hit", "stays", "worn", "wide", "friend", "puff", "sure"]:
				wrong.append([id, m])
			if not moments[m] is Array:
				continue
			for l: Dictionary in moments[m]:
				seen = true
				if not sheet.has(l.picture) and not ResourceLoader.exists(Effects.ART + l.picture + ".png"):
					wrong.append([id, l.picture])
				for word: String in l:
					if not word in WORDS:
						wrong.append([id, word])
				for c: String in [l.get("color", "skill"), l.get("till", "skill")]:
					if c == "skill":
						continue
					if not Color.html_is_valid(c):
						wrong.append([id, c])
					elif l.get("lies") and l.get("solid") and Color(c).h < 0.03 and Color(c).s > 0.6 and Color(c).v > 0.5:
						red.append(id)
		# (A bolt of a monster lands as its blow does.)
		if not seen and id[0] != "g":
			bare.append(id)
	ok("every skill has its effects (%s)" % [bare], bare.is_empty())
	ok("every picture and word of them is known (%s)" % [wrong], wrong.is_empty())
	ok("nothing red and solid on the ground (%s)" % [red], red.is_empty())


## Many great skills at once, and the lower qualities: fewer, and never without what tells the skill.
func crowd(u: RefCounted) -> void:
	var fx: Effects = view.effects
	var level: String = Quality._set
	var watched := Quality.adapts
	Quality.adapts = false
	var alone := {}
	var many := {}
	for q: String in ["high", "medium", "low"]:
		Quality.set_level(q)
		fx.alive.clear()
		for i in 4:
			fx.play("m:Inferno", "hit", Vector2(u.x, u.y), Vector2.INF, 80)
			if i == 0:
				alone[q] = fx.alive.size()
				alone[q + " wide"] = fx._covered()
		many[q] = fx._covered()
	# (On Low now.) What tells the player something is still there.
	var gone := []
	var o: Dictionary = g.fights.mirror.of(u)
	for id: String in Effects.table():
		for m: String in ["hit", "stays", "worn", "friend", "flight", "puff"]:
			var all: Variant = Effects.table()[id].get(m)
			fx.alive.clear()
			if all is Array and all:
				fx.play(id, m, Vector2(u.x, u.y), Vector2(u.x + 40, u.y), 60, o)
				if fx.alive.is_empty():
					gone.append([id, m])
	fx.alive.clear()
	Quality.adapts = watched
	Quality.set_level(level)
	Quality._set = level
	ok("fewer on Medium, fewer still on Low (%s)" % [alone], alone.high > alone.medium and alone.medium > alone.low and alone.low > 3 and alone["high wide"] > alone["low wide"])
	ok("on Low every hit, heal, shield and snare still shows (%s)" % [gone], gone.is_empty())
	ok("four Infernos at once are held back (%s)" % [many], many.high < alone["high wide"] * 3 and many.low < many.high * 0.7)


func quiet() -> void:
	for o: RefCounted in R.gobs + R.units:
		o.cd = 99.0
		o.max = 1e6
		o.hp = 1e6
	for u: RefCounted in R.units:
		u.kcd = 99.0
		u.ccd = 99.0
		u.rcd = 99.0
		u.scd = 99.0
		u.hgcd = 99.0
		u.wcd = 99.0
		u.bcd = 99.0


func place(foes: Array, u: RefCounted) -> void:
	quiet()
	for i in foes.size():
		foes[i].x = u.x + cos(i * 0.7) * 26
		foes[i].y = u.y + sin(i * 0.7) * 26
		foes[i].snared = 99.0
	g.sound.heard.clear()
	g.sound._impact = 0


func still_now() -> void:
	for i in 40:
		quiet()
		await process_frame
	R.txt.clear()
	view.effects.alive.clear()
	g.sound.heard.clear()
	g.sound._impact = 0


func body(b: RefCounted) -> Node:
	return view.fighters._all.get(g.fights.mirror.of(b).get("vid"))


# In which picture after the blow each part of it first shows.
func blow(what: String, go: Callable, on: RefCounted, by: RefCounted) -> void:
	var o: Dictionary = g.fights.mirror.of(on)
	var hp: float = on.hp
	var had: int = R.txt.size()
	go.call()
	if on.hp == hp:
		print("      %s: it missed" % what)
		return
	var began := {}
	var arm := 0
	var furthest := -9.0
	var way := Vector2(on.x - by.x, on.y - by.y).normalized()
	for i in range(1, 25):
		quiet()
		on.hp = hp - 20
		await process_frame
		var now := {
			flash = view.fx.flash(o) > 0.5, recoil = view.fx.offset(o).length() > 1.5, bar = view.fx.health(o) < hp,
			light = view.effects.alive.any(func(b: Effects.Bit) -> bool: return b.age >= 0 and Effects.table()["a:hit"].hit.has(b.line) or b.age >= 0 and Effects.table()["a:big"].hit.has(b.line)),
			sound = not g.sound.heard.is_empty(), number = R.txt.slice(had).any(func(t: Dictionary) -> bool: return view.fx.late(t) != INF),
		}
		for k: String in now:
			if now[k] and not began.has(k):
				began[k] = i
		var f: Node = body(by)
		if f and f._figure:
			for hand: String in ["main", "off"]:
				var at: Vector3 = f._figure.hand_at(hand).origin.rotated(Vector3.UP, f._figure.rotation.y)
				var far := Vector2(at.x, at.z).dot(way)
				if far > furthest and i < 12:
					furthest = far
					arm = i
	print("      %s: %s, hand furthest %.2f m in picture %d" % [what, began, furthest, arm])
	ok("%s: all of it in one picture, in time" % what, began.size() == 6 and began.values().max() - began.values().min() <= 1 and began.values().max() <= ceili(MOST * 60) + 1)
