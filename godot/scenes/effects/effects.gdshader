// The small pictures of an effect, all of one picture in one go: where each stands, its colour and which part of its
// sheet it shows come with it (effects.gd).
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, cull_disabled, blend_mix;
#include "res://scenes/paint/light.gdshaderinc"
uniform sampler2D picture : filter_linear_mipmap, repeat_disable;

void vertex() {
	UV = INSTANCE_CUSTOM.xy + UV * INSTANCE_CUSTOM.zw;
}

void fragment() {
	vec4 p = texture(picture, UV) * COLOR;
	ALBEDO = on_screen(p.rgb);
	ALPHA = p.a;
}
