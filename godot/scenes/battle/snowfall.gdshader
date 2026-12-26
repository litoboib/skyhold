// Falling snow (snowfall.gd): each flake has its size, speed and sway in CUSTOM0.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, blend_mix;
#include "res://scenes/paint/light.gdshaderinc"
uniform float t;
uniform vec3 look;
uniform float left; // where the snow starts
const vec3 BOX = vec3(24.0, 5.0, 17.0);
varying float show;

void vertex() {
	vec3 from = vec3(look.x - BOX.x * 0.5, 0.0, look.z - BOX.z * 0.6);
	vec3 p = VERTEX + t * vec3(0.18, -CUSTOM0.y, 0.05);
	p.x += sin(t * 0.8 + CUSTOM0.z) * 0.25;
	p = from + mod(p - from, BOX);
	show = smoothstep(left, left + 2.0, p.x) * smoothstep(0.0, 0.4, p.y) * (1.0 - smoothstep(BOX.y - 0.8, BOX.y, p.y));
	VERTEX = p;
	float far = -(MODELVIEW_MATRIX * vec4(p, 1.0)).z;
	POINT_SIZE = 0.15 * CUSTOM0.x * 0.5 * VIEWPORT_SIZE.y / far;
}

void fragment() {
	ALBEDO = on_screen(as_shown(film(as_light(vec3(0.957, 0.984, 1.0)))));
	ALPHA = 0.75 * show * (1.0 - smoothstep(0.2, 0.5, length(POINT_COORD - 0.5)));
}
