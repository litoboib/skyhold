// The fountain's streams: eight arcs from the bowl to the pool, a point for each drop (VERTEX: which stream, which drop).
shader_type spatial;
render_mode unshaded, fog_disabled, blend_add, depth_draw_never;
#include "res://scenes/paint/light.gdshaderinc"
uniform float time;
uniform vec3 tint;
uniform sampler2D picture : filter_linear_mipmap, repeat_disable;
varying float far;

void vertex() {
	float i = VERTEX.x;
	float j = VERTEX.y;
	float u = fract(j / 58.0 + time * 1.14);
	float r = 1.21 + 1.17 * u;
	float a = i * TAU / 8.0 + 0.028 * u * sin(j * 13.0 + i);
	VERTEX = vec3(r * cos(a), 5.32 + 0.52 * u - 3.66 * u * u, r * sin(a));
	float size = 0.13 * length(MODEL_MATRIX[0].xyz);
	far = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).z;
	POINT_SIZE = size * 0.5 * VIEWPORT_SIZE.y / far;
}

void fragment() {
	vec4 p = texture(picture, POINT_COORD);
	ALBEDO = on_screen(finished(as_light(p.rgb) * tint, far));
	ALPHA = p.a;
}
