// Clumps of grass at night (scenery.gd). The light is worked out once for each clump, at its foot. They are laid over the
// ground before the marks on it (floor_marks.gd) and hide nothing: they leave no depth, and bow down round who stands there.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, cull_disabled, world_vertex_coords;
#define NIGHT
#define FOGGED
#include "res://scenes/paint/light.gdshaderinc"

uniform sampler2D picture : filter_linear_mipmap, repeat_disable;
uniform float bend = 0.0; // how far the wind moves a tip
uniform vec4 feet[16]; // who stands near: where, and how wide they are
uniform int many = 0;
uniform float dry = 0.0; // how far the green has gone out of it: its colour then is the clump's own
varying vec3 lit;
const float TOP = 0.387885; // how tall a clump is as it comes

void vertex() {
	vec3 foot = MODEL_MATRIX[3].xyz;
	float high = VERTEX.y - foot.y;
	for (int i = 0; i < many; i++) {
		vec2 off = foot.xz - feet[i].xz;
		float d = length(off);
		float press = smoothstep(feet[i].w, feet[i].w * 0.45, d);
		VERTEX.xz += off / max(d, 0.05) * press * high * 0.8;
		VERTEX.y -= press * high * 0.75;
	}
	if (bend > 0.0) {
		float gust = sin(TIME * 1.3 + foot.x * 0.55 + foot.z * 0.3) + 0.5 * sin(TIME * 2.9 + foot.x * 1.7 - foot.z);
		VERTEX.x += gust * bend * high * 2.0;
	}
	vec3 at = foot + vec3(0.0, 0.12, 0.0);
	vec3 up = vec3(0.0, 1.0, 0.0);
	vec3 light = spread_on(at, up);
	vec3 cast = cast_on(at, up);
	if (cast.r > 0.001) {
		light += cast * sunlit(foot, up);
	}
	lit = finished(COLOR.rgb / PI * light, 0.0) * known(foot);
	if (max(lit.r, lit.g) < 0.012) {
		VERTEX = foot; // black on black: left out
	}
	// (evenly from the foot to the top, wherever the outline has corners between: scenery.gd, OUTLINE)
	float top = TOP * length(MODEL_MATRIX[1].xyz);
	lit *= 0.5 + 0.5 * smoothstep(0.0, 0.2, top) * high / top;
}

void fragment() {
	vec4 p = texture(picture, UV);
	p.rgb = mix(p.rgb, vec3(dot(p.rgb, vec3(0.3, 0.6, 0.1)) * 1.5), dry);
	ALBEDO = on_screen(lit * p.rgb);
	ALPHA = smoothstep(0.25, 0.65, p.a);
}
