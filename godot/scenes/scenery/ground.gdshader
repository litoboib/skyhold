// The ground of a place in the open, painted once into a picture (ground_paint.gd) by its table (zones.gd): earth in
// patches, a worn cobbled road and plazas with uneven edges, turf where grass grows, a few puddles.
shader_type canvas_item;
render_mode unshaded;

uniform vec2 whole;
uniform float grain = 0.0; // 1: the picture will be kept in few steps of colour (RGB565): this hides them
uniform vec2 road[64];
uniform int roads = 0;
uniform vec2 track[64]; // another way, off the road
uniform int tracks = 0;
uniform vec2 path[64]; // a footpath: trodden earth, narrow, no stones and no ruts
uniform int paths = 0;
uniform float path_wide = 24.0; // from its middle to its edge
uniform float outer = 0.0; // so far round the place the ground goes on
uniform float paving = 1.0; // how much of the road still has its stones
uniform float slab = 1.0; // how many times as large its stones are
uniform float under = 0.0; // how dark it is under what stands on closed ground
uniform vec4 plots[8]; // the fields: where each begins, how wide and how deep
uniform vec4 rows[8]; // how their rows lean, how far apart they are, and whether they are reaped (straw) or ploughed
uniform int plot_count = 0;
uniform sampler2D thick : filter_linear; // where grass stands thick (red), and how near closed ground is (green)
uniform float meadow = 0.0; // whether there is such a picture
uniform vec3 leaf; // fallen leaves
uniform vec3 leaf_too;
uniform vec3 ploughed;
uniform vec3 straw;
uniform vec3 beyond = vec3(0.05, 0.035, 0.03);
uniform vec2 camps[16];
uniform int camp_count = 0;
uniform vec4 houses[48]; // the middle, and half as wide and deep
uniform float turned[48];
uniform int house_count = 0;
uniform vec4 pools[24]; // the middle, how large, and a number of its own
uniform int pool_count = 0;
uniform vec4 drags[8]; // where something heavy was dragged: from, to
uniform vec2 spilled[8]; // how much grain lies there, at its beginning and at its end
uniform int drag_count = 0;
uniform vec3 earth;
uniform vec3 burnt;
uniform vec3 dusty;
uniform vec3 turf;
uniform vec3 way;
uniform vec3 cobble;
uniform vec3 gap;
uniform vec3 puddle;
uniform float wide;
uniform float ragged;
uniform float plaza;

float dice(vec2 p) {
	p = fract(p * vec2(0.1031, 0.1030));
	p += dot(p, p.yx + 33.33);
	return fract((p.x + p.y) * p.y * 7.13);
}
float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = p - i;
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), f.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0)), f.x), f.y);
}
float cloud(vec2 p) {
	return noise(p) * 0.5 + noise(p * 2.03 + 17.0) * 0.27 + noise(p * 4.1 + 5.0) * 0.15 + noise(p * 8.3 + 9.0) * 0.08;
}
// Stones set side by side: how far from the edge of its own, and a number for each.
vec2 stones(vec2 p) {
	vec2 i = floor(p);
	float near = 9.0;
	float next = 9.0;
	float own = 0.0;
	for (int y = -1; y < 2; y++) {
		for (int x = -1; x < 2; x++) {
			vec2 c = i + vec2(float(x), float(y));
			float d = distance(p, c + 0.5 + (vec2(dice(c), dice(c + 31.0)) - 0.5) * 0.7);
			if (d < near) {
				next = near;
				near = d;
				own = dice(c + 77.0);
			} else {
				next = min(next, d);
			}
		}
	}
	return vec2(next - near, own);
}

// Fallen leaves, so many to a cell: how much of one is here, and a number of its own.
vec2 leaves(vec2 p, float many) {
	vec2 i = floor(p);
	vec2 best = vec2(0.0);
	for (int y = -1; y < 2; y++) {
		for (int x = -1; x < 2; x++) {
			vec2 c = i + vec2(float(x), float(y));
			if (dice(c + 13.0) > many) {
				continue;
			}
			vec2 q = p - c - vec2(dice(c), dice(c + 31.0));
			float a = dice(c + 55.0) * TAU;
			q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
			float d = smoothstep(1.0, 0.6, length(q / vec2(0.44, 0.24)));
			if (d > best.x) {
				best = vec2(d, dice(c + 91.0));
			}
		}
	}
	return best;
}

void fragment() {
	vec2 p = UV * (whole + 2.0 * outer) - outer;
	float large = cloud(p / 210.0);
	float small = cloud(p / 46.0 + 40.0);
	float grit = noise(p / 5.0) * 0.6 + noise(p * mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) / 3.1) * 0.4;
	vec2 bent = p + (vec2(cloud(p / 60.0 + 3.0), cloud(p / 60.0 + 90.0)) - 0.5) * ragged * 3.2;

	vec3 c = mix(earth, burnt, smoothstep(0.5, 0.68, large * 0.7 + small * 0.3));
	c = mix(c, dusty, 0.75 * smoothstep(0.52, 0.36, large * 0.65 + small * 0.35));

	// The fields: furrows, or rows of stubble. Their edges are worn too.
	for (int i = 0; i < plot_count; i++) {
		vec2 q = p - plots[i].xy;
		float along = (q.x + q.y * rows[i].x + (small - 0.5) * 7.0) / rows[i].y;
		float wave = cos(along * TAU);
		// (No two furrows are equally long, and they crumble at their ends.)
		vec2 far = min(q, plots[i].zw - q) + (small - 0.5) * 60.0 + (grit - 0.5) * 16.0;
		far.y -= dice(vec2(floor(along + 0.5), float(i) + 3.0)) * 46.0;
		float in_plot = smoothstep(0.0, 6.0, min(far.x, far.y));
		vec3 crop = rows[i].z > 0.5 ? mix(straw * 0.62, straw, smoothstep(-0.5, 0.8, wave + (grit - 0.5) * 1.2)) : ploughed * (0.55 + 0.75 * smoothstep(-0.45, 0.25, wave + (grit - 0.5) * 0.7)) * (0.7 + 0.6 * noise(p / 2.6));
		c = mix(c, crop, in_plot * 0.88);
	}

	// How far the nearest wall is, and the sides of the place: turf there, thinning out.
	float wall = min(p.x, whole.x - p.x) - 8.0;
	float covered = 1e5;
	vec2 worn = p + (vec2(cloud(p / 75.0 + 21.0), cloud(p / 75.0 + 63.0)) - 0.5) * 150.0 * meadow;
	for (int i = 0; i < house_count; i++) {
		vec2 q = worn - houses[i].xy;
		float s = sin(-turned[i]);
		float k = cos(-turned[i]);
		q = abs(vec2(q.x * k - q.y * s, q.x * s + q.y * k)) - houses[i].zw;
		wall = min(wall, length(max(q, vec2(0.0))));
		covered = min(covered, max(q.x, q.y));
	}
	float green = smoothstep(58.0, 6.0, wall + (small - 0.5) * 60.0);
	c = mix(c, turf, green * 0.7);
	c *= 1.0 - under * smoothstep(22.0, -22.0, covered + (small - 0.5) * 40.0);

	// Where the grass stands thick the ground under it is dark and rough; round about, earth shows. Closed ground is no lawn.
	vec2 grown = texture(thick, UV).rg * meadow;
	float mat = smoothstep(0.12, 0.6, grown.r + (small - 0.5) * 0.5 + (grit - 0.5) * 0.25);
	c = mix(c, turf * (0.5 + 0.45 * grit), mat * 0.72);
	c = mix(c, burnt * (0.7 + 0.4 * grit), meadow * grown.g * 0.75 * smoothstep(0.5, 0.62, cloud(p / 85.0 + 130.0)));

	// The road and the plazas. Their edges are worn, and here and there earth lies over the stones.
	float to_way = 1e5;
	float to_middle = 1e5;
	vec2 driven = p + (vec2(noise(p / 95.0), noise(p / 95.0 + 50.0)) - 0.5) * 26.0;
	for (int i = 1; i < roads; i++) {
		vec2 a = road[i - 1];
		vec2 b = road[i] - a;
		to_way = min(to_way, distance(bent, a + b * clamp(dot(bent - a, b) / dot(b, b), 0.0, 1.0)));
		to_middle = min(to_middle, distance(driven, a + b * clamp(dot(driven - a, b) / dot(b, b), 0.0, 1.0)));
	}
	for (int i = 1; i < tracks; i++) {
		vec2 a = track[i - 1];
		vec2 b = track[i] - a;
		to_way = min(to_way, distance(bent, a + b * clamp(dot(bent - a, b) / dot(b, b), 0.0, 1.0)));
		to_middle = min(to_middle, distance(driven, a + b * clamp(dot(driven - a, b) / dot(b, b), 0.0, 1.0)));
	}
	float in_way = to_way - wide;
	float in_plaza = 1e5;
	for (int i = 0; i < camp_count; i++) {
		in_plaza = min(in_plaza, distance(bent, camps[i]) - plaza);
	}
	float off = min(in_way, in_plaza) + (small - 0.5) * ragged * 1.6;
	float paved = smoothstep(7.0, -7.0, off);
	c = mix(c, burnt, 0.55 * smoothstep(20.0, 2.0, off) * (1.0 - paved));
	vec3 trodden = mix(way, way * 0.78, smoothstep(0.4, 0.62, small));
	vec2 set = stones(bent / (vec2(10.5, 9.0) * slab));
	float stone = smoothstep(0.02, 0.3 / slab, set.x);  // (large stones lie close: their gaps are no wider than small ones')
	vec3 laid = mix(gap, cobble * (0.66 + 0.4 * set.y), stone * (0.75 + 0.25 * grit));
	float whole_ones = smoothstep(0.42, 0.62, cloud(p / 62.0 + 11.0) + clamp(-off / 110.0, 0.0, 0.12)) * 0.85 * paving;
	c = mix(c, mix(trodden, laid, whole_ones), paved);
	// Ruts, where carts went.
	float ruts = smoothstep(4.5, 1.5, paving > 0.9 ? abs(to_way - 11.0) : abs(to_middle - 19.0) * 1.2) * mix(smoothstep(0.35, 0.6, cloud(p / 90.0 + 60.0)), smoothstep(0.44, 0.6, cloud(p / 34.0 + 60.0)) * 0.75, meadow);
	c *= 1.0 - 0.28 * ruts * paved;

	// A footpath: bare earth where feet go, its edges fraying into the grass, a little hollow in the middle.
	float to_path = 1e5;
	for (int i = 1; i < paths; i++) {
		vec2 a = path[i - 1];
		vec2 b = path[i] - a;
		to_path = min(to_path, distance(driven, a + b * clamp(dot(driven - a, b) / dot(b, b), 0.0, 1.0)));
	}
	float off_path = to_path - path_wide * (0.75 + 0.5 * cloud(p / 140.0 + 300.0)) + (small - 0.5) * ragged * 0.9;
	float footed = smoothstep(9.0, -5.0, off_path) * (1.0 - paved);
	c = mix(c, burnt, 0.4 * smoothstep(22.0, 2.0, off_path) * (1.0 - footed) * (1.0 - paved));
	c = mix(c, trodden * (0.84 + 0.2 * smoothstep(-path_wide, 0.0, off_path)), footed * 0.9);
	paved = max(paved, footed * 0.8);  // (few leaves and no blades lie where feet go)

	// Loose stones by the road: a few flecks.
	vec2 loose = stones(p / 9.0);
	float there = step(0.9, loose.y) * smoothstep(0.42, 0.6, loose.x) * smoothstep(40.0, 0.0, off);
	c = mix(c, cobble * 0.8, there * 0.7);

	// Drag marks: the ground scraped bare in long streaks, a low rim on both sides, and grain that ran out.
	vec2 bend = p + (vec2(noise(p / 46.0 + 8.0), noise(p / 46.0 + 71.0)) - 0.5) * 16.0;
	float dragged = 0.0;
	float grains = 0.0;
	for (int i = 0; i < drag_count; i++) {
		vec2 a = drags[i].xy;
		vec2 b = drags[i].zw - a;
		float t = clamp(dot(bend - a, b) / dot(b, b), 0.0, 1.0);
		float aside = distance(bend, a + b * t);
		float side = dot(bend - a, normalize(vec2(b.y, -b.x)));
		float streaks = 0.3 + 0.7 * smoothstep(0.25, 0.7, noise(vec2(side / 2.6, dot(bend - a, normalize(b)) / 60.0 + float(i) * 9.0)));
		dragged = max(dragged, smoothstep(14.0, 9.0, aside) * streaks);
		float lies = mix(spilled[i].x, spilled[i].y, t);
		grains = max(grains, lies * smoothstep(24.0, 0.0, aside + (noise(p / 11.0 + 30.0) - 0.5) * 24.0) * smoothstep(0.38, 0.62, cloud(p / 38.0 + 140.0) + lies * 0.12));
	}
	c = mix(c, burnt * 0.72, dragged * 0.8);
	c = mix(c, straw * (0.75 + 0.5 * noise(p / 1.7)), clamp(grains * 1.5 - noise(p / 1.9 + 5.0) * 0.95, 0.0, 1.0) * 0.9);

	c *= 0.86 + 0.28 * grit;
	// (short dry blades, lying one way and another)
	c *= 1.0 + meadow * (1.0 - 0.7 * paved) * (0.3 * noise(vec2(p.x + p.y * 0.2, p.y * 0.5) / 2.2) - 0.15);
	if (meadow > 0.0) {
		float many = grown.g * smoothstep(0.4, 0.62, cloud(p / 58.0 + 200.0)) * (1.0 - 0.6 * paved);
		vec2 fallen = leaves(p / 8.5, many * 0.8);
		c = mix(c, mix(leaf, leaf_too, fallen.y) * (0.7 + 0.5 * fract(fallen.y * 7.0)), fallen.x * 0.85);
	}

	// Puddles: wet earth round them, still water with the night sky in it.
	for (int i = 0; i < pool_count; i++) {
		vec2 q = (p - pools[i].xy) / vec2(1.0, 0.62);
		float d = length(q) / pools[i].z + (cloud(p / 24.0 + pools[i].w) - 0.5) * 1.1;
		c *= 1.0 - 0.42 * smoothstep(1.55, 0.95, d);
		float water = smoothstep(1.02, 0.8, d);
		vec3 sky = puddle * (0.75 + 0.5 * smoothstep(0.3, 0.8, noise((p + p.yx * 0.35) / vec2(34.0, 9.0))));
		c = mix(c, sky, water * 0.85);
		c += vec3(0.09, 0.08, 0.07) * smoothstep(0.06, 0.0, abs(d - 0.97)) * step(0.5, noise(p / 12.0 + 7.0));
	}
	// The sides run out into the heath.
	float rim = min(p.x, whole.x - p.x) + (small - 0.5) * 50.0;
	if (outer > 0.0) {
		rim = min(rim, min(p.y, whole.y - p.y)) + outer;
		c = mix(beyond, c, smoothstep(0.0, outer * 0.8, rim));
	} else {
		c = mix(beyond, c, 0.1 + 0.9 * smoothstep(-10.0, 60.0, rim));
	}
	c += grain * (dice(FRAGCOORD.xy + 0.5) - 0.5) / vec3(31.0, 63.0, 31.0);
	COLOR = vec4(c, 1.0);
}
