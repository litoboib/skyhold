// A piece of gear shown large (item_view.gd): the same sums as everything in 3D, under the lamps of today's figure
// stage (stage() in js/fig3d.js), whatever hour it is in town.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled;
#define OPEN
#include "res://scenes/paint/light.gdshaderinc"
uniform sampler2D picture : filter_linear_mipmap, repeat_enable;
uniform bool pictured = false;
varying vec3 facing;

void vertex() {
	facing = MODEL_NORMAL_MATRIX * NORMAL;
}

void fragment() {
	vec3 n = normalize(facing);
	vec3 l = mix(as_light(vec3(0.2275, 0.1882, 0.1569)), as_light(vec3(1.0, 0.9529, 0.8784)), 0.5 + 0.5 * n.y) * 1.4;
	l += as_light(vec3(1.0, 0.902, 0.7529)) * 2.4 * max(0.0, dot(n, normalize(vec3(1.6, 3.0, 3.2))));
	l += as_light(vec3(0.6235, 0.7529, 1.0)) * 1.4 * max(0.0, dot(n, normalize(vec3(-2.2, 2.0, -2.5))));
	vec3 own = pictured ? as_light(texture(picture, UV).rgb) : COLOR.rgb;
	ALBEDO = on_screen(as_shown(film(own * l / PI * (1.1 / 1.05))));
}
