# A champion's face in a round frame, with their role's sign at its foot.
extends Control

const Iron := preload("res://ui/look/iron.gd")
const Art := preload("res://ui/art.gd")
const Face := preload("res://ui/face.gd")
const K := preload("res://ui/kit.gd")
const SIGNS := {tank = "🛡️", healer = "💚", damage = "⚔️", enhancer = "✨", sabotager = "☠️"}

var who := {}
var frame := false  # the large one's forged frame, instead of a thin ring
var chosen := false:
	set(to):
		chosen = to
		queue_redraw()
var lead := false:  # they lead the party: footprints
	set(to):
		lead = to
		if steps:
			steps.visible = to
var steps: Label
var sign: Label
var foot := Rect2()  # where the role's sign stands


static func make(c: Dictionary, wide: float, forged := false) -> Control:
	var r: Control = load("res://ui/look/round.gd").new()
	r.who = c
	r.frame = forged
	r.custom_minimum_size = Vector2(wide, wide)
	r.size = r.custom_minimum_size
	r.mouse_filter = MOUSE_FILTER_IGNORE
	var b := 21.0 if forged else 15.0
	r.sign = K.words(SIGNS.get(c.role, ""), {size = (11.0 if forged else 8.5) / Iron.ts, mid = true, wrap = false})
	r.sign.set_meta("small", true)
	r.sign.set_meta("over", true)
	r.add_child(r.sign)
	r.foot = Rect2(wide - b + (2 if forged else 5), wide - b + (4 if forged else 1), b, b)
	r.steps = K.words("👣", {size = (13.0 if forged else 11.0) / Iron.ts, wrap = false})
	r.steps.set_meta("over", true)
	r.add_child(r.steps)
	r.steps.position = Vector2(-6 if not forged else -4, wide - 15)
	r.steps.visible = false
	return r


# (A label is as high as its lettering, which it knows only here: it is laid over the middle of its place.)
func _ready() -> void:
	set_sign.call_deferred()
	sign.minimum_size_changed.connect(set_sign)


func set_sign() -> void:
	sign.size = Vector2.ZERO
	sign.position = foot.get_center() - sign.size / 2


func _draw() -> void:
	var mid := size / 2
	var r := size.x / 2
	var col: Color = Iron.ROLE.get(who.role, Iron.TRIM)
	var inner := r * 0.77 if frame else r - 1.5
	if chosen:
		for i in 4:
			draw_circle(mid, r * (1.0 + (0.05 if frame else 0.03) * i) + (0 if frame else 1), Color(1, 0.72, 0.28, 0.16 if frame else 0.35), true, -1, true)
	var face := Face.close(who, inner * 2)
	var pts := PackedVector2Array()
	var uvs := PackedVector2Array()
	for i in 48:
		var d := Vector2.from_angle(TAU * i / 48)
		pts.append(mid + d * inner)
		uvs.append(Vector2(0.5, 0.5) + d * 0.5)
	draw_polygon(pts, PackedColorArray([Color.WHITE]), uvs, face)
	if frame:
		draw_texture_rect(Art.get_pic("hud:portrait-frame", size.x), Rect2(Vector2.ZERO, size), false)
	else:
		draw_arc(mid, r - 1, 0, TAU, 48, Iron.RING if chosen else col, 2, true)
	var b := foot
	draw_circle(b.get_center(), b.size.x / 2, Iron.TRIM, true, -1, true)
	draw_circle(b.get_center(), b.size.x / 2 - 1, col, true, -1, true)
