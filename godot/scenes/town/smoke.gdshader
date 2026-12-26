// Puffs over a chimney: each climbs, grows, drifts south-east over the roofs (the camera is just above them, and
// smoke that rose would be out of the picture) and thins out between the camera and your champion.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never;
#include "res://scenes/paint/light.gdshaderinc"
uniform float time;
uniform vec3 tint;
varying float far;
varying flat float thick;

void vertex() {
	float own = INSTANCE_CUSTOM.x;
	float life = fract(time / 5.5 + INSTANCE_CUSTOM.y + own);
	float sway = sin(time * 0.7 + own * 40.0 + life * 3.0) * 0.22 * life;
	vec3 p = MODEL_MATRIX[3].xyz + vec3(life * 1.1 + sway, sqrt(life) * 1.5, life * 0.9 + sway);
	vec3 way = -INV_VIEW_MATRIX[2].xyz;
	vec3 off = p - CAMERA_POSITION_WORLD;
	float beside = length(off - way * max(dot(off, way), 0.0));
	thick = 0.55 * min(1.0, life * 7.0) * pow(1.0 - life, 1.2) * clamp((beside - 1.6) / 1.6, 0.0, 1.0);
	vec4 v = VIEW_MATRIX * vec4(p, 1.0) + vec4(VERTEX.xy * (0.22 + 0.62 * life), 0.0, 0.0);
	far = -v.z;
	POSITION = PROJECTION_MATRIX * v;
}

void fragment() {
	float r = length(UV - 0.5) * 2.0;
	ALBEDO = on_screen(finished(tint, far));
	ALPHA = thick * (r < 0.45 ? mix(1.0, 0.6, r / 0.45) : mix(0.6, 0.0, min(1.0, (r - 0.45) / 0.55)));
}
