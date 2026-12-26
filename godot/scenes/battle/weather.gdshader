// Rain and snow over a trip into the Mist: drops and flakes scattered over the screen, each with its own size and
// pace, and in snow a pale light from above. (Today's page lays patterns there, in straight rows: css/trip.css,
// showers and flurry. The owner, 26 December 2026: "Make it look natural".) What each is comes with the mesh
// (overlay.gd): where it starts (VERTEX, 0 to 1), its corner (UV, -1 to 1) and four numbers of its own (COLOR).
shader_type canvas_item;
const float EDGE = 24.0; // so far outside the screen they come round again
uniform vec2 size = vec2(844.0, 390.0);
uniform float time = 0.0; // seconds
uniform bool snow = false;
uniform float many = 0.0; // how many of them this screen shows
varying flat float sheet;
varying vec2 spot;

void vertex() {
	vec4 own = COLOR;
	float number = float(VERTEX_ID / 4) - 1.0;
	sheet = number < 0.0 ? 1.0 : 0.0;
	spot = UV;
	if (sheet > 0.5) {
		VERTEX = snow ? (UV * 0.5 + 0.5) * size : vec2(0.0);
		spot = VERTEX;
	} else if (number >= many) {
		VERTEX = vec2(-EDGE);
	} else {
		vec2 box = size + 2.0 * EDGE;
		vec2 run = snow ? vec2(mix(8.0, 24.0, own.y), mix(26.0, 62.0, own.x)) : vec2(-0.36, 1.0) * mix(270.0, 430.0, own.x);
		vec2 mid = mod(VERTEX * box + run * time, box) - EDGE;
		if (snow) {
			mid.x += sin(time * 0.8 + own.z * TAU) * 9.0;
			VERTEX = mid + UV * (1.1 + 1.9 * own.w * own.w);
			COLOR = vec4(0.93, 0.98, 1.0, mix(0.55, 0.95, own.w));
		} else {
			vec2 way = normalize(vec2(-0.36, 1.0));
			VERTEX = mid + way * UV.y * mix(5.0, 11.0, own.w) + vec2(way.y, -way.x) * UV.x * 1.2;
			COLOR = vec4(0.79, 0.90, 1.0, mix(0.2, 0.42, own.z));
		}
	}
}

void fragment() {
	if (sheet > 0.5) {
		vec2 way = vec2(sin(radians(160.0)), -cos(radians(160.0)));
		float far = dot(spot - size / 2.0, way) / (abs(size.x * way.x) + abs(size.y * way.y)) + 0.5;
		COLOR = vec4(0.784, 0.855, 0.980, 0.259 * max(0.0, 1.0 - far / 0.6));
	} else if (snow) {
		COLOR.a *= 1.0 - smoothstep(0.35, 1.0, length(spot));
	} else {
		COLOR.a *= (1.0 - abs(spot.x)) * (1.0 - spot.y * spot.y);
	}
}
