# One of the party in a battle (js/raidparty.js): large at the top left with their bars beside them, or
# small at the left edge with two thin ones under their face.
# u: { c: who they are (name, role, look...), hp, max, mp, mmax, dead, sel, lead, lv, cast (how far a
#   spell is, 0 to 1), fed (0 to 1, in the Mist), good: [ { pic } ], bad: [ { pic } ], ending, says }
extends Control

const Iron := preload("res://ui/look/iron.gd")
const Art := preload("res://ui/art.gd")
const K := preload("res://ui/kit.gd")
const Round := preload("res://ui/look/round.gd")
const Words := preload("res://ui/words.gd")

signal tapped
var u := {}
var main := false
var face: Control
var hp: Label
var mp: Label
var lost := 1.0  # the pale strip behind the health: what was just lost
var wait := 0.0
var frame := 80.0
var bar := 136.0
var badges := {}


func _init() -> void:
	mouse_filter = MOUSE_FILTER_IGNORE
	set_meta("tap", true)


## main: so wide a frame, and so long a health bar; small: the size of the whole, and of the face.
func build(to: Dictionary, large: bool, wide: float, long: float) -> void:
	main = large
	u = to
	lost = u.hp / maxf(u.max, 1)
	K.clear(self)
	badges.clear()
	if main:
		frame = wide
		bar = long
		size = Vector2(wide + long + 4, wide + 3 * Iron.ts)
	face = Round.make(u.c, wide if main else long, main)
	add_child(face)
	if not main:
		face.position = Vector2((size.x - long) / 2, 0)
		return
	var line := K.row([K.title(u.c.name, 14, {wrap = false, shade = true}), K.words(Words.t("map.lv", {lv = u.get("lv", 1)}), {size = 11, wrap = false, shade = true, col = Iron.INK})], 6)
	add_child(line)
	line.position = Vector2(wide + 6, -2)
	line.reset_size()
	hp = number(12)
	mp = number(11)
	hp.position = Vector2(wide + 2, name_high())
	hp.size = Vector2(long, case_hp())
	mp.position = Vector2(wide + 2, name_high() + case_hp())
	mp.size = Vector2(long - 50, case_mp())
	var stars := K.words("★".repeat(u.c.get("star", 1)), {size = 11, col = Iron.NUM, wrap = false, mid = true, shade = true})
	stars.set_meta("over", true)
	add_child(stars)
	stars.size = Vector2(wide, 13 * Iron.ts)
	stars.position = Vector2(0, wide - 13 * Iron.ts)


func number(high: float) -> Label:
	var l := K.bold("", {size = high, mid = true, wrap = false, shade = true, col = Color("fff4e2")})
	add_child(l)
	return l


func name_high() -> float:
	return 16 * Iron.ts


func case_hp() -> float:
	return 18 + 7 * Iron.ts


func case_mp() -> float:
	return 8 + 12 * Iron.ts


func put(to: Dictionary) -> void:
	if to.hp < u.hp:
		wait = 0.35
	u = to
	face.chosen = u.get("sel", false)
	face.lead = u.get("lead", false)
	modulate = Color(0.55, 0.55, 0.55, 0.6) if u.get("dead") else Color.WHITE
	tooltip_text = u.get("says", u.c.name)
	if main:
		hp.text = Words.t("raid.bar", {n = maxi(0, ceili(u.hp)), max = roundi(u.max)})
		mp.visible = u.has("mmax")  # (there is no mana in the game any more: shown only for a state that still has it)
		if mp.visible:
			mp.text = Words.t("raid.bar", {n = floori(u.mp), max = roundi(u.mmax)})
	badge("good", Color("0d2a17"), Color("c8ffd9"))
	badge("bad", Color("2a0d0d"), Color("ff8a8a"))
	queue_redraw()


# What helps them on the right of their face, what hurts them on the left; how many, when there are several.
func badge(kind: String, ground: Color, edge: Color) -> void:
	var list: Array = u.get(kind, [])
	if u.get("dead"):
		list = []
	var b: Panel = badges.get(kind)
	if list.is_empty():
		if b:
			b.visible = false
		return
	if not b:
		b = Panel.new()
		b.mouse_filter = MOUSE_FILTER_IGNORE
		b.add_theme_stylebox_override("panel", Iron.box({top = ground, low = ground, edge = edge, round = 11.0}))
		b.size = Vector2(22, 22)
		var pic := K.pic("", 18)
		pic.name = "Pic"
		b.add_child(pic)
		pic.position = Vector2(2, 2)
		var n := K.bold("", {size = 11, wrap = false, shade = true})
		n.name = "N"
		n.set_meta("over", true)
		b.add_child(n)
		n.position = Vector2(15, 9)
		add_child(b)
		badges[kind] = b
		if main:
			b.position = Vector2(frame + 2 + bar - (24 if kind == "good" else 49), name_high() + case_hp())
		else:
			b.position = Vector2(size.x - 22 if kind == "good" else 0.0, -2)
	b.visible = true
	b.get_node("Pic").texture = Art.get_pic(list[0].pic, 18)
	b.get_node("N").text = str(list.size()) if list.size() > 1 else ""
	b.modulate.a = 1.0


func touches(at: Vector2) -> bool:
	return get_global_rect().has_point(at) and not u.get("dead", false)


func finger_down(_id: int, _at: Vector2) -> void:
	pass


func finger_up(_id: int, at: Vector2, _time: float) -> void:
	if touches(at):
		tapped.emit()


func _process(by: float) -> void:
	var now: float = u.hp / maxf(u.max, 1) if u else 1.0
	if lost > now:
		wait -= by
		if wait <= 0:
			lost = maxf(now, lost - by * 1.6)
			queue_redraw()
	elif lost < now:
		lost = now
	if u.get("ending"):
		for b: Panel in badges.values():
			b.modulate.a = 1.0 if Time.get_ticks_msec() % 350 < 175 else 0.2


func _draw() -> void:
	if u.is_empty():
		return
	var health: float = clampf(u.hp / maxf(u.max, 1), 0, 1)
	var has: bool = u.has("mmax")
	var mana: float = clampf(u.mp / maxf(u.mmax, 1), 0, 1) if has else 0.0
	if main:
		var x := frame + 2
		cased(Rect2(x, name_high(), bar, case_hp()), "hud:fill-health", health, lost)
		if has:
			cased(Rect2(x, name_high() + case_hp(), bar - 50, case_mp()), "hud:fill-mana", mana, 0)
		var y := name_high() + case_hp() + (case_mp() if has else 0.0) + 2
		if u.get("cast", 0):
			thin(Rect2(x + 6, y, bar - 62, 4), Color("e8c05a"), u.cast)
			y += 6
		if u.has("fed"):
			thin(Rect2(x + 6, y, bar - 62, 4), Color("c08c48"), u.fed)
		return
	var y := face.size.y + 1.5
	thin(Rect2(2, y, size.x - 4, 5), Color("c9281c"), health, lost)
	if has:
		thin(Rect2(2, y + 6.5, size.x - 4, 4), Color("3f7ae0"), mana)
	var under := y + (11.5 if has else 6.5)  # (right under the health bar, where no mana bar lies between)
	if u.get("cast", 0):
		thin(Rect2(2, under, size.x - 4, 3), Color("e8c05a"), u.cast)
	elif u.has("fed"):
		thin(Rect2(2, under, size.x - 4, 3), Color("c08c48"), u.fed)


func thin(r: Rect2, col: Color, share: float, was := 0.0) -> void:
	draw_rect(r.grow(1), Color("050302"))
	draw_rect(r, Color("160d0a"))
	if was > share:
		draw_rect(Rect2(r.position, Vector2(r.size.x * was, r.size.y)), Color("f3cfa6"))
	draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(share, 0, 1), r.size.y)), col)
	draw_rect(Rect2(r.position, Vector2(r.size.x * clampf(share, 0, 1), 1)), col.lightened(0.35))


# The casing is one picture cut in three: its ends keep their shape and only the middle stretches.
func cased(r: Rect2, filling: String, share: float, was: float) -> void:
	var h := r.size.y
	var well := Rect2(r.position.x + h / 3, r.position.y + h / 6, r.size.x - h * 2 / 3, h * 2 / 3)
	draw_rect(well, Color("160d0a"))
	if was > share:
		draw_rect(Rect2(well.position, Vector2(well.size.x * was, well.size.y)), Color("f3cfa6"))
	if share > 0:
		# (The filling slides out to the left as it empties: its bright end is always at its end.)
		var t := Art.get_pic(filling, well.size.y)
		var ts := t.get_size()
		draw_texture_rect_region(t, Rect2(well.position, Vector2(well.size.x * share, well.size.y)), Rect2(ts.x * (1 - share), 0, ts.x * share, ts.y))
	var c := Art.get_pic("hud:bar-casing", h)
	var cs := c.get_size()
	var end := cs.y * 2 / 3
	var e := h * 2 / 3
	draw_texture_rect_region(c, Rect2(r.position, Vector2(e, h)), Rect2(0, 0, end, cs.y))
	draw_texture_rect_region(c, Rect2(r.position + Vector2(e, 0), Vector2(r.size.x - 2 * e, h)), Rect2(end, 0, cs.x - 2 * end, cs.y))
	draw_texture_rect_region(c, Rect2(r.end.x - e, r.position.y, e, h), Rect2(cs.x - end, 0, end, cs.y))
