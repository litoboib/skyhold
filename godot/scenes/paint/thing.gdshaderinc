// Anything solid or see-through (paint.gd says which of the pieces it has).
#include "res://scenes/paint/light.gdshaderinc"
uniform vec4 tint = vec4(1.0);
#ifdef PICTURE
uniform sampler2D picture : filter_linear_mipmap_anisotropic, repeat_enable;
#endif
#ifdef PANES
uniform sampler2D panes : filter_linear_mipmap, repeat_enable;
varying flat float lit;
#endif
#ifdef ROOFS
varying flat float house;
#endif
varying vec3 at;
varying vec3 up;
varying float far;

void vertex() {
	vec4 w = MODEL_MATRIX * vec4(VERTEX, 1.0);
	at = w.xyz;
	up = mat3(MODEL_MATRIX) * NORMAL;
	far = -(VIEW_MATRIX * w).z;
#ifdef PANES
	lit = INSTANCE_CUSTOM.x;
#endif
#ifdef ROOFS
	vec2 stands = floor(MODEL_MATRIX[3].xz * 4.0 + 0.5);
	house = fract(sin(dot(mod(stands, 97.0), vec2(12.9898, 78.233))) * 437.58);
#endif
}

void fragment() {
	vec4 c = tint;
#ifdef PICTURE
	vec4 p = texture(picture, UV);
#ifdef CUT
	if (p.a < CUT) {
		discard;
	}
#endif
	c *= vec4(as_light(p.rgb), p.a);
#endif
#ifdef CORNERS
	c *= COLOR;
#endif
#ifdef PLAIN
	vec3 light = c.rgb;
#else
	vec3 n = normalize(up);
#ifdef BOTH_SIDES
	n = FRONT_FACING ? n : -n;
#endif
#ifdef ROOFS
	// Clay, old clay, slate, thatch, moss, oak shingle (js/square3droofs.js): what slopes to the sky takes the
	// house's colour, by where it stands, and keeps its own light and dark.
	float slope = smoothstep(0.32, 0.45, n.y) * (1.0 - smoothstep(0.93, 0.98, n.y));
	float pick = floor(clamp(house, 0.0, 0.999) * 6.0);
	vec3 tile = pick < 0.5 ? vec3(0.215, 0.11, 0.075) : pick < 1.5 ? vec3(0.165, 0.098, 0.078) : pick < 2.5 ? vec3(0.105, 0.124, 0.145) : pick < 3.5 ? vec3(0.19, 0.15, 0.095) : pick < 4.5 ? vec3(0.115, 0.125, 0.08) : vec3(0.14, 0.115, 0.095);
	c.rgb = mix(c.rgb, tile * (0.35 + 9.0 * dot(c.rgb, vec3(0.3, 0.6, 0.1))), slope * 0.85);
#endif
	vec3 light = c.rgb / PI * light_on(at, n);
#ifdef PANES
	light += as_light(texture(panes, UV).rgb) * lit;
#endif
#endif
	ALBEDO = finished(light, far);
#ifdef SEE_THROUGH
	ALPHA = c.a;
#endif
}
