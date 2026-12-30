// Anything solid or see-through (paint.gd says which of the pieces it has).
#include "res://scenes/paint/light.gdshaderinc"
uniform vec4 tint = vec4(1.0);
uniform vec4 over = vec4(1.0); // laid over all of a figure: struck, burning, fading
#ifdef PICTURE
#ifdef CRISP
uniform sampler2D picture : filter_linear_mipmap, repeat_enable;
#else
uniform sampler2D picture : filter_linear_mipmap_anisotropic, repeat_enable;
#endif
#ifdef DRIFTS
uniform vec2 drift; // how far the picture has moved
#endif
#endif
#ifdef JOINED
// Several things in one mesh (figure.gd): CUSTOM0 says of each corner its colour, and which picture it wears (0:
// none), 8 more if it is held in a hand.
uniform sampler2D picture_1 : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D picture_2 : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D picture_3 : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D picture_4 : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D picture_5 : filter_linear_mipmap_anisotropic, repeat_enable;
uniform float bare = 0.0; // 1: what they hold is put away
varying vec3 own;
varying flat float wears;
#endif
#ifdef CASTS
// It is also what the sun's camera sees (shade.gdshader).
const float DEEP = 70.0; // (as in light.gd)
varying float deep;
#endif
#ifdef PANES
uniform sampler2D panes : filter_linear_mipmap, repeat_enable;
uniform float alone = 0.0; // how bright the windows are of one that is not part of a crowd
varying flat float lit;
#endif
#ifdef GLOWS
uniform vec3 glow;
#endif
#ifdef WORN
uniform sampler2D worn : filter_linear_mipmap_anisotropic, repeat_disable;
uniform float worn_wide; // how much ground it lies over, round the middle of the town
#endif
#ifdef SKIN
uniform vec3 dye = vec3(1.0);
uniform float bone = 0.0;
#endif
#ifdef ROOFS
varying flat float house;
#endif
#ifdef HOLE
global uniform vec4 party_x; // where they stand, up to four
global uniform vec4 party_z;
#endif
#ifdef PICTURE
#ifdef CRISP
// Hard dots where the picture is larger than on file, soft where it is smaller (three.js can have both at once).
vec4 read(vec2 uv) {
	vec2 size = vec2(textureSize(picture, 0));
	vec2 x = dFdx(uv);
	vec2 y = dFdy(uv);
	vec2 p = uv * size;
	return textureGrad(picture, max(length(x * size), length(y * size)) < 1.0 ? (floor(p) + 0.5) / size : uv, x, y);
}
#else
#define read(uv) texture(picture, uv)
#endif
#endif
#ifdef MELTS
// A fallen monster falls apart, from the ground up, in flakes with a bright edge.
uniform float melt = 0.0; // how far: 0 whole, 1 gone
const vec3 EMBER = vec3(0.12, 0.75, 1.3);
float dice(vec3 p) {
	return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
float grain(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	vec2 o = vec2(0.0, 1.0);
	vec4 low = mix(vec4(dice(i), dice(i + o.xyx), dice(i + o.xxy), dice(i + o.xyy)), vec4(dice(i + o.yxx), dice(i + o.yyx), dice(i + o.yxy), dice(i + o.yyy)), f.x);
	vec2 flat_ = mix(low.xz, low.yw, f.y);
	return mix(flat_.x, flat_.y, f.z);
}
#endif
varying vec3 at;
varying vec3 up;
varying float far;
#ifdef GROUND
// A battle's flat ground fills the screen: its light is worked out at the corners of a fine grid, not at every dot.
uniform vec2 whole; // how large the place is: the grid moves along with the camera and is cut off there
uniform float outer = 0.0; // so far round it the ground goes on
varying vec3 spread;
varying vec3 cast;
varying float knows;
#endif

void vertex() {
#ifdef BESIDE
	UV.x = (UV.x + INSTANCE_CUSTOM.x) / BESIDE;
#endif
#ifdef JOINED
	own = CUSTOM0.rgb;
	wears = mod(CUSTOM0.a, 8.0);
	if (CUSTOM0.a > 7.5 && bare > 0.5) {
		VERTEX = vec3(0.0);
	}
#endif
#ifdef CASTS
	deep = -(MODELVIEW_MATRIX * vec4(VERTEX, 1.0)).z / DEEP;
#endif
	vec4 w = MODEL_MATRIX * vec4(VERTEX, 1.0);
#ifdef GROUND
	w.xz = clamp(w.xz, vec2(-outer), whole + outer);
	VERTEX = (inverse(MODEL_MATRIX) * w).xyz;
	UV = (w.xz + outer) / (whole + 2.0 * outer);
	spread = spread_on(w.xyz, vec3(0.0, 1.0, 0.0));
	cast = cast_on(w.xyz, vec3(0.0, 1.0, 0.0));
	knows = known(w.xyz);
#endif
	at = w.xyz;
	up = mat3(MODEL_MATRIX) * NORMAL;
	far = -(VIEW_MATRIX * w).z;
#ifdef PANES
	lit = INSTANCE_CUSTOM.x + alone;
#endif
#ifdef ROOFS
	vec2 stands = floor(MODEL_MATRIX[3].xz * 4.0 + 0.5);
	house = fract(sin(dot(mod(stands, 97.0), vec2(12.9898, 78.233))) * 437.58);
#endif
}

void fragment() {
#ifdef MELTS
	float left = 1.0;
	if (melt > 0.0) {
		left = grain(at * 15.0) * 0.72 + clamp(at.y, 0.0, 1.0) * 0.28 - melt * 1.12 + 0.1;
		if (left < 0.0) {
			discard;
		}
	}
#endif
#ifdef CASTS
	if ((CAMERA_VISIBLE_LAYERS & 5u) == 0u) {
		float a = floor(clamp(deep, 0.0, 0.99999) * 16777216.0);
		ALBEDO = on_screen(vec3(floor(a / 65536.0), mod(floor(a / 256.0), 256.0), mod(a, 256.0)) / 255.0);
#ifdef SEE_THROUGH
		ALPHA = 1.0;
#endif
	} else {
#endif
#ifdef HOLE
	// A wall in front never hides the party: it opens where it stands between the camera and a champion, an oval round
	// each. What stands beside them stays whole. (Its rim thins out in uneven dots.)
	vec4 before = step(party_z - 0.2, vec4(at.z));
	if (at.y > 0.08 && before != vec4(0.0)) {
		vec3 eye = CAMERA_POSITION_WORLD;
		vec4 k = (party_z - eye.z) / (at.z - eye.z); // (what it hides, on the upright plane each of them stands in)
		vec4 x = (mix(vec4(eye.x), vec4(at.x), k) - party_x) / 0.62;
		vec4 y = (mix(vec4(eye.y), vec4(at.y), k) - 0.5) / 1.3;
		vec4 r = mix(vec4(9.0), x * x + y * y, before);
		if (min(min(r.x, r.y), min(r.z, r.w)) < 0.55 + 0.45 * fract(52.9829189 * fract(dot(floor(FRAGCOORD.xy), vec2(0.06711056, 0.00583715))))) {
			discard;
		}
	}
#endif
	vec4 c = tint;
#ifdef PICTURE
#ifdef DRIFTS
	vec4 p = read(UV + drift);
#else
	vec4 p = read(UV);
#endif
#ifdef CUT
	if (p.a < CUT) {
		discard;
	}
#endif
#ifdef SKIN
	if (bone > 0.5) {
		p.rgb = min(dot(p.rgb, vec3(1.0 / 3.0)) * vec3(0.9, 0.85, 0.7) + vec3(0.2745, 0.2431, 0.1882), 1.0);
	}
	p.rgb = min(p.rgb * dye, 1.0);
#endif
	c *= vec4(as_light(p.rgb), p.a);
#endif
#ifdef JOINED
	c.rgb *= own;
	vec2 x = dFdx(UV);
	vec2 y = dFdy(UV);
	if (wears > 4.5) {
		c.rgb *= as_light(textureGrad(picture_5, UV, x, y).rgb);
	} else if (wears > 3.5) {
		c.rgb *= as_light(textureGrad(picture_4, UV, x, y).rgb);
	} else if (wears > 2.5) {
		c.rgb *= as_light(textureGrad(picture_3, UV, x, y).rgb);
	} else if (wears > 1.5) {
		c.rgb *= as_light(textureGrad(picture_2, UV, x, y).rgb);
	} else if (wears > 0.5) {
		c.rgb *= as_light(textureGrad(picture_1, UV, x, y).rgb);
	}
#endif
#ifdef CORNERS
	c *= COLOR;
#endif
	c *= over;
#ifdef PLAIN
	vec3 light = c.rgb;
#else
	vec3 n = normalize(up);
#ifdef BOTH_SIDES
	n = FRONT_FACING ? n : -n;
#endif
#ifdef ROOFS
	// Clay, old clay, slate, thatch, moss, oak shingle (js/square3droofs.js): what slopes to the sky takes the
	// house's colour, by where it stands, and keeps its own light and dark.
	float slope = smoothstep(0.32, 0.45, n.y) * (1.0 - smoothstep(0.93, 0.98, n.y));
	float pick = floor(clamp(house, 0.0, 0.999) * 6.0);
	vec3 tile = pick < 0.5 ? vec3(0.215, 0.11, 0.075) : pick < 1.5 ? vec3(0.165, 0.098, 0.078) : pick < 2.5 ? vec3(0.105, 0.124, 0.145) : pick < 3.5 ? vec3(0.19, 0.15, 0.095) : pick < 4.5 ? vec3(0.115, 0.125, 0.08) : vec3(0.14, 0.115, 0.095);
	c.rgb = mix(c.rgb, tile * (0.35 + 9.0 * dot(c.rgb, vec3(0.3, 0.6, 0.1))), slope * 0.85);
#endif
#ifdef GROUND
	vec3 light = c.rgb / PI * (spread + (cast.r > 0.001 ? cast * sunlit(at, n) : vec3(0.0)));
#else
	vec3 falls = light_on(at, n);
	vec3 light = c.rgb / PI * falls;
#endif
#ifdef PANES
	light += as_light(texture(panes, UV).rgb) * lit;
#endif
#ifdef GLOWS
	light += glow;
#endif
#endif
#ifdef MELTS
	light += EMBER * smoothstep(0.1, 0.0, left) * step(0.0001, melt);
#endif
#ifdef RAW
	vec3 shown = as_shown(clamp(light, 0.0, 1.0));
#else
	vec3 shown = finished(light, far);
#endif
#ifdef WORN
	vec4 wear = texture(worn, at.xz / worn_wide + 0.5);
	if (wear.a > 0.0) {
		shown = mix(shown, finished(as_light(wear.rgb) / PI * falls, far), wear.a);
	}
#endif
#ifdef FOGGED
#ifdef GROUND
	shown *= knows;
#else
	shown *= known(at);
#endif
#endif
	ALBEDO = on_screen(shown);
#ifdef SEE_THROUGH
	ALPHA = c.a;
#endif
#ifdef CASTS
	}
#endif
}
