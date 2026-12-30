// The land of the goblin road and the mist over it (roadmap.gd). The mist drifts, fires glow and flicker through it, and
// where the party has come further since it was last looked at, the old mist burns away.
shader_type canvas_item;

uniform sampler2D land : filter_linear, hint_default_black;
uniform sampler2D mist : filter_linear, hint_default_black; // as it lies now
uniform sampler2D before : filter_linear, hint_default_black; // and as it lay when they looked last
uniform sampler2D drift : repeat_enable, filter_linear, hint_default_black; // two kinds of billows, in red and green
uniform vec4 shows = vec4(0.0, 0.0, 1.0, 1.0); // which part of the picture is on the screen: its corner, its size
uniform float gone = 1.0; // how much of the old mist has burnt away
uniform vec2 from = vec2(0.48, 0.577); // where that begins: the place they have reached
uniform float there = 0.0; // the pictures come out of the dark
uniform float time = 0.0; // stands still with the Animations off
uniform vec2 fires = vec2(0.868, 0.4157); // where the goblins burn theirs

void fragment() {
	vec2 at = shows.xy + UV * shows.zw;
	vec3 col = texture(land, at).rgb;
	// (The land lies slanted: what drifts over it is flatter further off.)
	vec2 on = vec2((at.x - 0.5) * mix(1.25, 0.9, at.y), at.y * 1.35);
	float slow = texture(drift, on * 1.7 + vec2(time * 0.006, time * 0.0015)).r;
	float fast = texture(drift, on * 3.1 + vec2(time * 0.013, -time * 0.004)).g;
	float billow = slow * 0.6 + fast * 0.4 - 0.5;
	vec4 m = texture(mist, at);
	if (gone < 1.0) {
		float when = length((at - from) * vec2(1.0, 0.77)) * 2.6 + (slow - 0.5) * 0.5 + (fast - 0.5) * 0.3;
		float k = max(smoothstep(when - 0.1, when + 0.1, gone * 1.2 - 0.3), smoothstep(0.75, 1.0, gone));
		vec4 old = texture(before, at);
		m = mix(old, m, k);
		// (Its edge glows as the circles do, but only where mist does go: never over the whole screen.)
		m.rgb += vec3(0.10, 0.42, 0.37) * k * (1.0 - k) * 4.0 * clamp((old.a - texture(mist, at).a) * 1.6, 0.0, 1.0);
	}
	float thin = 4.0 * m.a * (1.0 - m.a);
	m.a = clamp(m.a + billow * (0.12 * m.a + 0.5 * thin), 0.0, 1.0);
	m.rgb *= 1.0 + billow * 0.55;
	// Lights flicker: the town's a little, the goblins' fires more, and those shine into the mist about them.
	float lamp = max(col.r - col.b - 0.35, 0.0) * step(at.x, 0.33);
	col *= 1.0 + lamp * 0.45 * sin(time * 2.3 + at.x * 90.0 + at.y * 70.0);
	vec2 off = (at - fires) * vec2(1.3, 1.6);
	float fire = exp(-dot(off, off) * 90.0) * (0.55 + 0.2 * sin(time * 5.1) + 0.15 * sin(time * 8.7 + 1.0) + 0.1 * sin(time * 13.3));
	col += vec3(0.30, 0.10, 0.02) * fire;
	m.rgb += vec3(0.34, 0.09, 0.0) * fire;
	col = mix(col, m.rgb, m.a);
	// Darker toward the edges, most above and below, where the words are.
	vec2 edge = abs(UV - 0.5) * 2.0;
	float dark = max(smoothstep(0.72, 1.12, edge.x) * 0.6, max(smoothstep(0.30, 0.0, UV.y), smoothstep(0.74, 1.0, UV.y)) * 0.62);
	col = mix(col, vec3(0.022, 0.034, 0.045), dark) * 0.94;
	COLOR = vec4(mix(vec3(0.045, 0.062, 0.075), col, there), 1.0);
}
