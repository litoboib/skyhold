// Rain and snow over a trip into the Mist, as today's page lays them over the battle (css/trip.css, showers and
// flurry): two small patterns, each laid side by side and moving at its own pace.
shader_type canvas_item;
uniform vec2 size = vec2(844.0, 390.0);
uniform float time = 0.0; // seconds
uniform bool snow = false;
varying vec2 p;

void vertex() {
	p = UV * size;
	VERTEX = p;
}

vec4 over(vec4 low, vec4 top) {
	float a = top.a + low.a * (1.0 - top.a);
	return vec4((top.rgb * top.a + low.rgb * low.a * (1.0 - top.a)) / max(a, 0.0001), a);
}

// How far along a slanted run of colours (0 to 1), as a page's linear-gradient counts it.
float along(vec2 q, vec2 box, float turn) {
	vec2 way = vec2(sin(turn), -cos(turn));
	return dot(q - box / 2.0, way) / (abs(box.x * way.x) + abs(box.y * way.y)) + 0.5;
}

float streak(vec2 tile, vec2 run) {
	return max(0.0, 1.0 - abs(along(mod(p - run * fract(time / 0.6), tile), tile, radians(111.0)) - 0.5) / 0.02);
}

float flake(vec2 tile, vec2 run, vec2 mid, vec2 r) {
	return max(0.0, 1.0 - length((mod(p - run * fract(time / 3.0), tile) - mid * tile) / r));
}

void fragment() {
	if (snow) {
		vec4 c = vec4(0.784, 0.855, 0.980, 0.259 * max(0.0, 1.0 - along(p, size, radians(160.0)) / 0.6));
		c = over(c, vec4(0.953, 1.0, 1.0, 0.627 * flake(vec2(88.0, 99.0), vec2(-88.0, 99.0), vec2(0.54, 0.86), vec2(2.0))));
		COLOR = over(c, vec4(0.894, 0.961, 1.0, 0.851 * flake(vec2(53.0, 67.0), vec2(-53.0, 134.0), vec2(0.22, 0.30), vec2(1.6, 1.5))));
	} else {
		vec4 c = vec4(0.808, 0.918, 1.0, 0.239 * streak(vec2(88.0, 23.0), vec2(-88.0, 230.0)));
		COLOR = over(c, vec4(0.776, 0.894, 1.0, 0.322 * streak(vec2(53.0, 17.0), vec2(-53.0, 153.0))));
	}
}
