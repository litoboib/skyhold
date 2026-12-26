// The picture of a room darkens softly towards its edges.
shader_type canvas_item;
uniform vec2 size = vec2(844.0, 390.0);

void fragment() {
	float r = length((UV - 0.5) * size);
	COLOR = vec4(0.0, 0.0, 0.0, 0.45 * clamp((r - min(size.x, size.y) * 0.4) / (max(size.x, size.y) * 0.75 - min(size.x, size.y) * 0.4), 0.0, 1.0));
}
