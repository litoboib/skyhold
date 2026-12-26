// Rain and snow over the town (fall.gd). Each flake or drop is a small card toward the camera: where it starts
// (VERTEX, in the box), its corner (UV, -1 to 1), its size, speed and sway (CUSTOM0).
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, blend_mix, cull_disabled;
#include "res://scenes/paint/light.gdshaderinc"
const vec3 BOX = vec3(30.0, 11.0, 24.0);
uniform float t;
uniform vec3 look;
uniform vec3 run; // how far a second, along x, y and z
uniform float sway;
uniform float size;
uniform float wide; // how wide it is for its height
uniform vec4 tint;
uniform int many; // so many of them show
varying float show;

void vertex() {
	vec3 from = vec3(look.x - BOX.x * 0.5, look.y - 1.0, look.z - BOX.z * 0.6);
	vec3 p = VERTEX + t * vec3(run.x, run.y * CUSTOM0.y, run.z);
	p.x += sin(t * 0.8 + CUSTOM0.z) * sway;
	p = from + mod(p - from, BOX);
	show = smoothstep(0.0, 0.5, p.y - from.y) * (1.0 - smoothstep(BOX.y - 1.5, BOX.y, p.y - from.y));
	vec4 seen = VIEW_MATRIX * vec4(p, 1.0);
	seen.xy += UV * vec2(wide, 1.0) * 0.5 * size * CUSTOM0.x / abs(PROJECTION_MATRIX[1][1]);
	POSITION = VERTEX_ID / 4 < many ? PROJECTION_MATRIX * seen : vec4(0.0);
}

void fragment() {
	ALBEDO = on_screen(as_shown(film(tint.rgb)));
	ALPHA = tint.a * show * (1.0 - smoothstep(0.2, 0.5, length(UV) * 0.5));
}
