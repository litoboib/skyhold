// The small pictures of an effect, all in one go: where each stands, its colour and which part of the sheet it shows
// come with it (effects.gd), as does how far it has come apart, how much it covers and how hot its light is: these three
// lie where a flat picture needs none, in the third column of its place. With the first two, as whole twos: how much its
// corners are cut off, and how large the hole in its middle is (31: all). What is empty is not painted.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, cull_disabled, blend_premul_alpha;
#include "res://scenes/paint/light.gdshaderinc"
uniform sampler2D picture : filter_linear_mipmap, repeat_disable;
uniform bool plain = false; // a picture on nothing, as one finds them; else a place on our sheet (effectart.py)
varying flat vec3 how; // come apart, covers, hot

// (The mesh: two corners for each corner, its z says which: 0 or 1, and 2 more for those round the hole.)
void vertex() {
	how = MODEL_MATRIX[2].xyz;
	vec2 much = floor(how.xy / 2.0);
	how.xy -= much * 2.0;
	float short = 1.0 - 0.586 * much.x / 31.0;
	vec2 v = VERTEX.xy * (mod(VERTEX.z, 2.0) < 0.5 ? vec2(1.0, short) : vec2(short, 1.0));
	v *= VERTEX.z > 1.5 ? much.y / 31.0 : 1.0;
	VERTEX = vec3(v, 0.0);
	UV = INSTANCE_CUSTOM.xy + (vec2(v.x, -v.y) + 0.5) * INSTANCE_CUSTOM.zw;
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
