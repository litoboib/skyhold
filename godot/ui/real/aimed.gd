# What a held skill would strike, on the ground: a mark round everyone it takes, the way an arrow flies, the spot it
# lands on; grey where it would meet nobody (js/aimview.js). It lies over the battle's own marks. The rules say whom
# (ring.look, Aim.in_area).
extends FloorMarks

const F := preload("res://rules/battle/fight.gd")
const Aim := preload("res://rules/battle/aim.gd")
const ClassPick := preload("res://rules/battle/classpick.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidMove := preload("res://rules/battle/raidmove.gd")
const Tables := preload("res://rules/core/tables.gd")
const DARK := Color(0.08, 0.04, 0.016, 0.7)
const GOOD := Color("#ffe08a")
const GOOD_IN := Color(1, 0.84, 0.47, 0.3)
const NONE := Color("#a9a9b4")
const NONE_IN := Color(0.59, 0.59, 0.63, 0.22)

var pv := {}  ## what is being aimed (fights.gd): { u, ring, off, out }


func _init(of: BattleView) -> void:
	super(of)
	material_override.render_priority = 4


## Where the thumb points; null: nowhere yet, or called off.
static func spot(by: Dictionary) -> Variant:
	if by.get("off") == null:
		return null
	var far: float = by.ring.r if by.ring.get("r") else Tables.RAID.shootRange
	return Aim.aim_spot(by.u, {x = by.off.x * far, y = by.off.y * far}, far)


func _draw_all(x: Pen) -> void:
	if not pv or pv.u.dead or pv.ring.get("arc"):
		return
	var u: F.Body = pv.u
	var ring: Dictionary = pv.ring
	var look: Variant = ring.get("look")
	var at: Variant = spot(pv)
	if at == null:
		if pv.get("out"):
			return
		if look:
			_taken_by(x, u, ring, look.call(null))
		elif ring.get("area") and ring.get("r"):
			var g := RaidMove.raid_nearest_gob(u, RaidFight.raid_aggro(), ring.r)
			if g:
				var c := Color(str(ring.col))
				x.dash = PackedFloat32Array([5, 4])
				_round(x, g.x, g.y, ring.area, Color(c, 0.18), Color(c, 0.9))
				x.dash = PackedFloat32Array()
				if ring.get("spot"):
					_taken(x, Aim.in_area(g, ring.area))
	elif look and ring.get("spot") != "ground":
		var on: Variant = look.call(at)
		_taken_by(x, u, ring, on)
		if ring.get("spot") == "one" and not on:
			_round(x, at.x, at.y, ClassPick.SNAP, NONE_IN, NONE)
	elif ring.get("area"):
		var hit := Aim.in_area(at, ring.area)
		var good: bool = hit.size() > 0 or ring.get("spot") == "ground"
		_round(x, at.x, at.y, ring.area, GOOD_IN if good else NONE_IN, DARK, 6)
		_round(x, at.x, at.y, ring.area, Color.TRANSPARENT, GOOD if good else NONE)
		_round(x, at.x, at.y, 3, Color.TRANSPARENT, GOOD if good else NONE)
		_taken(x, hit)


static func _round(x: Pen, px: float, py: float, r: float, inner: Color, edge: Color, wide := 2.5) -> void:
	x.ink = inner
	x.line = edge
	x.wide = wide
	x.begin()
	x.arc(px, py, r)
	if inner.a > 0:
		x.fill()
	x.stroke()


# Everyone the skill takes: bright and edged dark, so that it shows on any ground.
static func _taken(x: Pen, hit: Array) -> void:
	for g: F.Body in hit:
		var r := 14.0 + RaidFight.wider(g)
		_round(x, g.x, g.y, r, Color.TRANSPARENT, DARK, 6)
		_round(x, g.x, g.y, r, Color.TRANSPARENT, Color("#fff3c8"), 3)


# What a class's own skill takes: those round one monster, the way an arrow flies, or the spot the champion jumps to.
static func _taken_by(x: Pen, u: F.Body, ring: Dictionary, p: Variant) -> void:
	if not p:
		return
	var none: bool = (ring.get("wide") or ring.get("area")) and p.hit.is_empty()  # (one that would meet nobody: grey)
	var inner := NONE_IN if none else GOOD_IN
	var edge := NONE if none else GOOD
	x.ink = inner
	x.line = edge
	x.wide = 2.5
	if ring.get("wide"):
		var side: Vector2 = Vector2(-sin(p.a), cos(p.a)) * ring.wide
		var a := Vector2(u.x, u.y)
		var b := Vector2(p.at.x, p.at.y)
		x.begin()
		x.move(a.x + side.x, a.y + side.y)
		x.to(b.x + side.x, b.y + side.y)
		x.to(b.x - side.x, b.y - side.y)
		x.to(a.x - side.x, a.y - side.y)
		x.shut()
		x.fill()
		x.stroke()
	elif ring.get("across"):
		# (A strip across the way it is cast.)
		var way: Vector2 = Vector2(cos(p.a), sin(p.a)) * ring.across
		var side: Vector2 = Vector2(-sin(p.a), cos(p.a)) * ring.area
		var o := Vector2(p.at.x, p.at.y)
		x.begin()
		x.move(o.x - way.x - side.x, o.y - way.y - side.y)
		x.to(o.x + way.x - side.x, o.y + way.y - side.y)
		x.to(o.x + way.x + side.x, o.y + way.y + side.y)
		x.to(o.x - way.x + side.x, o.y - way.y + side.y)
		x.shut()
		x.fill()
		x.stroke()
	elif ring.get("area"):
		x.dash = PackedFloat32Array([5, 4])
		_round(x, p.at.x, p.at.y, ring.area, inner, edge)
	elif not is_same(p.at, u) and ring.get("r", 0.0) > Tables.RAID.hand:
		x.dash = PackedFloat32Array([6, 5])
		x.begin()
		x.move(u.x, u.y)
		x.to(p.at.x, p.at.y)
		x.stroke()
		x.dash = PackedFloat32Array()
		if not p.get("g"):
			_round(x, p.at.x, p.at.y, 14, inner, edge)
	x.dash = PackedFloat32Array()
	_taken(x, p.hit)
