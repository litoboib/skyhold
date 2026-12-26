# One drawn box of the menus' look: a plate of iron, a slab, a button. A shaded ground, the grain of
# the metal, an edge, thin lines within it, and gold corners for the large ones. Drawn by code, so its
# lines stay one pixel thin and its corners whole at every size.
extends StyleBox

const GRAIN := preload("res://ui/made/grain.png")
const TRIM := Color("d2a957")
const TRIM2 := Color("8a6a34")

var top := Color.TRANSPARENT  # the ground, shaded from the top...
var low := Color.TRANSPARENT  # ...to the bottom
var side := false  # shaded from left to right instead
var grain := false
var edge := Color.TRANSPARENT
var wide := 1.0
var lines: Array = []  # [how far in, how thick, colour], from the edge inwards
var lit := Color.TRANSPARENT  # the light along the upper edge
var under := Color.TRANSPARENT  # the gold line at the foot of what is chosen
var corners := false
var dashed := false
var glow := Color.TRANSPARENT  # a soft shade round it
var round := 2.0  # (cut corners, as forged)


func _draw(ci: RID, r: Rect2) -> void:
	var rs := RenderingServer
	if glow.a > 0:
		for i in 4:
			var c := glow
			c.a *= 0.28
			frame(ci, r.grow(1.0 + i * 2), 2, c)
	if top.a > 0 or low.a > 0:
		var pts := cut(r.grow(-0.5 * wide))
		var cols := PackedColorArray()
		for p in pts:
			var k := (p.x - r.position.x) / maxf(r.size.x, 1) if side else (p.y - r.position.y) / maxf(r.size.y, 1)
			cols.append(top.lerp(low, clampf(k, 0, 1)))
		rs.canvas_item_add_polygon(ci, pts, cols)
	if grain:
		rs.canvas_item_add_texture_rect(ci, r.grow(-1), GRAIN.get_rid(), true)
	for l: Array in lines:
		frame(ci, r.grow(-l[0]), l[1], l[2])
	if lit.a > 0:
		rs.canvas_item_add_rect(ci, Rect2(r.position + Vector2(1, 1), Vector2(r.size.x - 2, 1)), lit)
	if under.a > 0:
		rs.canvas_item_add_rect(ci, Rect2(r.position.x + 3, r.end.y - 6, r.size.x - 6, 3), under)
	if edge.a > 0:
		if dashed:
			dash(ci, r)
		else:
			frame(ci, r, wide, edge)
	if corners:
		for x in 2:
			for y in 2:
				corner(ci, Vector2(r.end.x if x else r.position.x, r.end.y if y else r.position.y), Vector2(-1 if x else 1, -1 if y else 1))


func cut(r: Rect2) -> PackedVector2Array:
	var c := minf(round, minf(r.size.x, r.size.y) / 2)
	if c < 0.6:
		return [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]
	var out := PackedVector2Array()
	var mids := [r.position + Vector2(c, c), Vector2(r.end.x - c, r.position.y + c), r.end - Vector2(c, c), Vector2(r.position.x + c, r.end.y - c)]
	var steps := 1 if c < 3 else (4 if c < 10 else 10)
	for q in 4:
		for i in steps + 1:
			var a := PI + q * PI / 2 + i * PI / 2 / steps
			out.append(mids[q] + Vector2(cos(a), sin(a)) * c)
	return out


func frame(ci: RID, r: Rect2, w: float, c: Color) -> void:
	if r.size.x <= 0 or r.size.y <= 0:
		return
	var pts := cut(r.grow(-w / 2))
	pts.append(pts[0])
	pts.append(pts[1])
	RenderingServer.canvas_item_add_polyline(ci, pts, PackedColorArray([c]), w, round >= 3)


func dash(ci: RID, r: Rect2) -> void:
	r = r.grow(-0.5)
	var ends := [r.position, Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y), r.position]
	for i in 4:
		var a: Vector2 = ends[i]
		var b: Vector2 = ends[i + 1]
		var n := maxi(1, int(a.distance_to(b) / 7))
		for k in n:
			RenderingServer.canvas_item_add_line(ci, a.lerp(b, (k + 0.2) / n), a.lerp(b, (k + 0.75) / n), edge, 1)


func corner(ci: RID, at: Vector2, to: Vector2) -> void:
	var rs := RenderingServer
	var on := func(list: Array) -> PackedVector2Array:
		var out := PackedVector2Array()
		for p: Vector2 in list:
			out.append(at + p * to)
		return out
	rs.canvas_item_add_polygon(ci, on.call([Vector2(1, 1), Vector2(6, 1), Vector2(1, 6)]), PackedColorArray([Color("08090b")]))
	rs.canvas_item_add_polyline(
		ci, on.call([Vector2(1, 22), Vector2(1, 6), Vector2(6, 1), Vector2(22, 1)]), PackedColorArray([TRIM]), 1.6, true
	)
	rs.canvas_item_add_polyline(
		ci, on.call([Vector2(5, 16), Vector2(5, 8.5), Vector2(8.5, 5), Vector2(16, 5)]), PackedColorArray([TRIM2]), 1, true
	)
	rs.canvas_item_add_polygon(
		ci, on.call([Vector2(8, 5.2), Vector2(10.8, 8), Vector2(8, 10.8), Vector2(5.2, 8)]), PackedColorArray([TRIM])
	)
