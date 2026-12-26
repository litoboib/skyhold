// How everything in 3D is lit, in one go: the sun (or the party's lamp) with its shadow, the light of the sky
// and off the ground, the nearest small lights, the film curve and the haze. The sums are three.js's, so the
// game looks as it did. Godot's own lights are not used: in Compatibility each one with a shadow draws
// everything once more and adds the finished pictures up (measured: twice the draws, and other colours).
// scenes/paint/light.gd sets the values; scenes/paint/paint.gd puts these pieces together.
global uniform vec3 sun_way;
global uniform vec3 sun_light;
global uniform vec3 sky_light;
global uniform vec3 floor_light;
global uniform vec4 haze; // where it begins, how deep it is, nothing, nothing
global uniform vec3 haze_color; // as shown on screen
global uniform mat4 shade_at; // from the world to the shadow picture
global uniform highp sampler2D shade_map : filter_nearest, repeat_disable;
global uniform vec4 lamp_at_0; // where, and how far it reaches
global uniform vec4 lamp_hue_0; // its light, and how fast it falls off
global uniform vec4 lamp_at_1;
global uniform vec4 lamp_hue_1;

const float SHADE_SIZE = 1024.0;

// The colours of a picture as light.
vec3 as_light(vec3 c) {
	return pow((c + 0.055) / 1.055, vec3(2.4));
}
vec3 as_shown(vec3 c) {
	return mix(1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, c * 12.92, lessThanEqual(c, vec3(0.0031308)));
}
// three.js's film curve (ACESFilmicToneMapping), at the game's exposure of 1.05.
vec3 film(vec3 c) {
	c *= 1.05 / 0.6;
	c = vec3(dot(c, vec3(0.59719, 0.35458, 0.04823)), dot(c, vec3(0.076, 0.90834, 0.01566)), dot(c, vec3(0.0284, 0.13383, 0.83777)));
	c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.432951) + 0.238081);
	return clamp(vec3(dot(c, vec3(1.60475, -0.53108, -0.07367)), dot(c, vec3(-0.10208, 1.10813, -0.00605)), dot(c, vec3(-0.00327, -0.07276, 1.07602))), 0.0, 1.0);
}
// Godot 4.8 puts an unshaded ALBEDO through two rough curves that crush the darks (0.1 comes out as 0.086).
// This is what to hand it so that y comes out, to a twentieth of a step of the 256.
vec3 on_screen(vec3 y) {
	return y + 0.02687215 / (y + 0.28) - 0.06915386 + y * (0.08668741 - 0.03842644 * y);
}
float shade_read(ivec2 at) {
	vec3 c = floor(texelFetch(shade_map, at, 0).rgb * 255.0 + 0.5);
	return dot(c, vec3(65536.0, 256.0, 1.0)) / 16777216.0;
}
// How much of the sun reaches a point: 3 x 3 dots of the shadow picture, softened between them.
float sunlit(vec3 at, vec3 n) {
	vec3 p = (shade_at * vec4(at + n * 0.02, 1.0)).xyz;
	if (p.x < 0.004 || p.y < 0.004 || p.x > 0.996 || p.y > 0.996 || p.z > 1.0) {
		return 1.0;
	}
	vec2 q = p.xy * SHADE_SIZE - 0.5;
	ivec2 c = ivec2(floor(q));
	vec2 f = q - floor(q);
	float deep = p.z - 0.0006;
	float sum = 0.0;
	for (int j = -1; j < 3; j++) {
		float w = j < 0 ? 1.0 - f.y : (j > 1 ? f.y : 1.0);
		float row = 0.0;
		for (int i = -1; i < 3; i++) {
			row += (i < 0 ? 1.0 - f.x : (i > 1 ? f.x : 1.0)) * step(deep, shade_read(c + ivec2(i, j)));
		}
		sum += w * row;
	}
	return sum / 9.0;
}
vec3 lamp(vec4 where, vec4 hue, vec3 at, vec3 n) {
	vec3 way = where.xyz - at;
	float d2 = dot(way, way);
	float reach = where.w;
	if (d2 > reach * reach) {
		return vec3(0.0);
	}
	float d = sqrt(d2);
	float edge = d2 / (reach * reach);
	edge = clamp(1.0 - edge * edge, 0.0, 1.0);
	return hue.rgb * max(dot(n, way / d), 0.0) * edge * edge / max(pow(d, hue.w), 0.01);
}
// The light on something at a point facing n.
vec3 light_on(vec3 at, vec3 n) {
	vec3 l = mix(floor_light, sky_light, 0.5 + 0.5 * n.y);
	float facing = dot(n, sun_way);
	if (facing > 0.0) {
#ifdef OPEN
		l += sun_light * facing;
#else
		l += sun_light * facing * sunlit(at, n);
#endif
	}
	return l + lamp(lamp_at_0, lamp_hue_0, at, n) + lamp(lamp_at_1, lamp_hue_1, at, n);
}
vec3 finished(vec3 light, float far) {
	return on_screen(mix(as_shown(film(light)), haze_color, smoothstep(haze.x, haze.x + haze.y, far)));
}
