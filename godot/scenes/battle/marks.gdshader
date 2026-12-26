// The marks on the floor (floor_marks.gd): their colours come at the corners, as a page writes them.
shader_type spatial;
render_mode unshaded, fog_disabled, depth_draw_never, cull_disabled;
#include "res://scenes/paint/light.gdshaderinc"

void fragment() {
	ALBEDO = on_screen(as_shown(film(as_light(COLOR.rgb))));
	ALPHA = COLOR.a;
}
