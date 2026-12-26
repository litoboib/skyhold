// The mood of a battle's picture (d3Mood in js/delve3dlight.js, tfxVignette in js/townfx.js): a cool, darker distance at
// the top of the screen and deep corners all round; by day only a soft darkening at the edges.
// It lies over the whole screen, so its sums are done at the corners of a grid (overlay.gd), not at every dot.
shader_type canvas_item;
uniform vec2 size = vec2(844.0, 390.0);
uniform float day = 0.0;

// One colour laid over another.
vec4 over(vec4 low, vec4 top) {
	float a = top.a + low.a * (1.0 - top.a);
	return vec4((top.rgb * top.a + low.rgb * low.a * (1.0 - top.a)) / max(a, 0.0001), a);
}

void vertex() {
	vec2 p = UV * size;
	VERTEX = p;
	float r = length(size) / 2.0;
	if (day > 0.5) {
		COLOR = vec4(0.078, 0.055, 0.118, 0.35 * clamp((length(p - size / 2.0) / r - 0.55) / 0.45, 0.0, 1.0));
	} else {
		vec4 top = vec4(0.055, 0.078, 0.188, 0.45 * max(0.0, 1.0 - UV.y / 0.45));
		float k = clamp((length(p - size * vec2(0.5, 0.48)) / r - 0.32) / 0.68, 0.0, 1.0);
		COLOR = over(top, vec4(0.024, 0.016, 0.039, 0.62 * k));
	}
}
