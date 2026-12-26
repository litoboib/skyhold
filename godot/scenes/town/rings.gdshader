// Rings that widen and fade where the fountain's streams land (VERTEX.y: which of the eight).
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never;
#include "res://scenes/paint/light.gdshaderinc"
uniform float time;
uniform vec3 tint;
varying float far;
varying flat float left;

void vertex() {
	float i = VERTEX.y;
	float f = fract(time * 1.5 + i * 0.36);
	float a = i * TAU / 8.0;
	VERTEX = vec3(2.38 * cos(a) + VERTEX.x * (0.08 + f * 0.45), 2.19, 2.38 * sin(a) + VERTEX.z * (0.08 + f * 0.45));
	left = 0.9 * (1.0 - f);
	far = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).z;
}

void fragment() {
	ALBEDO = on_screen(finished(tint, far));
	ALPHA = left;
}
