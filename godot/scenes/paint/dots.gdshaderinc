// A crowd of small pictures that always face you (leaves, flowers, halos, drops): one point each.
#include "res://scenes/paint/light.gdshaderinc"
uniform vec4 tint = vec4(1.0);
uniform sampler2D picture : filter_linear_mipmap, repeat_disable;
uniform float size = 1.0;
varying float far;

void vertex() {
	far = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).z;
	POINT_SIZE = size * 0.5 * VIEWPORT_SIZE.y / far;
}

void fragment() {
	vec4 p = texture(picture, POINT_COORD);
#ifdef CUT
	if (p.a < CUT) {
		discard;
	}
#endif
	ALBEDO = on_screen(finished(as_light(p.rgb) * tint.rgb, far));
#ifdef SEE_THROUGH
	ALPHA = p.a * tint.a;
#endif
}
