// Blank parchment over all of the map the party has not seen. Its blotches move with the map.
shader_type canvas_item;

uniform sampler2D paper : repeat_enable, filter_linear;
uniform sampler2D seen : filter_linear;
uniform vec2 size;
uniform vec2 from; // where the level's corner lies on the sheet
uniform vec2 cell; // how large one square is there
uniform vec2 count; // how many squares, the clear border among them

void fragment() {
	vec2 at = UV * size;
	vec2 on = ((at - from) / cell + 1.0) / count;
	float known = (on.x < 0.0 || on.y < 0.0 || on.x > 1.0 || on.y > 1.0) ? 0.0 : texture(seen, on).a;
	// (The edges of the sheet are darker.)
	vec2 near = min(at, size - at) / 46.0;
	float dark = 0.55 * (1.0 - smoothstep(0.0, 1.0, min(near.x, near.y)));
	vec3 col = texture(paper, (at - from) / 256.0).rgb;
	float shade = max(1.0 - known, 0.0);
	COLOR = vec4(mix(col, vec3(0.12, 0.07, 0.02), dark) * shade, 1.0);
	COLOR.a = 1.0 - known * (1.0 - dark);
	COLOR.rgb = mix(vec3(0.12, 0.07, 0.02), mix(col, vec3(0.12, 0.07, 0.02), dark), shade);
}
