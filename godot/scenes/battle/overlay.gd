## What is drawn flat over a battle (js/delve3doverlay.js, districtBanner in js/fx.js, d3Mood in js/delve3dlight.js): health
## bars, damage numbers, spells in flight, the districts' standards, and the mood of the picture. The buttons, the
## faces and the map are ui/'s.
class_name Overlay
extends CanvasLayer

const WAVES := 72

var loot := Loot.new()
var shown: Array[Dictionary] = []  ## who is on the screen and where: o, unit, p (over the head), foot
## The bottom edge of the message at the top of the screen, and how wide it is (ui/ says; none: an empty one). The
## boss's bar, casts and fuses that it would hide show just under it.
var said := Rect2()
## The chest or door close enough to open (js/nearby.js says which; ui/ asks the rules): x, y, r, name. None: {}.
var near := {}
var took := 0.0  ## how long its drawing took last time, in milliseconds
var _battle: BattleView
var _face := Node2D.new()
var _edges := MeshInstance2D.new()
var _size := Vector2.ZERO
var _falls := MeshInstance2D.new()  # rain or snow over the Mist
var _fell := 0.0
var _pen := Pen.new()
var _font: Font
var _heavy: Font


func _init(of: BattleView) -> void:
	_battle = of
	layer = 0
	_font = _write("res://ui/fonts/nunito-sans-700.woff2")
	_heavy = FontVariation.new()
	(_heavy as FontVariation).base_font = _font
	(_heavy as FontVariation).variation_embolden = 0.5
	add_child(_face)
	_face.draw.connect(_draw_face)
	for i in 2:
		var over := Node2D.new()
		_face.add_child(over)
		_pen.writing.append(over.get_canvas_item())
	var m := ShaderMaterial.new()
	m.shader = Paint.file("res://scenes/battle/edges.gdshader")
	m.set_shader_parameter("day", 1.0 if of.day else 0.0)
	_edges.material = m
	add_child(_edges)
	var falls := ShaderMaterial.new()
	falls.shader = Paint.file("res://scenes/battle/weather.gdshader")
	_falls.material = falls
	_falls.mesh = _scattered(1400)
	_falls.visible = false
	add_child(_falls)


static func _write(path: String) -> Font:
	return load(path) if ResourceLoader.exists(path) else ThemeDB.fallback_font


func heard(kind: String, a: Array) -> void:
	if kind == "restore":
		HealMarks.heard(a[0], a[1] if a.size() > 1 else null)


func step(dt: float) -> void:
	loot.step(dt * Fray.num(Fray.R, "speed", 1))
	var size := get_viewport().get_visible_rect().size
	if size != _size:
		_size = size
		_edges.material.set_shader_parameter("size", size)
		_edges.mesh = _rim(size, _battle.day)
	_rain(dt, size)
	_face.queue_redraw()


# The grid that darkens the picture's edges, without the cells it leaves as they are (the sums: edges.gdshader).
static func _rim(size: Vector2, day: bool) -> ArrayMesh:
	const COLS := 32
	const ROWS := 24
	var spots := PackedVector3Array()
	var uvs := PackedVector2Array()
	var dark: Array[bool] = []
	for y in ROWS + 1:
		for x in COLS + 1:
			var uv := Vector2(float(x) / COLS, float(y) / ROWS)
			var off := (uv * size - size * Vector2(0.5, 0.5 if day else 0.48)).length() / (size.length() / 2)
			spots.append(Vector3.ZERO)  # (the shader puts them where they go)
			uvs.append(uv)
			dark.append(off > (0.55 if day else 0.32) or not day and uv.y < 0.45)
	var index := PackedInt32Array()
	for y in ROWS:
		for x in COLS:
			var i := y * (COLS + 1) + x
			var four := [i, i + 1, i + COLS + 2, i + COLS + 1]
			if four.any(func(k: int) -> bool: return dark[k]):
				for k: int in [0, 1, 2, 0, 2, 3]:
					index.append(four[k])
	var all := []
	all.resize(Mesh.ARRAY_MAX)
	all[Mesh.ARRAY_VERTEX] = spots
	all[Mesh.ARRAY_TEX_UV] = uvs
	all[Mesh.ARRAY_INDEX] = index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, all)
	return out


# One sheet for the light of the snow, then so many drops or flakes: what each corner says, weather.gdshader reads.
static func _scattered(most: int) -> ArrayMesh:
	var dice := RandomNumberGenerator.new()
	dice.seed = 7
	var spots := PackedVector2Array()
	var corners := PackedVector2Array()
	var own := PackedColorArray()
	var index := PackedInt32Array()
	for i in most + 1:
		var at := Vector2(dice.randf(), dice.randf())
		var c := Color(dice.randf(), dice.randf(), dice.randf(), dice.randf())
		for corner: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]:
			spots.append(at)
			corners.append(corner)
			own.append(c)
		for k: int in [0, 1, 2, 0, 2, 3]:
			index.append(i * 4 + k)
	var all := []
	all.resize(Mesh.ARRAY_MAX)
	all[Mesh.ARRAY_VERTEX] = spots
	all[Mesh.ARRAY_TEX_UV] = corners
	all[Mesh.ARRAY_COLOR] = own
	all[Mesh.ARRAY_INDEX] = index
	var out := ArrayMesh.new()
	out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, all)
	return out


# (It stands still while the game waits, and where moving things are turned off.)
func _rain(dt: float, size: Vector2) -> void:
	var R := Fray.R
	var mist: Variant = R.get("mist")
	var now := str(mist.get("weather")) if mist else ""
	_falls.visible = now in ["Rain", "Blizzard"]
	if not _falls.visible:
		return
	if Fray.moves and Fray.num(R, "speed", 1) and not R.get("over"):
		_fell = fposmod(_fell + dt, 600)
	var m: ShaderMaterial = _falls.material
	m.set_shader_parameter("size", size)
	m.set_shader_parameter("snow", now == "Blizzard")
	m.set_shader_parameter("many", size.x * size.y / (1900.0 if now == "Blizzard" else 700.0))
	m.set_shader_parameter("time", _fell)


func _bar(x: Pen, p: Vector2, w: float, much: float, col: String) -> void:
	x.ink = Pen.hue("rgba(0,0,0,.7)")
	x.fill_rect(p.x - w / 2 - 1, p.y - 1, w + 2, 6)
	x.ink = Pen.hue(col)
	x.fill_rect(p.x - w / 2, p.y, w * maxf(0, much), 4)


func _draw_face() -> void:
	var began := Time.get_ticks_usec()
	var x := _pen
	var R := Fray.R
	var scr := _battle.screen
	var size := get_viewport().get_visible_rect().size
	var crowd := Fray.crowded()
	x.paint_on(_face)
	for c in x.writing:
		RenderingServer.canvas_item_clear(c)
	shown.clear()
	if R.mode == "raid" and R.map.theme != "road":
		for camp: Dictionary in R.map.camps:
			if not Fray.seen(camp):
				continue
			var foot := _battle.screen(camp.x + 52, 0, camp.y - 10)
			if foot.y < 0 or foot.y > size.y + 120 or foot.x < -80 or foot.x > size.x:
				continue
			var tip := _battle.screen(camp.x + 52, 2.5, camp.y - 10)
			_standard(x, camp, foot, clampf((foot.y - tip.y) / 67, 0.65, 1.25))
	loot.draw(x, scr, _font, 12 * Fray.writing)
	if near:
		NearMark.draw(x, near, scr, _font, _battle.time)
	SupportMarks.banners(x, scr, crowd)
	for u: Dictionary in R.units:
		_champion(x, u, crowd)
	var last: Array[Array] = []
	for g in Fray.up:
		_monster(x, g, crowd, last)
	# (Struck down, but the blow is still on its way: its bar stays that long.)
	for g in _battle.fx.falling():
		if Fray.shown(g):
			_monster(x, g, crowd, last)
			shown.pop_back()
	# The guards of the opening's street, and the necromancer's dead: a friend's bar, not a monster's.
	for k: Dictionary in Fray.list(R, "clones"):
		if k.get("guard") or k.get("minion"):
			_bar(x, _battle.screen(k.x, 1.45, k.y), 26, k.hp / k.max, "#6fa8e8" if k.get("guard") else "#9dff9a")
	for f: Dictionary in R.fx:
		if not Fray.moves or not f.k in ["slash", "claw"]:
			_flight(x, f, scr)
	for m in _battle.fx.marks:
		if m.t <= m.all and not m.f.get("own"):
			_flight(x, m.f.merged({t = m.t}, true), scr)
	HitMarks.sparks(x, _battle.fx, scr, 1.4)
	HitMarks.glints(x, _battle.fx, scr)
	var goal := MistMarks.target()
	if goal:
		var p := _battle.screen(goal.x, 0, goal.y)
		if p.x >= 0 and p.x <= size.x and p.y >= 0 and p.y <= size.y + 70:
			MistMarks.beacon(x, goal, p, minf(72, maxf(20, p.y - 24)))
	Numbers.draw(x, scr, 13 * Fray.writing, _font, _heavy, crowd, _battle.fx)
	last.sort_custom(func(a: Array, b: Array) -> bool: return a[1].y < b[1].y)
	for l in last:
		if l[0].get("boss") and l[0].get("aggro"):
			TrickMarks.boss_bar(x, l[0], _battle.fx.health(l[0]), _clear(l[1], 6), _font)
		TrickMarks.over(x, l[0], _clear(l[1], 26), l[2])
	x.flush()
	took = (Time.get_ticks_usec() - began) / 1000.0


func _clear(p: Vector2, up: float) -> Vector2:
	if said.size and p.x + 30 > said.position.x and p.x - 30 < said.end.x and p.y > 0:
		return Vector2(p.x, maxf(p.y, said.end.y + up))
	return p


# How far an arrow or a bolt has flown, 0 to 1: it is there as it is seen to strike.
static func _flown(f: Dictionary) -> float:
	return Fray.unit(((0.18 if f.k == "arrow" else 0.22) - f.t) / Fx.FLIES)


func _champion(x: Pen, u: Dictionary, crowd: bool) -> void:
	var p := _battle.screen(u.x, 1.45, u.y)
	shown.append({o = u, unit = true, p = p, foot = _battle.screen(u.x, 0, u.y)})
	if _battle.fx.down(u):
		return
	var bubble := Fray.num(u, "bubT")
	if bubble > 0:
		# A Shield Bubble: a faint sphere round the body (flickering out in its last second).
		var m := _battle.screen(u.x, 0.75, u.y)
		var r := maxf(14, absf(_battle.screen(u.x + 20, 0.75, u.y).x - m.x) * 1.15)
		var a: float = 0.5 + 0.5 * sin(Fray.R.t * 20) if bubble < 1 else 1.0
		if a == 1:
			r = roundf(r * 2) / 2
			x.stamp(["bubble", r], Transform2D(0, m), _bubble.bind(r, 1.0))
		else:
			x.save()
			x.shift(m.x, m.y)
			_bubble(x, r, a)
			x.restore()
	var much: float = _battle.fx.health(u) / u.max
	_bar(x, p, 30, much, "#4fd17a" if much > 0.35 else "#e0402a")
	var mid := _battle.screen(u.x, 0.7, u.y)
	WoundMarks.draw(x, u, p - Vector2(15, 0), mid, crowd)
	WoundMarks.motes(x, u, mid)
	SupportMarks.dots(x, u, p + Vector2(15, 0), crowd)
	WoundMarks.self_heal(x, u, mid, 1.4)
	if Fray.num(u, "sh") > 0:
		x.ink = Pen.hue("#9fc4ff")
		x.fill_rect(p.x - 15, p.y - 4, 30 * minf(1, u.sh / u.max), 2)
	if Fray.leads(u):
		x.ink = Pen.hue("#ffd34d")
		x.begin()
		x.move(p.x, p.y - 6)
		x.to(p.x - 6, p.y - 14)
		x.to(p.x + 6, p.y - 14)
		x.fill()
	if u.get("tag") and Fray.num(u, "tagT") > 0:
		x.words(u.tag, p.x, p.y - 20, _font, 11 * Fray.writing, Pen.hue("#ffe9a8"))


static func _bubble(x: Pen, r: float, a: float) -> void:
	var c := Pen.hue("#8fd8ff")
	x.soft = Pen.sunny(-r * 0.2, -r * 0.25, r * 1.3, [[0.0, Color(0.9, 0.97, 1, 0.22 * a)], [0.6, Color(c, 0.1 * a)], [1.0, Color(c, 0.32 * a)]])
	x.line = Color(Pen.hue("#c8eeff"), 0.5 * a)
	x.wide = 1.5
	x.ring(0, 0, r)
	x.fill()
	x.soft = {}
	x.stroke()


func _monster(x: Pen, g: Dictionary, crowd: bool, last: Array[Array]) -> void:
	# How tall it stands: Quaternius' monsters ('q-' bodies: goblins, imps) are made half the height of Kenney's.
	var look := Fray.look_of(g)
	var tall := 1.7 if String(look.get("body", "")).begins_with("q-") else 3.4
	var boss := Fray.yes(g.get("boss"))
	var h: float = (0.9 if look.get("wolf") else float(look.get("s", 1)) * tall) * (1.5 if boss else float(Fray.named_look(g)[0])) + (0.45 if g.get("mini") else 0.2)
	var p := _battle.screen(g.x, h, g.y)
	shown.append({o = g, unit = false, p = p, foot = _battle.screen(g.x, 0, g.y)})
	if not get_viewport().get_visible_rect().grow(120).has_point(p):
		return
	var wide := 58.0 if boss else 24.0
	var left := _battle.fx.health(g)
	var hurt: bool = g.get("aggro") and left < g.max
	var keg := _battle.screen(g.x, 1.2, g.y - 6)
	# What must be seen at once comes last, over the numbers.
	var now := TrickMarks.urgent(g)
	if now or boss:
		last.append([g, p, keg])
	else:
		TrickMarks.over(x, g, p, keg)
	x.alpha = 0.5 if crowd and not now and not is_same(g, Fray.after()) else 1.0
	var own := Fray.named(g)
	if own and not g.get("dead"):  # (a name of its own, over its head: the rules hand it over as it is to be read)
		# (Just over its head; over its bar once it is hurt.)
		var it := _battle.fighters.body(g)
		var crown := it.head() if it else Vector3.INF
		var over := p if hurt or crown == Vector3.INF else _battle.screen(crown.x / Fray.S, crown.y + 0.3, crown.z / Fray.S)
		x.words(own, over.x, over.y - 9, _font, 12 * Fray.writing, Pen.hue("#ffe2a0"), 3, Pen.hue("#1a1208"))
	if g.get("denSleeper"):  # (asleep until somebody comes near: field.road.sleep in js/text.js)
		x.words("Zzz", p.x, p.y - 5, _font, 14 * Fray.writing, Pen.hue("#c7eaff"), 3, Pen.hue("#101520"))
	if hurt and not boss:
		_bar(x, p, wide, left / g.max, "#d33")
	SupportMarks.dots(x, g, p + Vector2(wide / 2, 0), crowd)
	x.alpha = 1
	WoundMarks.draw(x, g, p - Vector2(wide / 2, 0) if hurt else Vector2.INF, _battle.screen(g.x, h * 0.45, g.y), crowd)
	var f := _battle.fighters.body(g)
	var starts := f.noticed() if f else INF
	if starts < INF or Fray.num(g, "daze") > 0:
		var top := f.head() if f else Vector3.INF
		var head := _battle.screen(g.x, h * 0.8, g.y) if top == Vector3.INF else _battle.screen(top.x / Fray.S, top.y + 0.16, top.z / Fray.S)
		Startle.draw(x, head, starts)
		TrickMarks.dizzy(x, g, head)
	if Fray.num(g, "taunt") > 0:
		x.words("!", p.x, p.y - 10, _font, 14, Pen.hue("#ffb347"))


# Spells in flight, slashes and claws, heals and puffs.
func _flight(x: Pen, f: Dictionary, scr: Callable) -> void:
	if f.get("own"):  # (a skill with an effect of its own: scenes/effects/)
		return
	match f.k:
		"arrow", "bolt", "beam":
			if f.k != "beam" and Fray.moves and _flown(f) >= 1:
				return
			var from := Vector2(f.x, f.y)
			var till := Vector2(f.x2, f.y2)
			var q: float = 1.0 if f.k == "beam" else _flown(f)
			var head := from.lerp(till, q)
			var tail := from if f.k == "beam" else head - (till - from).normalized() * 16
			var a: Vector2 = scr.call(tail.x, 0.75, tail.y)
			var b: Vector2 = scr.call(head.x, 0.75, head.y)
			if f.k == "bolt":
				return HitMarks.bolt(x, a, b, f.col if f.get("col") else "#9ab8ff")
			x.line = Pen.hue("rgba(125,255,168,.75)" if f.k == "beam" else "#efe4c8")
			x.wide = 2.5
			x.round_ends = true
			x.lines([a, b])
			x.round_ends = false
		"slash":
			HitMarks.slash(x, scr.call(f.x, 0.7, f.y), f.a, f.t / 0.2, 1.2, f.cut if f.get("cut") else "")
		"claw":
			HitMarks.claw(x, scr.call(f.x, 0.7, f.y), f.t / 0.15, 1.1)
		"heal":
			HealMarks.bloom(x, scr.call(f.x, 1.1, f.y), f.t)
		"ring":
			GroundMarks.fall(x, f, scr)
		"sack":
			OwnMoves.sack(x, f, scr, 1.3)
		"puff":
			HitMarks.dust(x, scr.call(f.x, 0.2, f.y), f.t, 1.3)


# A district's standard: the goblins' red fork, or the blue star once it is free.
func _standard(x: Pen, camp: Dictionary, at: Vector2, size: float) -> void:
	var free := Fray.yes(camp.get("freed"))
	var age := 4 - Fray.num(camp, "cheer") if free and Fray.moves else 4.0
	var wave: float = Fray.R.t * 4 + Fray.num(camp, "i") if Fray.moves else 0.0
	var place := Transform2D(0, Vector2(size, size), 0, at)
	if age < 1.5:
		x.save()
		x.shift(at.x, at.y)
		x.stretch(size, size)
		_flag(x, free, age, wave)
		x.restore()
	else:
		# (it waves in so many steps, each drawn once)
		var step := roundi(fposmod(wave, TAU) / TAU * WAVES) % WAVES
		x.stamp(["flag", free, step], place, _flag.bind(free, age, step * TAU / WAVES))


static func _flag(x: Pen, free: bool, age: float, wave: float) -> void:
	x.ink = Pen.hue("#0c1019aa")
	x.begin()
	x.oval(0, 0, 10, 3)
	x.fill()
	if age < 1.5:
		var p := age / 1.5
		x.save()
		x.alpha = 1 - p
		x.line = Pen.hue("#ffdf88")
		x.wide = 2
		x.begin()
		x.oval(0, 0, 9 + 50 * p, 4 + 20 * p)
		x.stroke()
		x.ink = Pen.hue("#fff3b2")
		for i in 14:
			var t := maxf(0, p - (i % 4) * 0.06)
			x.fill_rect(sin(i * 2.4) * 34 * sqrt(t), -10 - t * (60 + (i % 5) * 12), 2, 4)
		x.restore()
	x.ink = Pen.hue("#251923")
	x.fill_rect(-2.5, -65, 5, 65)
	x.ink = Pen.hue("#dfae61")
	x.fill_rect(-1, -65, 2, 64)
	x.save()
	x.shift(0, -67)
	x.turn(PI / 4)
	x.ink = Pen.hue("#ffdd85")
	x.fill_rect(-3, -3, 6, 6)
	x.restore()
	x.shift(1, -62 + 32 * pow(1 - minf(1, age / 0.65), 3))
	var bend := func(i: float) -> float: return sin(i * 0.16 - wave) * i * 0.1
	x.begin()
	x.move(0, 0)
	for i in range(4, 41, 4):
		x.to(i, bend.call(i))
	x.to(34 if free else 26, 12 + bend.call(30))
	for i in range(40, -1, -4):
		x.to(i, 24 + bend.call(i))
	x.shut()
	x.wide = 4
	x.line = Pen.hue("#191625")
	x.stroke()
	var silk := ["#152e67", "#2979bc", "#132d6e"] if free else ["#641126", "#ce3938", "#6b0c23"]
	x.soft = Pen.sloping(Vector2.ZERO, Vector2(40, 0), [[0.0, Pen.hue(silk[0])], [0.48, Pen.hue(silk[1])], [1.0, Pen.hue(silk[2])]])
	x.fill()
	x.soft = {}
	x.wide = 1.5
	x.line = Pen.hue("#ffdc79" if free else "#ed9462")
	x.stroke()
	x.shift(15, 12 + bend.call(15))
	x.ink = Pen.hue("#fff3bc")
	x.begin()
	if free:
		for i in 8:
			x.to(cos(i * PI / 4) * (3 if i % 2 else 9), sin(i * PI / 4) * (3 if i % 2 else 9))
	else:
		for p: Vector2 in [Vector2(-9, -6), Vector2(0, 1), Vector2(9, -6), Vector2(6, 3), Vector2(0, 7), Vector2(-6, 3)]:
			x.to(p.x, p.y)
	x.fill()
