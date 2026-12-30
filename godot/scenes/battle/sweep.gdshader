// The trail of the Sweeping Slash (sweep.gd): a crescent behind the blade, white-hot near its edge, then gold and red, with
// a dark rim behind that, so that it stands out before bright ground too.
shader_type spatial;
render_mode unshaded, fog_disabled, cull_disabled, depth_draw_never, blend_premul_alpha;

uniform float head = 0.0; // where the blade is, and where it began: radians from straight ahead
uniform float start = -1.7;
uniform float strong = 0.0;
uniform int ink = 0; // 1: all black, 2: all white

void fragment() {
	vec2 p = UV * 2.0 - 1.0;
	float r = length(p);
	float a = atan(-p.y, p.x);
	float back = (head - a) / max(head - start, 0.05); // 0 at the blade, 1 where it began
	float left = clamp(1.0 - back, 0.0, 1.0);
	float ends = step(-0.012, back) * smoothstep(1.0, 0.8, back);
	float deep = (0.95 - r) / max(0.42 * pow(left, 0.8), 0.001); // 0 at the outer edge of what glows, 1 at the inner
	// The hot core is a thin blade of light at the edge; its glow runs inward in streaks.
	float streaks = 0.6 + 0.4 * sin(r * 90.0 + sin(r * 31.0) * 3.0);
	float core = smoothstep(-0.03, 0.04, deep) * smoothstep(0.3, 0.08, deep) * ends * mix(0.35, 1.0, left * left);
	float glow = smoothstep(-0.05, 0.05, deep) * pow(clamp(1.0 - deep, 0.0, 1.0), 1.6) * mix(1.0, streaks, smoothstep(0.1, 0.35, deep)) * ends;
	// The dark rim: just outside the core, and behind its glow.
	float dark = smoothstep(1.0, 0.985, r) * smoothstep(1.0, 0.35, deep) * ends * sqrt(left);
	if (r > 1.0 || dark * strong < 0.004) {
		discard;
	}
	// (Going out, it first loses its heat, then its rim.)
	float heat = strong * strong;
	ALBEDO = (vec3(1.0, 0.33, 0.04) * glow * 0.9 + vec3(1.0, 0.93, 0.74) * core) * heat;
	ALPHA = max(dark * 0.72 * strong, core * heat);
	if (ink > 0) {
		float solid = step(0.3, dark);
		ALBEDO = vec3(ink == 2 ? solid : 0.0);
		ALPHA = solid;
	}
}
