// What a thing looks like in the shadow picture: how far it is from the sun, as three bytes.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;

const float DEEP = 70.0; // (as in light.gd)
varying float deep;

vec3 on_screen(vec3 y) {
	return y + 0.02687215 / (y + 0.28) - 0.06915386 + y * (0.08668741 - 0.03842644 * y);
}

void vertex() {
	deep = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).z / DEEP;
}

void fragment() {
	float a = floor(clamp(deep, 0.0, 0.99999) * 16777216.0);
	ALBEDO = on_screen(vec3(floor(a / 65536.0), mod(floor(a / 256.0), 256.0), mod(a, 256.0)) / 255.0);
}
