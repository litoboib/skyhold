## Draws shapes as a page's canvas does (paths, strokes, dashes, soft colours), so that the marks of today's
## battles could be carried over line for line. Whatever is drawn piles up as triangles; on a CanvasItem's face
## (paint_on) also writing and pictures; or lying on the ground as one mesh (flat()).
class_name Pen

const GEM := "◆"  ## at the end of what is written: drawn, not written
const EDGE := 0.75  ## how wide the soft rim of every shape is

var ink := Color.WHITE  ## what fill() fills with
var line := Color.WHITE  ## and stroke() draws with
var soft: Dictionary = {}  ## instead of ink: colours that run into each other (sunny(), sloping())
var wide := 1.0
var alpha := 1.0
var dash := PackedFloat32Array()
var round_ends := false
var round_joints := false
var rim := EDGE
var at := Transform2D.IDENTITY
var canvas := RID()
## Two canvases for writing (the edges of letters, the letters), over all else that is drawn: every change between
## shapes and letters would be one more thing to draw. None: it lies between the shapes, in the order it came.
var writing: Array[RID] = []
var _spots := PackedVector2Array()
var _colors := PackedColorArray()
var _index := PackedInt32Array()
var _paths: Array[PackedVector2Array] = []
var _shut: Array[bool] = []
var _rounds := {}  # which of the paths are whole rounds: middle, how wide, how many corners, where it begins
var _kept: Array[Array] = []
var _scale := 1.0


# What is worked out once and then only laid down: rounds of so many corners, which corners make a side (by the
# kind of shape and the place its first corner has), and whole drawings (stamp()).
static var _units := {}
static var _sides := {}
static var _stamps := {}
enum {FAN, RIMMED, RINGS, LINE, LOOP, HOOP, STAMP}


static func _unit(n: int) -> PackedVector2Array:
	if not _units.has(n):
		var out := PackedVector2Array()
		for i in n:
			out.append(Vector2.from_angle(TAU * i / n))
		_units[n] = out
	return _units[n]


# Room for so many corners more: where they begin. Only at certain places, so that what _sided() keeps is met again.
func _room(corners: int) -> int:
	var step := 4 if corners <= 16 else (16 if corners <= 64 else 64)
	var from := _spots.size()
	if from % step:
		from += step - from % step
		_spots.resize(from)
		_colors.resize(from)
	return from


func _lay(spots: PackedVector2Array) -> void:
	_spots.append_array(at * spots)


func _tinge(n: int, c: Color) -> void:
	var some := PackedColorArray()
	some.resize(n)
	some.fill(c)
	_colors.append_array(some)


# The sides of a shape of n corners whose first is `from`.
func _sided(kind: int, n: int, from: int, more := 0) -> void:
	var key := Vector4i(kind, n, from, more)
	var out: Variant = _sides.get(key)
	if out == null:
		if _sides.size() > 8000:
			_sides.clear()
		out = _made(kind, n, from, more)
		_sides[key] = out
	_index.append_array(out)


static func _made(kind: int, n: int, from: int, more: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	match kind:
		FAN, RIMMED:
			for i in range(1, n - 1):
				out.append_array([from, from + i, from + i + 1])
			if kind == RIMMED:
				out.append_array(_band(from, from + n, n))
		RINGS:  # (a middle, and `more` rounds of n)
			for i in n:
				out.append_array([from, from + 1 + i, from + 1 + (i + 1) % n])
			for j in more - 1:
				out.append_array(_band(from + 1 + j * n, from + 1 + (j + 1) * n, n))
		HOOP:
			for j in 3:
				out.append_array(_band(from + j * n, from + (j + 1) * n, n))
		LINE, LOOP:
			for i in n if kind == LOOP else n - 1:
				var a := from + i * 4
				var b := from + ((i + 1) % n) * 4
				for k in 3:
					out.append_array([a + k, b + k, b + k + 1, a + k, b + k + 1, a + k + 1])
		STAMP:
			for i: int in _stamps.values()[more][2]:
				out.append(from + i)
	return out


# Between two rounds of n corners.
static func _band(a: int, b: int, n: int) -> PackedInt32Array:
	var out := PackedInt32Array()
	for i in n:
		var k := (i + 1) % n
		out.append_array([a + i, b + i, b + k, a + i, b + k, a + k])
	return out


## Lays down a whole drawing at `place`. The first time draw(pen) draws it, and then it is kept under this key.
func stamp(key: Variant, place: Transform2D, draw: Callable, measure := 1.0) -> void:
	var s: Variant = _stamps.get(key)
	if s == null:
		if _stamps.size() > 600:
			_stamps.clear()
			_sides.clear()
		var x := Pen.new()
		x.rim = rim
		x._scale = measure
		draw.call(x)
		s = [x._spots, x._colors, x._index, _stamps.size()]
		_stamps[key] = s
	var n: int = s[0].size()
	if not n:
		return
	var from := _room(n)
	_spots.append_array(at * place * (s[0] as PackedVector2Array))
	_colors.append_array(s[1])
	_sided(STAMP, n, from, s[3])


func clear() -> void:
	_spots.clear()
	_colors.clear()
	_index.clear()


func save() -> void:
	_kept.append([at, alpha, ink, line, wide, soft, round_ends, round_joints, dash])


func restore() -> void:
	var k: Array = _kept.pop_back()
	at = k[0]
	alpha = k[1]
	ink = k[2]
	line = k[3]
	wide = k[4]
	soft = k[5]
	round_ends = k[6]
	round_joints = k[7]
	dash = k[8]
	_scale = at.x.length()


func shift(x: float, y: float) -> void:
	at = at * Transform2D(0, Vector2(x, y))


func turn(a: float) -> void:
	at = at * Transform2D(a, Vector2.ZERO)


func stretch(x: float, y: float) -> void:
	at = at * Transform2D(Vector2(x, 0), Vector2(0, y), Vector2.ZERO)
	_scale = at.x.length()


# ---------- paths ----------
func begin() -> void:
	_paths.clear()
	_shut.clear()
	_rounds.clear()


func move(x: float, y: float) -> void:
	_paths.append(PackedVector2Array([Vector2(x, y)]))
	_shut.append(false)


func to(x: float, y: float) -> void:
	if _paths.is_empty():
		return move(x, y)
	_paths[-1].append(Vector2(x, y))
	_rounds.erase(_paths.size() - 1)


func shut() -> void:
	if _paths:
		_shut[-1] = true


func arc(x: float, y: float, r: float, from := 0.0, till := TAU, back := false) -> void:
	oval(x, y, r, r, 0, from, till, back)


func oval(x: float, y: float, rx: float, ry: float, lean := 0.0, from := 0.0, till := TAU, back := false) -> void:
	var sweep := till - from
	if back:
		sweep = -TAU if sweep <= -TAU else -fposmod(-sweep, TAU)
	else:
		sweep = TAU if sweep >= TAU else fposmod(sweep, TAU)
	if _paths.is_empty():
		_paths.append(PackedVector2Array())
		_shut.append(false)
	var n := clampi(ceili(absf(sweep) / TAU * (10 + 2.2 * sqrt(maxf(rx, ry) * _scale) * 2)), 2, 72)
	var path := _paths[-1]
	if path.is_empty() and rx == ry and sweep >= TAU:
		_paths[-1] = Transform2D(lean + from, Vector2(rx, rx), 0, Vector2(x, y)) * _unit(n)
		_shut[-1] = true
		_rounds[_paths.size() - 1] = [Vector2(x, y), rx, n, lean + from]
		return
	_rounds.erase(_paths.size() - 1)
	for i in n + 1:
		var a := from + sweep * i / n
		var p := Vector2(cos(a) * rx, sin(a) * ry)
		path.append(Vector2(x, y) + (p.rotated(lean) if lean else p))
	_paths[-1] = path
	# (a whole round joins up with itself)
	if absf(sweep) >= TAU and path.size() == n + 1:
		path.resize(n)
		_paths[-1] = path
		_shut[-1] = true


func bend(cx: float, cy: float, x: float, y: float) -> void:
	var from := _paths[-1][-1]
	_rounds.erase(_paths.size() - 1)
	for i in range(1, 9):
		var t := i / 8.0
		var p := from.lerp(Vector2(cx, cy), t).lerp(Vector2(cx, cy).lerp(Vector2(x, y), t), t)
		_paths[-1].append(p)


func curl(ax: float, ay: float, bx: float, by: float, x: float, y: float) -> void:
	var from := _paths[-1][-1]
	_rounds.erase(_paths.size() - 1)
	for i in range(1, 17):
		_paths[-1].append(from.bezier_interpolate(Vector2(ax, ay), Vector2(bx, by), Vector2(x, y), i / 16.0))


func ring(x: float, y: float, r: float, from := 0.0, till := TAU) -> void:
	begin()
	arc(x, y, maxf(1, r), from, till)


func lines(points: Array) -> void:
	begin()
	for p: Vector2 in points:
		to(p.x, p.y)
	stroke()


# ---------- colours ----------
## A colour as a page writes it: "#rrggbb", "#rgb", "#rrggbbaa" or "rgba(r,g,b,a)".
static var _known := {}


static func hue(s: String) -> Color:
	if _known.has(s):
		return _known[s]
	var c: Color
	if s.begins_with("rgb"):
		var p := s.substr(s.find("(") + 1).trim_suffix(")").split(",")
		c = Color(float(p[0]) / 255, float(p[1]) / 255, float(p[2]) / 255, float(p[3]) if p.size() > 3 else 1.0)
	else:
		c = Color(s)
	_known[s] = c
	return c


## Colours that change from the middle outward: at: [how far (0 to 1), colour] by turns.
static func sunny(x: float, y: float, r: float, stops: Array) -> Dictionary:
	return {mid = Vector2(x, y), r = r, stops = stops}


## Colours that change from one spot to another.
static func sloping(a: Vector2, b: Vector2, stops: Array) -> Dictionary:
	return {from = a, way = (b - a) / (b - a).length_squared(), stops = stops}


static func _stop(stops: Array, k: float) -> Color:
	if k <= stops[0][0]:
		return stops[0][1]
	for i in range(1, stops.size()):
		if k <= stops[i][0]:
			var a: Array = stops[i - 1]
			var f := inverse_lerp(a[0], stops[i][0], k)
			var p: Color = a[1]
			var q: Color = stops[i][1]
			# (a page mixes them with their strength already in them)
			var s := lerpf(p.a, q.a, f)
			if s <= 0.0001:
				return Color(p, 0)
			return Color(
				lerpf(p.r * p.a, q.r * q.a, f) / s, lerpf(p.g * p.a, q.g * q.a, f) / s, lerpf(p.b * p.a, q.b * q.a, f) / s, s
			)
	return stops[-1][1]


func _tone(p: Vector2) -> Color:
	var c := ink
	if soft:
		c = _stop(soft.stops, (p - soft.mid).length() / soft.r if soft.has("mid") else (p - soft.from).dot(soft.way))
	c.a *= alpha
	return c


# ---------- filling ----------
func _corner(p: Vector2, c: Color) -> void:
	_spots.append(at * p)
	_colors.append(c)


func fill() -> void:
	for i in _paths.size():
		if _rounds.has(i) and _fill_round(_paths[i], _rounds[i]):
			continue
		_fill_one(_paths[i])


# A whole round of one colour, or of colours round its own middle.
func _fill_round(path: PackedVector2Array, o: Array) -> bool:
	var mid: Vector2 = o[0]
	var r: float = o[1]
	var n: int = o[2]
	if r < 0.01:
		return true
	if soft:
		if not soft.has("mid") or absf(r - soft.r) > 0.01 or mid.distance_squared_to(soft.mid) > 0.0001:
			return false
		var rings := _steps(soft.stops)
		if rings.is_empty():
			rings.assign(SIX)
		var from := _room(1 + n * rings.size())
		_corner(mid, _tone(mid))
		for k in rings:
			_lay(Transform2D(0, Vector2(k, k), 0, mid * (1 - k)) * path)
			_tinge(n, _tone(mid + Vector2(r * k, 0)))
		_sided(RINGS, n, from, rings.size())
		return true
	var c := _tone(mid)
	# (With its rim a tiny shape is larger than it should be: as much fainter.)
	var dots := n * r * r * sin(TAU / n) / 2 * _scale * _scale
	if rim > 0 and dots < 30:
		c.a *= dots / (dots + 2 * n * r * sin(PI / n) * _scale * rim / 2)
	var from := _room(n * 2 if rim > 0 else n)
	_lay(path)
	_tinge(n, c)
	if rim > 0:
		var k := 1 + rim / _scale / cos(PI / n) / r
		_lay(Transform2D(0, Vector2(k, k), 0, mid * (1 - k)) * path)
		_tinge(n, Color(c, 0))
	_sided(RIMMED if rim > 0 else FAN, n, from)
	return true


func _fill_one(path: PackedVector2Array) -> void:
	var n := path.size()
	while n > 1 and path[n - 1].distance_squared_to(path[0]) < 0.0001:
		n -= 1
	if n < 3:
		return
	path = path.slice(0, n)
	if soft.has("mid"):
		_fill_soft(path, n)
		return
	var bent := false
	var side := 0.0
	var area := 0.0
	for i in n:
		var a := path[i]
		var b := path[(i + 1) % n]
		var c := path[(i + 2) % n]
		var s := (b - a).cross(c - b)
		area += a.cross(b)
		if absf(s) > 0.0001:
			if side * s < 0:
				bent = true
			side = s
	# (With its rim a tiny shape is larger than it should be: as much fainter.)
	var small := 1.0
	var dots := absf(area) / 2 * _scale * _scale
	if rim > 0 and dots < 30:
		var round_it := 0.0
		for i in n:
			round_it += path[i].distance_to(path[(i + 1) % n]) * _scale
		small = dots / (dots + round_it * rim / 2)
	var from := _room(n * 2 if rim > 0 else n)
	if soft:
		for p in path:
			var c := _tone(p)
			c.a *= small
			_colors.append(c)
	else:
		var c := _tone(path[0])
		c.a *= small
		_tinge(n, c)
	_lay(path)
	var inside := PackedInt32Array()
	if bent:
		inside = Geometry2D.triangulate_polygon(path)
	if inside:
		for i in inside:
			_index.append(from + i)
	else:
		_sided(FAN if rim <= 0 else RIMMED, n, from)
	if rim <= 0:
		return
	# The soft rim.
	var out := (rim if area > 0 else -rim) / _scale
	var edge := PackedVector2Array()
	edge.resize(n)
	var b := path[0]
	var u := (b - path[n - 1]).normalized().orthogonal()
	for i in n:
		var c := path[(i + 1) % n]
		var v := (c - b).normalized().orthogonal()
		var m := u + v
		var l := m.length_squared()
		m = m * (2 / l) if l > 0.6 else u
		edge[i] = b + m * out
		b = c
		u = v
	_lay(edge)
	if soft:
		for i in n:
			_colors.append(Color(_colors[from + i], 0))
	else:
		_tinge(n, Color(_colors[from], 0))
	if inside:
		_index.append_array(_band(from, from + n, n))


const SIX: Array[float] = [1 / 6.0, 2 / 6.0, 3 / 6.0, 4 / 6.0, 5 / 6.0, 1.0]


# How far out the colours of a round change: at each stop, if only their strength changes (between two of them the
# screen mixes it as it should); else none.
static func _steps(stops: Array) -> Array[float]:
	var out: Array[float] = []
	for s: Array in stops:
		var c: Color = s[1]
		if s[0] > 0:
			out.append(s[0])
		if not is_equal_approx(c.r, stops[0][1].r) or not is_equal_approx(c.g, stops[0][1].g) or not is_equal_approx(c.b, stops[0][1].b):
			out.clear()
			break
	return out


# From the middle outward in rings, so that the colours come out.
func _fill_soft(path: PackedVector2Array, n: int) -> void:
	var from := _room(1 + n * 6)
	var mid: Vector2 = soft.mid
	_corner(mid, _tone(mid))
	for k in SIX:
		var here := Transform2D(0, Vector2(k, k), 0, mid * (1 - k)) * path
		here.resize(n)
		_lay(here)
		for q in here:
			_colors.append(_tone(q))
	_sided(RINGS, n, from, 6)


func fill_rect(x: float, y: float, w: float, h: float) -> void:
	if soft.has("mid"):
		# (every one of them ends in nothing, inside the box)
		var kept := _paths
		var were := _shut
		var rounds := _rounds
		_paths = []
		_shut = []
		_rounds = {}
		arc(soft.mid.x, soft.mid.y, soft.r)
		fill()
		_paths = kept
		_shut = were
		_rounds = rounds
		return
	var from := _spots.size()
	for p: Vector2 in [Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h)]:
		_corner(p, _tone(p))
	_index.append_array([from, from + 1, from + 2, from, from + 2, from + 3])


func stroke_rect(x: float, y: float, w: float, h: float) -> void:
	begin()
	for p: Vector2 in [Vector2(x, y), Vector2(x + w, y), Vector2(x + w, y + h), Vector2(x, y + h)]:
		to(p.x, p.y)
	shut()
	stroke()


# ---------- lines ----------
func stroke() -> void:
	for i in _paths.size():
		var whole: Variant = _rounds.get(i)
		if whole and dash:
			# (the same round again and again, turned: only its first time is worked out)
			var c := Color(line, line.a * alpha)
			var key := [whole[1], whole[2], wide, dash, round_ends, c, _scale]
			stamp(key, Transform2D(whole[3], whole[0]), func(x: Pen) -> void:
				x.line = c
				x.wide = wide
				x.dash = dash
				x.round_ends = round_ends
				x._dashed(Transform2D(0, Vector2(whole[1], whole[1]), 0, Vector2.ZERO) * _unit(whole[2]), true), _scale)
		elif whole and whole[1] > 0.5 and not (round_joints and wide > 4):
			_hoop(_paths[i], whole)
		elif dash:
			_dashed(_paths[i], _shut[i])
		else:
			_line(_paths[i], _shut[i])


# A line all round: four rounds, one in another.
func _hoop(path: PackedVector2Array, o: Array) -> void:
	var n: int = o[2]
	var half := wide / 2
	var r := minf(rim / _scale / 2, half)
	var c := Color(line, line.a * alpha)
	var from := _room(n * 4)
	var grow := 1 / cos(PI / n) / float(o[1])
	for by: float in [half + r, half - r, r - half, -half - r]:
		var k := 1 + by * grow
		_lay(Transform2D(0, Vector2(k, k), 0, o[0] * (1 - k)) * path)
	_tinge(n, Color(c, 0))
	_tinge(n * 2, c)
	_tinge(n, Color(c, 0))
	_sided(HOOP, n, from)


func _dashed(path: PackedVector2Array, closed: bool) -> void:
	if closed:
		path = path.duplicate()
		path.append(path[0])
	var which := 0
	var left := dash[0]
	var piece := PackedVector2Array([path[0]])
	for i in range(1, path.size()):
		var a := path[i - 1]
		var long := a.distance_to(path[i])
		var gone := 0.0
		while long - gone > left:
			gone += left
			var p := a.lerp(path[i], gone / long)
			if which % 2 == 0:
				piece.append(p)
				_line(piece, false)
			piece = PackedVector2Array([p])
			which += 1
			left = dash[which % dash.size()]
		left -= long - gone
		if which % 2 == 0:
			piece.append(path[i])
	if which % 2 == 0:
		_line(piece, false)


func _line(path: PackedVector2Array, closed: bool) -> void:
	var clean := PackedVector2Array()
	for p in path:
		if clean.is_empty() or clean[-1].distance_squared_to(p) > 0.0001:
			clean.append(p)
	if closed and clean.size() > 2 and clean[0].distance_squared_to(clean[-1]) < 0.0001:
		clean.resize(clean.size() - 1)
	var n := clean.size()
	var c := line
	c.a *= alpha
	var half := wide / 2
	if round_joints and c.a > 0.99 and wide > 4 and n > 2:
		# Each stretch for itself, joined by rounds.
		for i in n if closed else n - 1:
			_line([clean[i], clean[(i + 1) % n]], false)
		for p in clean:
			_disc(p, half, c)
		return
	if n < 2:
		if n and round_ends:
			_disc(clean[0], half, c)
		return
	if n == 2:
		closed = false
	var none := Color(c, 0)
	var r := minf(rim / _scale / 2, half)
	var out := half + r
	var inside := half - r
	# (a line thinner than a dot is a fainter one)
	var from := _room(n * 4)
	var made := PackedVector2Array()
	made.resize(n * 4)
	_colors.resize(from + n * 4)
	var before := clean[n - 1]
	var p := clean[0]
	var u := (p - before).normalized().orthogonal() if closed else Vector2.ZERO
	for i in n:
		var v := Vector2.ZERO
		var after := p
		if i < n - 1 or closed:
			after = clean[(i + 1) % n]
			v = (after - p).normalized().orthogonal()
		var m := u + v
		if u and v:
			var l := m.length_squared()
			m = m * (2 / l) if l > 0.25 else u
		var k := i * 4
		made[k] = p + m * out
		made[k + 1] = p + m * inside
		made[k + 2] = p - m * inside
		made[k + 3] = p - m * out
		k += from
		_colors[k] = none
		_colors[k + 1] = c
		_colors[k + 2] = c
		_colors[k + 3] = none
		u = v
		p = after
	_spots.append_array(at * made)
	_sided(LOOP if closed else LINE, n, from)
	if round_ends and not closed:
		_cap(clean[0], clean[0] - clean[1], half, c)
		_cap(clean[n - 1], clean[n - 1] - clean[n - 2], half, c)


# Half a round at the end of a line.
func _cap(p: Vector2, way: Vector2, r: float, c: Color) -> void:
	var n := clampi(ceili(sqrt(r * _scale) * 3), 3, 16)
	var from := _room(n + 2)
	var half := PackedVector2Array([p])
	var a := way.angle() - PI / 2
	for i in n + 1:
		half.append(p + Vector2.from_angle(a + PI * i / n) * r)
	_lay(half)
	_tinge(n + 2, c)
	_sided(FAN, n + 2, from)


func _disc(p: Vector2, r: float, c: Color) -> void:
	var n := clampi(ceili(sqrt(r * _scale) * 5), 6, 40)
	var from := _room(n)
	_lay(Transform2D(0, Vector2(r, r), 0, p) * _unit(n))
	_tinge(n, c)
	_sided(FAN, n, from)


# ---------- on a face of the screen ----------
## From here on everything goes to this CanvasItem.
func paint_on(item: CanvasItem) -> void:
	canvas = item.get_canvas_item()
	clear()
	at = Transform2D.IDENTITY
	_scale = 1
	alpha = 1


## Hands over what has piled up. (Writing and pictures do so first, to come over it.)
func flush() -> void:
	if _index:
		RenderingServer.canvas_item_add_triangle_array(canvas, _index, _spots, _colors)
	clear()


# (letters between two dots of the screen come out grey and blurred)
static func _whole(t: Transform2D) -> Transform2D:
	t.origin = t.origin.round()
	return t


func words(s: String, x: float, y: float, font: Font, size: float, color: Color, edge := 0.0, edging := Color.BLACK) -> void:
	var under := canvas
	var upper := canvas
	if writing:
		under = writing[0]
		upper = writing[1]
	else:
		flush()
	# (letters are drawn at a whole size, and brought to the size asked for)
	var px := maxi(1, roundi(size))
	var k := size / px
	var gem := px * 0.68 if s.ends_with(GEM) else 0.0  # as wide as it is
	s = s.trim_suffix(GEM)
	var w := font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x + gem
	var foot := (font.get_ascent(px) - font.get_descent(px)) / 2
	var there := _whole(at * Transform2D(0, Vector2(k, k), 0, Vector2(x, y)))
	var from := Vector2(-w / 2, foot).round()
	if edge:
		RenderingServer.canvas_item_add_set_transform(under, there)
		font.draw_string_outline(under, from, s, HORIZONTAL_ALIGNMENT_LEFT, -1, px, roundi(edge / k), Color(edging, edging.a * alpha))
	if upper != under or not edge:
		RenderingServer.canvas_item_add_set_transform(upper, there)
	font.draw_string(upper, from, s, HORIZONTAL_ALIGNMENT_LEFT, -1, px, Color(color, color.a * alpha))
	if gem:
		_gem(upper, Vector2(w / 2 - gem / 2, 0), px * 0.34, Color(color, color.a * alpha))
	RenderingServer.canvas_item_add_set_transform(upper, Transform2D.IDENTITY)


# The sign for crystals, which the game's fonts do not have: r from its middle to a corner.
static func _gem(on: RID, m: Vector2, r: float, color: Color) -> void:
	var spots := PackedVector2Array([m + Vector2(0, -r), m + Vector2(r, 0), m + Vector2(0, r), m + Vector2(-r, 0)])
	RenderingServer.canvas_item_add_polygon(on, spots, PackedColorArray([color, color, color, color]))


func picture(tex: Texture2D, x: float, y: float, w: float, h: float) -> void:
	flush()
	RenderingServer.canvas_item_add_texture_rect(canvas, Rect2(at * Vector2(x, y), Vector2(w, h) * _scale), tex.get_rid(), false, Color(1, 1, 1, alpha))


# ---------- on the ground ----------
## Puts what has piled up into a mesh, as flat as it was drawn. True if there is any.
func flat(mesh: ArrayMesh) -> bool:
	mesh.clear_surfaces()
	if _index.is_empty():
		return false
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = _spots
	a[Mesh.ARRAY_COLOR] = _colors
	a[Mesh.ARRAY_INDEX] = _index
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], {}, Mesh.ARRAY_FLAG_USE_2D_VERTICES)
	clear()
	return true
