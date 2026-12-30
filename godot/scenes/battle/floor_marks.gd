## What is drawn on the floor of a battle: rings, orders, warnings and what blows leave (d3Decal in
## js/delve3doverlay.js, js/raidunitmarks.js, raidDrawRings in js/raidcontrol.js). One flat mesh.
class_name FloorMarks
extends MeshInstance3D

var off := false  ## the trial's speed test leaves them out
var _battle: BattleView
var _pen := Pen.new()


func _init(of: BattleView) -> void:
	_battle = of
	mesh = ArrayMesh.new()
	# (drawn in the rules' measure, x and y: laid down here, just over the ground)
	transform = Transform3D(Vector3(Fray.S, 0, 0), Vector3(0, 0, Fray.S), Vector3(0, 1, 0), Vector3(0, 0.02, 0))
	layers = Paint.MAIN
	var m := ShaderMaterial.new()
	m.shader = Paint.file("res://scenes/battle/marks.gdshader")
	m.render_priority = 3
	material_override = m


func step() -> void:
	if off:
		visible = false
		return
	_draw_all(_pen)
	visible = _pen.flat(mesh)


func _draw_all(x: Pen) -> void:
	var R := Fray.R
	if R.map.get("theme") == "road":
		RoadMarks.draw(x, R.map, _battle.time)
	# First what is the party's own, then over it whatever can hurt them.
	for f: Dictionary in R.fx:
		if ClassMarks.underfoot(f) and not f.get("own"):
			ClassMarks.draw(x, f)
	if Fray.yes(R.get("gathered")) and R.get("lead") and not R.lead.dead:
		_gather(x, R.lead)
	SupportMarks.laid(x)
	TrickMarks.floor(x)
	for g in Fray.up:
		TrickMarks.fuse_ring(x, g)
		if g.get("windup"):
			GroundMarks.danger(x, g.windup)
	GroundMarks.slams(x, _battle.fx)
	var aim: Variant = R.get("pv")
	var heals: bool = aim != null and aim.get("ring") != null and Fray.yes(aim.ring.get("heal"))
	if aim and aim.get("ring"):
		_aim(x, aim)
	elif R.get("reach") and R.get("sel") and not R.sel.dead:
		_reach(x, R.sel, R.reach)
	for u: Dictionary in R.units:
		if not u.dead:
			_unit(x, u, heals and Fray.apart(u, aim.u) < aim.ring.r)
	for f: Dictionary in R.fx:
		if f.get("own"):  # (a skill with an effect of its own: scenes/effects/)
			continue
		if f.k == "sweep":
			_sweep(x, f)
		elif f.k == "ring" and not ClassMarks.underfoot(f):
			GroundMarks.ring(x, f)


# The circle everyone keeps to while they stay close to the leader (js/gatherview.js). Whether they do, the rules
# say: R.gathered.
static func _gather(x: Pen, lead: Dictionary) -> void:
	x.line = Pen.hue("rgba(255,224,138,.55)")
	x.wide = 2.5
	x.dash = [9.0, 7.0]
	x.ring(lead.x, lead.y, 44)
	x.stroke()
	x.dash = []


# How far the selected champion reaches with a bow or a prayer, faintly. The rules say: R.reach (r, col); none for
# those who fight hand to hand.
static func _reach(x: Pen, u: Dictionary, g: Dictionary) -> void:
	var c := Pen.hue(g.col)
	x.ink = Color(c, 0.05)
	x.line = Color(c, 0.35)
	x.wide = 1.5
	x.dash = [8.0, 6.0]
	x.ring(u.x, u.y, g.r)
	x.fill()
	x.stroke()
	x.dash = []


# How far what the player is aiming reaches. (What it would strike is for the rules to say: R.pv.)
static func _aim(x: Pen, aim: Dictionary) -> void:
	var u: Dictionary = aim.u
	var g: Dictionary = aim.ring
	if not g.get("r"):
		return
	var c := Pen.hue(g.col)
	x.ink = Color(c, 0.28 if aim.get("arc") else 0.12)
	x.line = Color(c, 0.9)
	x.wide = 2.5
	x.begin()
	if aim.get("arc"):
		var a: float = aim.dir if aim.get("dir") != null else 0.0
		x.move(u.x, u.y)
		x.arc(u.x, u.y, g.r, a - aim.arc / 2, a + aim.arc / 2)
		x.shut()
	else:
		var at: Dictionary = g.at if g.get("at") else u
		x.arc(at.x, at.y, g.r)
	x.fill()
	x.stroke()


# Round a champion: retreating, selected, their order, a shield, and whether a heal being aimed reaches them.
static func _unit(x: Pen, u: Dictionary, reached: bool) -> void:
	var R := Fray.R
	if u.get("cast"):
		HealMarks.cast_ring(x, u)
	if R.get("sel") and is_same(R.sel, u):
		x.line = Pen.hue("#ffd34d")
		x.wide = 2.5
		x.dash = [5.0, 4.0]
		x.ring(u.x, u.y, 20, R.t * 2, R.t * 2 + 7)
		x.stroke()
		x.dash = []
	var order: Variant = u.get("order")
	# Before a town's defense starts: where they will go. (In the fight that is not marked.)
	if R.get("brief") and order and order.k == "move":
		x.line = Pen.hue("#ffd34d")
		x.wide = 2
		x.dash = [5.0, 4.0]
		x.lines([Vector2(u.x, u.y), Vector2(order.x, order.y)])
		x.ring(order.x, order.y, 12)
		x.stroke()
		x.dash = []
	if order and order.k == "attack":
		x.line = Pen.hue("rgba(255,110,90,.7)")
		x.wide = 1.5
		x.dash = [4.0, 5.0]
		x.lines([Vector2(u.x, u.y), Vector2(order.g.x, order.g.y)])
		x.dash = []
	# A Shield Bubble: a faint blue one round them while it lasts (flickering out at the end).
	var bubble := Fray.num(u, "bubT")
	if bubble > 0 and not Effects.wears("bubT"):
		var a: float = 0.5 + 0.5 * sin(R.t * 20) if bubble < 1 else 1.0
		x.ink = Color(Pen.hue("#8fd8ff"), 0.16 * a)
		x.line = Color(Pen.hue("#beebff"), 0.55 * a)
		x.wide = 1.5
		x.ring(u.x, u.y, 21)
		x.fill()
		x.stroke()
	for s: Array in [
		[u.get("state") == "retreat", "rgba(125,255,168,.6)", 2, 17],
		[Fray.num(u, "sh") > 0 and not Effects.wears("sh"), "rgba(159,196,255,.8)", 2, 16],
		[reached, "rgba(125,255,168,.95)", 3, 17],
	]:
		if s[0]:
			x.line = Pen.hue(s[1])
			x.wide = s[2]
			x.ring(u.x, u.y, s[3])
			x.stroke()


# The tank's Sweeping Slash as it swings: a bright blade edge across the half circle, leaving a fading glow.
static func _sweep(x: Pen, f: Dictionary) -> void:
	var q: float = 1 - f.t / 0.35
	var from: float = f.a - f.arc / 2
	var till: float = from + f.arc * minf(1, q * 1.6)
	x.alpha = maxf(0, f.t / 0.35)
	x.ink = Pen.hue("rgba(214,255,120,.28)")
	x.begin()
	x.move(f.x, f.y)
	x.arc(f.x, f.y, f.r, from, till)
	x.shut()
	x.fill()
	x.line = Pen.hue("#f4ff9a")
	x.wide = 5
	x.round_ends = true
	x.ring(f.x, f.y, f.r * 0.92, maxf(from, till - 0.9), till)
	x.stroke()
	x.round_ends = false
	x.alpha = 1
