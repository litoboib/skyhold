// The small pictures of an effect, all in one go: where each stands, its colour and which part of the sheet it shows
// come with it (effects.gd), as does how far it has come apart, how much it covers and how hot its light is: these three
// lie where a flat picture needs none, in the third column of its place.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, cull_disabled, blend_premul_alpha;
#include "res://scenes/paint/light.gdshaderinc"
uniform sampler2D picture : filter_linear_mipmap, repeat_disable;
uniform bool plain = false; // a picture on nothing, as one finds them; else a place on our sheet (effectart.py)
varying flat vec3 how; // come apart, covers, hot

void vertex() {
	UV = INSTANCE_CUSTOM.xy + UV * INSTANCE_CUSTOM.zw;
	how = MODEL_MATRIX[2].xyz;
}

void fragment() {
	vec4 p = texture(picture, UV);
	float light = p.r;
	float cover = p.b;
	float strong = COLOR.a;
	if (plain) {
		light = p.r * p.a;
		cover = p.a;
	} else {
		// Coming apart along its grain, what goes last glowing once more.
		strong *= smoothstep(how.x * 1.25 - 0.25, how.x * 1.25, p.g);
	}
	vec3 c = COLOR.rgb * light * mix(1.0, 1.35, how.z) + vec3(light * light * light * light * 0.75 * how.z);
	ALBEDO = on_screen(min(c, vec3(1.0)) * strong);
	ALPHA = cover * how.y * strong;
}
