# The animation survey: each class with its starting weapon, and each goblin kind, plays its moves in the real game on the
# road's fields, one after another, with nobody else interfering. Saves pictures round whoever moves, and writes down
# every sixtieth of a second where their weapon, hand, hips and feet are (moves.json), for strips.py to lay out and judge.
#   xvfb-run -a -s "-screen 0 1400x800x24" godot --path godot -s ../tools/godot-check/design/survey.gd
#     --resolution 1266x585 --audio-driver Dummy --fixed-fps 60 -- size=1266x585 shots=<folder> who=tank,healer
#   who: any of the keys of PARTY and FOES. Changes nothing of the game.
extends "../ui/real/battles.gd"

const Road := preload("res://rules/battle/road.gd")
const Orders := preload("res://rules/battle/raidorders.gd")
const Hits := preload("res://rules/battle/raidhits.gd")
const Monsters := preload("res://rules/battle/raidmonsters.gd")
const Inv := preload("res://rules/core/inventory.gd")
const F := preload("res://rules/battle/fight.gd")
const PARTY := {
	tank = {role = "tank"}, healer = {role = "healer"},
	archer = {role = "damage", cls = "Archer"}, mage = {role = "damage", cls = "Mage", el = "fire"},
	necromancer = {role = "damage", cls = "Necromancer"}, brawler = {role = "damage", cls = "Brawler"},
	assassin = {role = "damage", cls = "Assassin"}, enhancer = {role = "enhancer"}, sabotager = {role = "sabotager"},
	# (the same again, with the rest of the skills, for film.gd)
	water = {role = "damage", cls = "Mage", el = "water"}, earth = {role = "damage", cls = "Mage", el = "earth"},
	wind = {role = "damage", cls = "Mage", el = "wind"}, storm = {role = "damage", cls = "Mage", el = "lightning"},
	priest = {role = "healer"}, bard = {role = "enhancer"}, witch = {role = "sabotager"},
}
## Which skills are photographed. The tank's Sweeping Slash is being made anew elsewhere.
const SKILLS := {
	tank = ["t:taunt", "k:bash", "w:wall", "r:wind"],
	healer = ["b:bubble", "h:mend", "h:renew", "h:grace", "h:chorus"],
	archer = ["d:volley", "d:barrage", "d:pin", "d:longshot"],
	mage = ["m:Ember Bolt", "m:Fireball", "m:Inferno", "d:blink", "d:repel"],
	necromancer = ["d:raise", "d:boneburst", "d:gravehands", "d:withertouch"],
	brawler = ["d:cleave", "d:whirl", "d:charge", "d:grit", "d:thirst"],
	assassin = ["d:bleed", "d:vanish", "d:shadowstep", "d:clone", "d:finish"],
	enhancer = ["s:Fury", "s:War Banner"], sabotager = ["s:Slow", "s:Snare"],
	water = ["m:Frost Shard", "m:Tidal Crash", "m:Maelstrom"], earth = ["m:Stone Spike", "m:Quake", "m:Landslide"],
	wind = ["m:Gale Blade", "m:Cyclone", "m:Tempest"], storm = ["m:Spark", "m:Chain Lightning", "m:Thunderstorm"],
	priest = ["h:balm", "h:bloom", "h:radiance", "h:tide", "h:cleanse"], bard = ["s:Vigor", "s:Haste", "s:Ward", "s:Focus", "s:Edge", "s:Pierce"],
	witch = ["s:Hex", "s:Silence", "s:Wither"],
}
const FOES := ["goblin", "goblin_archer", "goblin_shaman", "kobold", "hobgoblin", "powder_goblin", "goblin_knight", "goblin_warchief", "granary_troll"]
const SPOT := Vector2(1000, 2400)  # the clearing by the gate end of the fields
const WAY := 0.5  # which way they strike: to the right and a little toward us
const AWAY := Vector2(300, 2900)
const BLOW := [0.0, 0.07, 0.14, 0.22, 0.33, 0.5]
const CAST := [0.0, 0.1, 0.22, 0.4, 0.65, 1.0]
const FALL := [0.0, 0.12, 0.3, 0.55, 0.85, 1.4]
const CROP := Vector2(300, 236)

var R: RefCounted
var view: Node
var me: RefCounted
var foe: RefCounted
var where := {}  # who stands where, whatever the rules say
var log := {}
var eye := F.Body.new()  # whom the camera watches: nobody, on the spot where it all happens
var tips := {}
var curling := false


func play() -> void:
	var who := str(asked.get("who", "tank")).split(",")
	var heroes := Array(who).filter(func(k: String) -> bool: return PARTY.has(k))
	var foes := Array(who).filter(func(k: String) -> bool: return FOES.has(k))
	await ready_town(3)
	var c: Array = []
	for k: String in heroes if heroes else ["tank"]:
		var one := {name = k.capitalize(), star = 5.0, lv = 60.0, hp = 100.0, hero = false}
		var old: Dictionary = S().champs[0].duplicate(true)
		for f: String in ["cls", "el", "heals", "dskills", "sskills", "tskills", "model", "eq", "inv", "sw", "sc", "look", "skill", "legend"]:
			old.erase(f)
		old.merge(one, true)
		old.merge(PARTY[k], true)
		var ids: Array = SKILLS[k].map(func(id: String) -> String: return id.substr(2))
		old[{healer = "heals", damage = "dskills", tank = "tskills"}.get(old.role, "sskills")] = ids
		if old.role == "tank":
			old.tskills = ["wind"]
		load("res://rules/core/units.gd").add_cls(old)
		Inv.ensure_inv(old)
		if old.role == "tank":  # (Shield Bash needs one. off=goblin_shield: another)
			var it := str(asked.get("off", "buckler"))
			old.eq.off = {k = "shield", b = it, p = 4.0, n = it.capitalize()}
		print("      ", old.name, " ", old.get("cls", old.role), " holds ", old.eq.main.n, ", model ", old.get("model", "the usual body"))
		c.append(old)
	S().bench = []
	S().champs = c
	Road.on = true
	Road.road_upgrade()
	S().road = {circles = [], version = 2.0}
	ok("set out", Road.road_set_out())
	R = g.F.R
	var n := 0
	for o: RefCounted in R.gobs:
		o.aggro = true
		if n < foes.size():
			_become(o, foes[n])
		n += 1
	R.noisy = true
	g.fights.set_process(false)
	await rest(0.3)
	view = g.fights.view
	g.stage.visible = false
	R.fog.seen.fill(1)
	R.fog.vis.fill(1)
	R.fog.t = 1e9
	for i in heroes.size():
		await _hero(heroes[i], R.units[i])
	for i in heroes.size():
		await _falls(heroes[i], R.units[i])
	for i in foes.size():
		await _foe(foes[i], R.gobs[i])
	var out := FileAccess.open("%s/moves-%s.json" % [asked.shots, who[0]], FileAccess.WRITE)
	out.store_string(JSON.stringify(log))
	ok("%d moves" % log.size(), log.size() > 0)


# A goblin of the fields becomes one of another kind.
func _become(o: RefCounted, k: String) -> void:
	var K: Dictionary = Tables.MONSTER[k]
	o.k = k
	o.rng = K.get("rng", 0.0)
	o.boss = k in ["goblin_warchief", "granary_troll"]
	o.mini = k == "granary_troll"


# ---------- the stage ----------
func _far_away() -> void:
	where.clear()
	var i := 0
	for b: RefCounted in R.units + R.gobs:
		where[b] = AWAY + Vector2(i % 8 * 30, -(i / 8) * 40)
		i += 1


func _put(b: RefCounted, p: Vector2) -> void:
	where[b] = p


# One sixtieth of a second: the rules, then everybody back where the survey wants them, then the picture.
func tick(rules := true) -> void:
	for u: RefCounted in R.units:
		u.cd = 99.0
		u.scd = 99.0 if u != me else maxf(u.scd, 0.5)
		u.hgcd = maxf(u.hgcd, 0.5)
		u.kcd = maxf(u.kcd, 0.5)
		u.wcd = maxf(u.wcd, 0.5)
		u.bcd = maxf(u.bcd, 0.5)
		u.mp = u.mmax
	for o: RefCounted in R.gobs:
		o.cd = 99.0
		o.layAt = 1e9
		o.chantAt = 1e9
		o.aimNext = 1e9
		o.windup = o.windup if o == me else null
		if o.k == "powder_goblin" and not curling:
			o.fuse = null
			o.windup = null
	if rules:
		view.fx._hold = 0.0
		g.fights._run(R, 1.0 / 60)
	for b: RefCounted in where:
		if not b.dead and not (b == me and (b.rush or b.dash)):
			b.x = where[b].x
			b.y = where[b].y
			# (This is where they belong: far from it they would only walk back, and never end a prayer.)
			if b in R.units:
				b.home = {x = b.x, y = b.y}
	R.lead = R.units[0]
	# (Those who have fallen are out of the way too.)
	for b: RefCounted in R.units:
		if b.dead and b != me and where.has(b):
			b.x = AWAY.x
			b.y = AWAY.y
	eye.x = me.x
	eye.y = me.y
	eye.hp = 1.0
	eye.max = 1.0
	R.sel = eye
	R.over = false
	g.fights._paint(1.0 / 60)
	await process_frame


func _figure(b: RefCounted) -> Node:
	return view.fighters._all.get(g.fights.mirror.of(b).get("vid"))


# Plays a move and takes its pictures. go: what begins it; each: what goes on every frame (the time since).
func _move(called: String, times: Array, go: Callable, each := Callable(), settle := 0.7) -> void:
	for i in int(settle * 60):
		await tick()
	go.call()
	var frames := []
	var next := 0
	var last: float = times[-1]
	for i in int(last * 60) + 2:
		if each:
			each.call(i / 60.0)
		await tick()
		frames.append(_bones(b_time(i)))
		if next < times.size() and i >= int(times[next] * 60):
			await _shoot("%s-%d" % [called.replace("/", "-"), next])
			next += 1
	log[called] = {frames = frames, way = WAY, times = times}


func b_time(i: int) -> float:
	return i / 60.0


func _shoot(called: String) -> void:
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	var pic := root.get_texture().get_image()
	var scale := pic.get_size().y / root.get_visible_rect().size.y
	var at: Vector2 = view.screen(me.x, 0.6, me.y) * scale
	var way := Vector2.from_angle(WAY)
	at += Vector2(signf(way.x) * 42, 0)
	var from := (at - CROP / 2).clamp(Vector2.ZERO, Vector2(pic.get_size()) - CROP)
	pic.get_region(Rect2i(Vector2i(from), Vector2i(CROP))).save_png("%s/%s.png" % [asked.shots, called])


# Where the parts of whoever moves are, in metres of the world.
func _bones(t: float) -> Dictionary:
	var f := _figure(me)
	if f == null or f._figure == null:
		return {t = t}
	var fig: Node = f._figure
	var sk: Skeleton3D = fig.bones
	var out := {t = t, at = _v(f.global_position), clip = fig._now, pos = fig._player.current_animation_position if fig._player.is_playing() else -1.0, yaw = fig.global_rotation.y}
	for part: Array in [["hand", ["RightHand", "hand_r"]], ["off", ["LeftHand", "hand_l"]], ["hips", ["Hips", "pelvis"]], ["head", ["Head"]], ["lfoot", ["LeftToeBase", "ball_l"]], ["rfoot", ["RightToeBase", "ball_r"]], ["lank", ["LeftFoot", "foot_l"]], ["rank", ["RightFoot", "foot_r"]]]:
		var i := _bone(sk, part[1])
		if i >= 0:
			var at: Transform3D = sk.global_transform * sk.get_bone_global_pose(i)
			out[part[0]] = _v(at.origin)
			if part[0] in ["hand", "off"]:
				out[part[0] + "_tip"] = _v(at * _tip(fig, i))
	return out


static func _bone(sk: Skeleton3D, ends: Array) -> int:
	for i in sk.get_bone_count():
		for e: String in ends:
			if sk.get_bone_name(i) == e or sk.get_bone_name(i).ends_with(":" + e) or sk.get_bone_name(i).ends_with("_" + e) or sk.get_bone_name(i) == "mixamorig" + e:
				return i
	return -1


# The far end of what a hand holds, in that hand's measure: the furthest corner that goes wholly with the hand.
func _tip(fig: Node, bone: int) -> Vector3:
	var key := [fig, bone]
	if tips.has(key):
		return tips[key]
	var best := Vector3.ZERO
	var m: MeshInstance3D = fig._solid[0]
	var mesh: Mesh = fig._full if fig._full else m.mesh
	var bind := -1
	for i in m.skin.get_bind_count():
		if m.skin.get_bind_bone(i) == bone or m.skin.get_bind_name(i) == fig.bones.get_bone_name(bone):
			bind = i
	for s in mesh.get_surface_count():
		var a := mesh.surface_get_arrays(s)
		var each: int = a[Mesh.ARRAY_BONES].size() / a[Mesh.ARRAY_VERTEX].size()
		for i in a[Mesh.ARRAY_VERTEX].size():
			if a[Mesh.ARRAY_BONES][i * each] == bind and a[Mesh.ARRAY_WEIGHTS][i * each] > 0.99:
				var p: Vector3 = m.skin.get_bind_pose(bind) * a[Mesh.ARRAY_VERTEX][i]
				if p.length() > best.length():
					best = p
	tips[key] = best
	return best


static func _v(p: Vector3) -> Array:
	return [snappedf(p.x, 0.001), snappedf(p.y, 0.001), snappedf(p.z, 0.001)]


# ---------- who does what ----------
func _hero(k: String, u: RefCounted) -> void:
	me = u
	foe = R.gobs[4]
	var ahead := Vector2.from_angle(WAY)
	var far: float = {melee = 26.0, tank = 26.0}.get(u.beh, 95.0)
	var scene := func() -> void:
		_far_away()
		_put(me, SPOT)
		_put(foe, SPOT + ahead * far)
		me.face = WAY
		foe.max = 1e6
		foe.hp = 1e6
	scene.call()
	await _move(k + "/stand", [0.0, 0.5, 1.0], func() -> void: pass, Callable(), 2.0)
	await _move(k + "/blow", BLOW, func() -> void: Hits.raid_strike(me, foe))
	for run: Array in [["walk", 45.0], ["run", u.spd]]:
		await _go(k + "/" + run[0], run[1])
	scene.call()
	await _move(k + "/hit", [0.0, 0.05, 0.1, 0.16, 0.25, 0.4], func() -> void:
		me.hp = me.max
		Hits.raid_hurt_unit(me, me.max * 0.25, foe))
	for id: String in SKILLS[k]:
		if asked.has("only") and not asked.only in id:
			continue
		scene.call()
		var body: RefCounted = null
		me.hp = me.max * (0.4 if id in ["r:wind", "d:thirst"] else 1.0)
		for u2: RefCounted in R.units:
			if u2 != me and id[0] in ["h", "b"]:
				_put(u2, SPOT + Vector2(-30, 50))
				u2.hp = u2.max * 0.5
				body = u2
		if id == "d:charge" or id == "d:shadowstep":
			_put(foe, SPOT + ahead * 100)
		if id == "d:repel":
			_put(foe, SPOT + ahead * 60)
		if id == "d:raise" or id == "d:boneburst":
			var dead: RefCounted = R.gobs[7]
			dead.x = SPOT.x + 40
			dead.y = SPOT.y - 20
			where.erase(dead)
			dead.dead = true
			if id == "d:boneburst":
				load("res://rules/battle/classskills.gd").raise_dead(me, dead)
		if id[0] == "h":
			for u2: RefCounted in R.units:
				u2.hp = u2.max * 0.5
		var said := [""]
		await _move(k + "/" + id.substr(2).to_lower().replace(" ", ""), CAST if id != "h:grace" else [0.0, 0.3, 0.8, 1.4, 1.85, 2.2], func() -> void:
			me.scd = 0.0
			me.hgcd = 0.0
			me.kcd = 0.0
			me.wcd = 0.0
			me.bcd = 0.0
			me.rcd = 0.0
			me.hcd.clear()
			me.mp = me.mmax
			me.cast = null
			said[0] = Orders.raid_cast(me, id, WAY, body if id[0] == "b" else null)
			if Vector2(me.x, me.y).distance_to(SPOT) > 12:
				_put(me, Vector2(me.x, me.y)), Callable(), 4.0)
		ok("%s casts %s %s" % [k, id, said[0]], said[0] == "")
		me.spin = null
		me.hid = 0.0
	_far_away()


func _falls(k: String, u: RefCounted) -> void:
	me = u
	_far_away()
	_put(me, SPOT)
	_put(foe, SPOT + Vector2.from_angle(WAY) * 26)
	me.face = WAY
	await _move(k + "/death", [0.0, 0.3, 0.8, 1.4, 2.3, 3.5], func() -> void:
		me.saved = true
		me.hp = 1.0
		Hits.raid_hurt_unit(me, me.max * 5, foe), Callable(), 2.0)
	_far_away()


# Goes along at so many steps a second, down the way they face.
func _go(called: String, speed: float) -> void:
	var on := [0.0]
	var from := SPOT - Vector2.from_angle(WAY) * speed * 1.3
	_far_away()
	_put(me, from)
	# (Under way for a while first, so that the walk has settled.)
	for i in 40:
		on[0] += speed / 60
		_put(me, from + Vector2.from_angle(WAY) * on[0])
		await tick()
	await _move(called, [0.0, 0.12, 0.24, 0.36, 0.48, 0.6], func() -> void: pass, func(_t: float) -> void:
		on[0] += speed / 60
		_put(me, from + Vector2.from_angle(WAY) * on[0]), 0.0)


func _foe(k: String, o: RefCounted) -> void:
	me = o
	foe = R.units[0]
	foe.max = 1e6
	foe.hp = 1e6
	var far: float = 100.0 if o.rng else (34.0 if o.boss else 26.0)
	var scene := func() -> void:
		_far_away()
		_put(me, SPOT)
		_put(foe, SPOT + Vector2.from_angle(WAY) * far)
		me.tgt = foe
		me.hp = 1e6
		me.max = 1e6
		me.face = WAY
	scene.call()
	await _move(k + "/stand", [0.0, 0.5, 1.0], func() -> void: pass, Callable(), 2.0)
	await _move(k + "/blow", BLOW, func() -> void: Monsters._strike(me, foe, 1.0))
	await _go(k + "/walk", 45.0)
	await _go(k + "/run", 70.0 * Tables.MONSTER[k].get("spd", 1.0))
	scene.call()
	await _move(k + "/hit", [0.0, 0.05, 0.1, 0.16, 0.25, 0.4], func() -> void: Hits.raid_hurt_gob(me, 20.0, foe, ""))
	scene.call()
	var RAID: Dictionary = Tables.RAID
	match k:
		"goblin_archer":
			await _move(k + "/aim", [0.0, 0.3, 0.7, 1.1, 1.3, 1.5], func() -> void:
				me.aim = load("res://rules/battle/goblintricks.gd").line_along(me, WAY, 100.0, load("res://rules/battle/goblintricks.gd").TRICK.aim))
		"goblin_shaman":
			_put(R.gobs[8], SPOT + Vector2(-30, 40))
			await _move(k + "/chant", [0.0, 0.3, 0.8, 1.3, 1.8, 2.4], func() -> void: me.cast = {from = R.t, end = R.t + RAID.chant.time})
		"powder_goblin":
			await _move(k + "/curl", [0.0, 0.15, 0.3, 0.5, 0.8, 1.1], func() -> void:
				curling = true
				me.fuse = {stop = R.t})
			curling = false
			me.fuse = null
			me.windup = null
		"kobold":
			await _move(k + "/laysnare", [0.0, 0.2, 0.4, 0.6, 0.9, 1.2], func() -> void: me.lay = {from = R.t, end = R.t + 1.0})
		"goblin_warchief":
			await _move(k + "/heavy", [0.0, 0.4, 0.8, 1.1, 1.3, 1.6], func() -> void:
				me.windup = {target = foe, x = foe.x, y = foe.y, radius = RAID.circle.boss, from = R.t, end = R.t + RAID.circle.time})
	me.windup = null
	me.cast = null
	me.aim = null
	scene.call()
	await _move(k + "/death", FALL, func() -> void:
		me.hp = 1.0
		Hits.raid_hurt_gob(me, 9.0, foe, ""))
