# The game's name in gilded letters over a thin gold rule.
extends Control

const Iron := preload("res://ui/look/iron.gd")
const GOLD := """shader_type canvas_item;
varying float at;
uniform float high = 60.0;
void vertex() { at = VERTEX.y / high; }
void fragment() {
	vec3 c = mix(vec3(1.0, 0.957, 0.812), vec3(0.933, 0.765, 0.416), smoothstep(0.12, 0.42, at));
	c = mix(c, vec3(0.647, 0.404, 0.165), smoothstep(0.42, 0.56, at));
	c = mix(c, vec3(0.953, 0.816, 0.541), smoothstep(0.56, 0.7, at));
	c = mix(c, vec3(0.541, 0.333, 0.125), smoothstep(0.7, 0.92, at));
	COLOR = vec4(c, COLOR.a);
}"""
var text := ""
var high := 60.0


func _init() -> void:
	mouse_filter = Control.MOUSE_FILTER_IGNORE


func _ready() -> void:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", Iron.HEAD)
	# (As wide as the room, whatever the text size: a name is no words to read.)
	l.add_theme_font_size_override("font_size", int(high))
	var room := Iron.HEAD.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, int(high)).x
	if room > size.x and size.x > 0:
		l.add_theme_font_size_override("font_size", int(high * size.x / room))
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.set_anchors_preset(Control.PRESET_FULL_RECT)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var under := l.duplicate()
	under.add_theme_color_override("font_color", Color("24120a"))
	under.add_theme_color_override("font_shadow_color", Color(0, 0, 0, 0.5))
	under.add_theme_constant_override("shadow_offset_y", 4)
	under.add_theme_constant_override("shadow_outline_size", 8)
	under.offset_top = 2
	under.offset_bottom = 2
	add_child(under)
	var mat := ShaderMaterial.new()
	mat.shader = Shader.new()
	mat.shader.code = GOLD
	mat.set_shader_parameter("high", high * 1.15)
	l.material = mat
	add_child(l)
	for c: Control in [under, l]:
		c.set_meta("double", true)


func _draw() -> void:
	var y := high * 1.16
	var a := Color("f0cd86", 0)
	var b := Color("f0cd86")
	draw_polygon(
		[Vector2(size.x * 0.08, y), Vector2(size.x * 0.5, y), Vector2(size.x * 0.92, y), Vector2(size.x * 0.92, y + 2), Vector2(size.x * 0.5, y + 2), Vector2(size.x * 0.08, y + 2)],
		[a, b, a, a, b, a]
	)
