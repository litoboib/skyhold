## The painted ground of a battle in the open (js/raidground.js): the scorched town with its road and plazas, the
## Mist's woods, snow and leaf litter. Drawn once, at half size, into a picture (picture()).
class_name GroundPaint

const CELL := 120.0
static var _painters := []
## The ground as it is being painted: to be shown until its picture is there (which then says that it has changed), or
## every battle in the open would begin with one picture of bare ground.
static var wet: ViewportTexture


## The picture of map m's ground, with more drawn on it by extra(pen), in the level's units. (It comes a moment
## later: until then what is returned is of the ground's own plain colour.)
static func picture(host: Node, m: Dictionary, extra: Callable) -> ImageTexture:
	var plain := Image.create_empty(64, 2, false, Image.FORMAT_RGBA8)
	plain.fill(under(false, m))
	if m.get("divide"):
		var from := roundi(64 * m.divide / m.w)
		plain.fill_rect(Rect2i(from, 0, 64 - from, 2), under(true, m))
	var out := ImageTexture.create_from_image(plain)
	_draw_into(host, m, extra, out)
	return out


## The plain colour everything else on map m's ground is painted over (frost: in its frozen half).
static func under(frost: bool, m: Dictionary) -> Color:
	var zone := Zones.here()
	if zone:
		return Color(zone.ground.earth[0])
	var mist: Variant = Fray.R.get("mist")
	if frost or (mist != null and mist.get("region") == "frost" and not m.get("divide")):
		return Pen.hue("#889eaf")
	return Pen.hue("#253e37" if mist != null else ("#3b4430" if m.get("theme") == "defense" else "#4a3d31"))


static func _draw_into(host: Node, m: Dictionary, extra: Callable, out: ImageTexture) -> void:
	var view := SubViewport.new()
	var zone := Zones.here()
	var outer: float = zone.ground.get("outer", 0.0) if zone else 0.0
	var fine: float = zone.ground.get("fine", 1.0) if zone and not Quality.sparse() else 0.5
	view.size = Vector2i(roundi((m.w + 2 * outer) * fine), roundi((m.h + 2 * outer) * fine))
	view.disable_3d = true
	view.render_target_update_mode = SubViewport.UPDATE_ONCE
	var face := Node2D.new()
	if zone:
		view.add_child(_earth(m, zone, Vector2(view.size)))
	view.add_child(face)
	face.draw.connect(func() -> void:
		var x := Pen.new()
		x.paint_on(face)
		x.stretch(fine, fine)
		x.shift(outer, outer)
		if not zone:
			ground(x, m)
		extra.call(x)
		x.flush()
	)
	host.add_child(view)
	wet = view.get_texture()
	await RenderingServer.frame_post_draw
	if not is_instance_valid(view):
		return
	# (One step in each picture: together they would hold up one of them for a tenth of a second and more.)
	var im: Image
	for go in 3:
		await host.get_tree().process_frame
		if not is_instance_valid(view):
			return
		match go:
			0:
				im = view.get_texture().get_image()
			1:
				im.generate_mipmaps()
			2:
				if zone and zone.ground.get("spare"):
					im.convert(Image.FORMAT_RGB565)  # (two bytes a dot in place of four)
	out.set_image(im)
	wet = null
	view.queue_free()


# The ground of a place that has a table (scenes/scenery/).
static func _earth(m: Dictionary, zone: Dictionary, size: Vector2) -> ColorRect:
	var how: Dictionary = zone.ground
	var pools := Scenery.pools(m, zone)
	var ways := Scenery.ways(m)
	if how.get("ruts") and ways[1].size() > 1:
		ways = [ways[0], [], _ruts(ways[1], ways[2] if ways.size() > 2 else [])]
	if m.has("blocks"):
		for i in ways.size():
			ways[i] = _round(ways[i])
	var path: Array = ways[2] if ways.size() > 2 else []
	var shut: Array = m.blocks if m.has("blocks") else m.houses
	var plots: Array = zone.get("plots", [])
	var drags := []
	for d: Dictionary in zone.get("drags", []):
		for i in range(1, d.along.size()):
			drags.append([d.along[i - 1] + d.along[i], [d.grain[i - 1], d.grain[i]]])
	var paint := ShaderMaterial.new()
	paint.shader = Paint.file("res://scenes/scenery/ground.gdshader")
	var spots := func(list: Array) -> PackedVector2Array: return PackedVector2Array(list.map(func(o: Dictionary) -> Vector2: return Vector2(o.x, o.y)))
	var say := {
		whole = Vector2(m.w, m.h), grain = 1.0 if how.get("spare") else 0.0, outer = how.get("outer", 0.0), paving = how.get("paving", 1.0), slab = how.get("slab", 1.0), wide = how.wide, ragged = how.ragged, plaza = how.plaza,
		road = spots.call(ways[0].slice(0, 64)), roads = mini(ways[0].size(), 64),
		track = spots.call(ways[1].slice(0, 64)), tracks = mini(ways[1].size(), 64),
		path = spots.call(path.slice(0, 64)), paths = mini(path.size(), 64), path_wide = how.get("path", how.wide * 0.4),
		camps = spots.call(m.camps.slice(0, 16)), camp_count = mini(m.camps.size(), 16) if how.plaza else 0,
		houses = PackedVector4Array(shut.slice(0, 48).map(func(h: Dictionary) -> Vector4: return Vector4(h.x, h.y, h.w / 2, h.h / 2))),
		turned = PackedFloat32Array(shut.slice(0, 48).map(func(h: Dictionary) -> float: return h.get("rot", 0.0))), house_count = mini(shut.size(), 48),
		under = how.get("under", 0.0),
		thick = Scenery.meadow(m, zone), meadow = 1.0 if zone.has("meadow") else 0.0,
		plots = PackedVector4Array(plots.map(func(p: Dictionary) -> Vector4: return Vector4(p.at[0], p.at[1], p.at[2], p.at[3]))),
		rows = PackedVector4Array(plots.map(func(p: Dictionary) -> Vector4: return Vector4(p.lean, p.apart, float(p.straw), 0))), plot_count = plots.size(),
		pools = PackedVector4Array(pools), pool_count = pools.size(),
		drags = PackedVector4Array(drags.map(func(d: Array) -> Vector4: return Vector4(d[0][0], d[0][1], d[0][2], d[0][3]))),
		spilled = PackedVector2Array(drags.map(func(d: Array) -> Vector2: return Vector2(d[1][0], d[1][1]))), drag_count = drags.size(),
	}
	for hue: Array in [["earth", how.earth[0]], ["burnt", how.earth[1]], ["dusty", how.earth[2]], ["turf", how.turf], ["way", how.road], ["cobble", how.cobble], ["gap", how.gap], ["puddle", how.puddle], ["beyond", how.get("beyond", "#0d0908")], ["ploughed", how.get("ploughed", "#000000")], ["straw", how.get("straw", "#000000")], ["leaf", how.get("leaf", "#000000")], ["leaf_too", how.get("leaf_too", "#000000")]]:
		var c := Color(hue[1])
		say[hue[0]] = Vector3(c.r, c.g, c.b)
	for k: String in say:
		paint.set_shader_parameter(k, say[k])
	var out := ColorRect.new()
	out.size = size
	out.material = paint
	return out


# Where the second way of a place is wheel ruts (`ruts` in its ground), it is painted as the footpath is: both in one
# line, the footpath walked out and back from where it leaves the ruts.
static func _ruts(track: Array, spur: Array) -> Array:
	if spur.size() < 2:
		return track
	var from := 0
	for i in track.size():
		if Scenery._at(track[i]).distance_to(Scenery._at(spur[0])) < Scenery._at(track[from]).distance_to(Scenery._at(spur[0])):
			from = i
	var back := spur.slice(0, -1)
	back.reverse()
	return track.slice(0, from + 1) + spur.slice(1) + back + track.slice(from + 1)


# A way without corners: each is cut, and what is left of it cut once more.
static func _round(way: Array) -> Array:
	for go in 2:
		var out := way.slice(0, 1)
		for i in range(1, way.size()):
			var a := Vector2(way[i - 1].x, way[i - 1].y)
			var b := Vector2(way[i].x, way[i].y)
			for p: Vector2 in [a.lerp(b, 0.25), a.lerp(b, 0.75)]:
				out.append({x = p.x, y = p.y})
		out.append_array(way.slice(-1))
		way = out
	return way


static func ground(x: Pen, m: Dictionary) -> void:
	if not m.get("divide"):
		var mist: Variant = Fray.R.get("mist")
		_region(x, m, mist != null and mist.get("region") == "frost", m.road, 0, m.w)
		return
	# (The frozen half is painted over the woods' edge, so that neither runs into the other.)
	_region(x, m, false, m.road, 0, m.divide)
	_region(x, m, true, m.eastRoad, m.divide, m.w)
	x.soft = Pen.sloping(Vector2(m.divide - 95, 0), Vector2(m.divide + 95, 0), [[0.0, Pen.hue("#64797900")], [0.5, Pen.hue("#647979")], [1.0, Pen.hue("#64797900")]])
	x.fill_rect(m.divide - 95, 0, 95, m.h)
	x.fill_rect(m.divide, 0, 95, m.h)
	x.soft = {}
	x.round_ends = true
	x.begin()
	x.move(430, 1290)
	x.curl(710, 1220, 1000, 1360, 1260, 1290)
	for w: Array in [["#4a5046", 54], ["#928775", 43], ["#776d60", 26]]:
		x.line = Pen.hue(w[0])
		x.wide = w[1]
		x.stroke()


# An uneven round outline through the middles of its corners.
static func _blob(x: Pen, p: Dictionary, outline: PackedVector2Array, k: float) -> void:
	var n := outline.size()
	var mid := func(i: int) -> Vector2:
		return Vector2(p.x, p.y) + (outline[i % n] + outline[(i + 1) % n]) / 2 * k
	x.begin()
	var from: Vector2 = mid.call(0)
	x.move(from.x, from.y)
	for i in range(1, n + 1):
		var a := Vector2(p.x, p.y) + outline[i % n] * k
		var b: Vector2 = mid.call(i)
		x.bend(a.x, a.y, b.x, b.y)
	x.fill()


# The snow of the Frozen Reach: soft uneven drifts and blue hollows (then, over the road, flecks of every size).
static func _drifts(x: Pen, here: Array, rnd: Callable) -> void:
	for p: Dictionary in here:
		var turn: float = rnd.call() * 7
		var outline := PackedVector2Array()
		for i in 9:
			var a: float = turn + (i + rnd.call() * 0.6) / 9 * TAU
			var far: float = p.r * (0.7 + rnd.call() * 0.55)
			outline.append(Vector2(cos(a) * far, sin(a) * far * 0.6))
		x.ink = Pen.hue("#d8f4ff30" if p.d < 0.5 else "#41678c24")
		for k: float in [1.08, 0.72]:
			_blob(x, p, outline, k)


static func _flecks(x: Pen, m: Dictionary, here: Array, left: float, rnd: Callable) -> void:
	var banks := here.filter(func(p: Dictionary) -> bool: return p.d < 0.5)
	for i in 1800:
		var bank: Dictionary = banks[int(rnd.call() * banks.size())] if i % 5 < 2 and banks else {}
		var a: float = rnd.call() * 7
		var far: float = (rnd.call() + rnd.call()) * bank.r * 0.8 if bank else 0.0
		var px: float = bank.x + cos(a) * far if bank else left + rnd.call() * (m.w - left)
		var py: float = bank.y + sin(a) * far * 0.6 if bank else rnd.call() * m.h
		var size: float = 0.6 + pow(rnd.call(), 4) * 3.4
		x.ink = Pen.hue("#eefaff58" if rnd.call() < 0.6 else "#f6fcffa8")
		for j in 3 if size > 1.8 else 1:
			var cx: float = px + (rnd.call() - 0.5) * size * 1.6
			var cy: float = py + (rnd.call() - 0.5) * size
			var s: float = size * (0.6 + rnd.call() * 0.4)
			x.begin()
			x.oval(cx, cy, s, s * (0.55 + rnd.call() * 0.3))
			x.fill()


# The woods' leaf litter: green leaves and some tan ones round each patch.
static func _litter(x: Pen, m: Dictionary) -> void:
	var rnd := Fray.dice(6073)
	for p: Dictionary in m.patches:
		if m.get("divide") and p.x - p.r * 1.2 > m.divide:
			continue
		for kind: Array in [["#81935169", 10], ["#d4a65275", 5]]:
			x.ink = Pen.hue(kind[0])
			for i: int in kind[1]:
				var a: float = rnd.call() * 7
				var far: float = sqrt(rnd.call()) * p.r * 1.15
				var long: float = 2.2 + rnd.call() * 2.6
				var turn: float = rnd.call() * 7
				x.begin()
				x.oval(p.x + cos(a) * far, p.y + sin(a) * far, long, long * (0.3 + rnd.call() * 0.2), turn)
				x.fill()


static func _region(x: Pen, m: Dictionary, frost: bool, road: Array, left: float, right: float) -> void:
	var mist: bool = Fray.R.get("mist") != null
	var defense: bool = m.get("theme") == "defense"
	x.ink = under(frost, m)
	x.fill_rect(left, 0, right - left, m.h)
	var rnd := Fray.dice(4099)
	var here: Array = m.patches.filter(func(p: Dictionary) -> bool: return p.x + p.r * 1.4 > left)
	if frost:
		_drifts(x, here, rnd)
	else:
		for p: Dictionary in m.patches:
			x.ink = Pen.hue("rgba(30,24,20,.35)" if p.d < 0.5 else "rgba(110,96,70,.25)")
			x.begin()
			x.oval(p.x, p.y, p.r, p.r * 0.6)
			x.fill()
	# Cobbled road through the districts.
	x.round_ends = true
	x.round_joints = true
	x.begin()
	for p: Dictionary in road:
		x.to(p.x, p.y)
	var bands := [["#2f2720", 64], ["#7b6d5c", 54]]
	if frost:
		bands = [["#b4cad8", 95], ["#658097", 77], ["#52647a", 46]]
	elif mist:
		bands = [["#324638", 97], ["#53583d", 74], ["#736446", 49]]
	for b: Array in bands:
		x.line = Pen.hue(b[0])
		x.wide = b[1]
		x.stroke()
	if frost:
		return _flecks(x, m, here, left, rnd)
	if mist:
		return _litter(x, m)
	# (Round ends 40 wide on dashes 3 long: they run into one another, and only the road's rim is uneven.)
	x.line = Pen.hue("rgba(40,32,26,.5)")
	x.wide = 40
	x.stroke()
	if defense:
		return
	for k: Dictionary in m.camps:
		x.ink = Pen.hue("#6d604f")
		x.line = Pen.hue("rgba(30,24,20,.4)")
		x.wide = 3
		x.ring(k.x, k.y, 95)
		x.fill()
		x.stroke()
