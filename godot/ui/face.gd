# A champion's drawn face, as js/flatface.js draws it where there is no 3D: their own hair, skin, shirt
# and role's garb. What they chose under Appearance shows; the rest comes from their name, so a
# champion always looks the same. c: { name, role, cls, hero, col, look } as in the rules.
const Art := preload("res://ui/art.gd")
const Iron := preload("res://ui/look/iron.gd")

const HEX := {
	hair = ["", "#39201a", "#77402d", "#c85927", "#f5bd68", "#e7e6e2", "#22203e", "#c66080"],
	dye = ["", "#17c8bf", "#467bff", "#ad63e3", "#e93354", "#50ab57", "#ffc549", "#fff1d7"],
	trim = ["", "#ffce60", "#d9e5fe", "#ef815f", "#6edcaf", "#78baff", "#cf9afe", "#343048"],
	skin = ["", "#cd9677", "#965f49", "#633b32", "#ffcfac"],
}
const CHOICES := {cut = 7, face = 4, build = 4, frame = 3, hair = 8, dye = 8, skin = 5, trim = 8, hideHead = 2}
const SKIN := ["#e6b18c", "#d79c76", "#f0c6a6", "#c48a66"]
const EYES := ["#5b3a22", "#3f6f8f", "#4c7a45", "#6b5a8a", "#2c2622"]
const HAIR := ["#3b2a1e", "#5e3d22", "#1f1a17", "#a87d43", "#7a3318", "#8a8478"]
const CUTS := [[], ["even", ""], ["swept", ""], ["peak", "knot"], ["parted", "braids"], ["", "crest"], ["", ""]]
const WOMEN := [["parted", "long"], ["fringe", "bob"], ["swept", "long"], ["peak", "knot"], ["swept", "tail"], ["fringe", "long"], ["parted", "bob"]]
const MEN := [["even", ""], ["swept", ""], ["parted", "bob"], ["peak", ""], ["fringe", ""], ["even", "curls"], ["peak", "tail"]]
const BEARDS := ["", "stubble", "chin", "lip", "full"]
const TANKS := ["full", "chin", "full", "stubble"]
const ROLE := {tank = "#5b7fb8", healer = "#3fa86a", damage = "#c4553c", enhancer = "#d9a43a", sabotager = "#8a5bb8"}


static func look(c: Dictionary, k: String) -> int:
	var l: Variant = c.get("look")
	if not l is Dictionary or not l.has(k):
		return 0
	var n := int(l[k])
	return n if n >= 0 and n < CHOICES[k] else 0


static func colour(c: Dictionary, k: String) -> String:
	return HEX[k][look(c, k)]


static func by_name(name: String) -> int:
	var h := 0
	for i in name.length():
		h = (h * 31 + name.unicode_at(i)) & 0xFFFFFFFF
	return h


# Another number from the same name for each thing it decides (n), so they do not go together.
static func from(name: String, n: int, list: Array) -> Variant:
	var h := 2166136261 ^ n
	for i in name.length():
		h = ((h ^ name.unicode_at(i)) * 16777619) & 0xFFFFFFFF
	h ^= h >> 15
	return list[h % list.size()]


static func tone(hex: String, k: float) -> String:
	var out := "#"
	for i in 3:
		var v := hex.substr(1 + i * 2, 2).hex_to_int()
		out += "%02x" % int(floorf(v + ((255 if k > 0 else 0) - v) * absf(k) + 0.5))
	return out


# A path with its numbers filled in: {} takes the next.
static func at(d: String, n: Array) -> String:
	var parts := d.split("{}")
	var out := parts[0]
	for i in n.size():
		out += String.num(n[i], 2) + parts[i + 1]
	return out


static func shape(d: String, fill: String, more := "") -> String:
	return '<path d="%s" fill="%s" %s/>' % [d, fill, more]


static func dot(x: float, y: float, r: float, fill: String, more := "") -> String:
	return at('<circle cx="{}" cy="{}" r="{}"', [x, y, r]) + ' fill="%s" %s/>' % [fill, more]


static func line(d: String, col: String, w: float) -> String:
	return shape(d, "none", 'stroke="%s" stroke-width="%s" stroke-linecap="round"' % [col, String.num(w, 2)])


static func hairline(kind: String, l: float, r: float) -> String:
	match kind:
		"even":
			return at("C{} 33 {} 33 {} 43", [r - 4, l + 4, l + 3])
		"swept":
			return at("C{} 37 {} 40 {} 31C{} 37 {} 38 {} 43", [r - 5, l + 17, l + 10, l + 8, l + 4, l + 3])
		"parted":
			return at("C{} 40 55 38 50 29C45 38 {} 40 {} 43", [r - 4, l + 4, l + 3])
		"fringe":
			return at("C{} 41 {} 42 59 42L55 38 50 42 45 38 41 42 {} 41 {} 43", [r - 4, r - 7, l + 5, l + 3])
	return at("C{} 31 55 32 50 37C45 32 {} 31 {} 43", [r - 4, l + 4, l + 3])


## The drawing itself, 100 wide and 150 tall: the head round (50, 48), the chest below.
static func bust(c: Dictionary) -> String:
	var name: String = c.name
	var role: String = c.role
	var cls: String = str(c.get("cls", "")) if c.get("cls") else ""
	var kind := cls if cls else role
	var own := CHOICES.keys().all(func(k: String) -> bool: return k == "build" or not look(c, k))
	var frame := look(c, "frame")
	var female: bool = frame == 2 or (frame == 0 and (role == "healer" or by_name(name) & 1))
	var woman: bool = false if own and role == "tank" else ((own and cls == "Mage") or female)
	var elf := role == "healer"
	var picked := func(k: String, other: String) -> String: return colour(c, k) if colour(c, k) else other
	var skin: String = picked.call("skin", from(name, 1, SKIN))
	var dark := tone(skin, -0.28)
	var hair: String = picked.call("hair", "#ffdf8c" if elf and not frame else HAIR[(by_name(name) >> 1) % HAIR.size()])
	var shine := tone(hair, 0.22)
	var cloth: String = picked.call("dye", c.col if c.get("hero") and c.get("col") else ROLE.get(role, "#8a7458"))
	var trim: String = picked.call("trim", "#e8b94f")
	var jaw: Array = [[16.5, 10, 71], [18, 15, 70], [15.5, 4, 74], [18.5, 18, 71]][look(c, "face")]
	var j: float = jaw[1]
	var chin: float = jaw[2]
	var w: float = jaw[0] - (1 if woman else 0)
	var sh: float = [36, 31, 41, 44][look(c, "build")] - (5 if woman else 0) + (4 if role == "tank" else 0)
	var l := 50 - w - 1.5
	var r := 50 + w + 1.5
	var cut := look(c, "cut")
	var style: Array = CUTS[cut] if cut else from(name, 2, WOMEN if woman else MEN)
	var edge: String = style[0]
	var extra: String = style[1]
	var beard: String = "" if woman or elf else from(name, 3, TANKS if own and role == "tank" else BEARDS)
	var locks := 'stroke="%s" stroke-width=".8"' % shine
	var o := ""
	# Behind the head.
	match extra:
		"long":
			o += shape(at("M{} 36C{} 60 {} 82 {} 98H{}C{} 82 {} 60 {} 36Z", [l, l - 9, l - 5, l - 7, r + 7, r + 5, r + 9, r]), tone(hair, -0.2), locks)
		"bob":
			o += shape(at("M{} 34C{} 50 {} 64 {} 71H{}C{} 64 {} 50 {} 34Z", [l, l - 8, l - 6, l - 2, r + 2, r + 6, r + 8, r]), tone(hair, -0.2), locks)
		"tail":
			o += shape(at("M{} 28C{} 34 {} 66 {} 88C{} 74 {} 54 {} 44Z", [r - 6, r + 14, r + 12, r + 7, r + 1, r + 3, r - 4]), hair, locks)
		"knot":
			o += dot(50, 20.5, 7.5, hair, locks)
	# Neck, shoulders and shirt.
	o += shape("M42 62H58V84H42Z", dark)
	o += shape(
		at(
			"M{} 150C{} 104 {} 90 {} 86L42 80Q50 90 58 80L{} 86C{} 90 {} 104 {} 150Z",
			[50 - sh, 50 - sh, 52 - sh, 64 - sh, 36 + sh, 48 + sh, 50 + sh, 50 + sh]
		),
		cloth
	)
	o += shape("M50 88L58 80 63 82 51 104 37 82 42 80Z", tone(cloth, -0.35))
	o += line(at("M50 104V150M{} 104V150M{} 104V150", [63 - sh, 37 + sh]), tone(cloth, -0.3), 1.4)
	o += garb(kind, role, sh, cloth, trim)
	# Ears (an elf's are long) and the face.
	for s: int in [-1, 1]:
		if elf:
			o += shape(at("M{} 44L{} 36 {} 57Z", [50 + s * (w - 1), 50 + s * (w + 15), 50 + s * (w - 1)]), skin)
		else:
			o += at('<ellipse cx="{}" cy="50" rx="2.6" ry="4.4"', [50 + s * (w + 0.5)]) + ' fill="%s"/>' % dark
	o += shape(
		at(
			"M{} 42C{} 20 {} 20 {} 42V52C{} 61 {} {} 50 {}C{} {} {} 61 {} 52Z",
			[50 - w, 50 - w, 50 + w, 50 + w, 50 + w, 50 + j, chin, chin, 50 - j, chin, 50 - w, 50 - w]
		),
		skin
	)
	if beard == "full":
		o += shape(
			at(
				"M{} 50C{} 62 {} {} 50 {}C{} {} {} 62 {} 50C{} 58 58 57 50 58C42 57 {} 58 {} 50Z",
				[50 - w, 50 - w, 49 - j, chin + 4, chin + 5, 51 + j, chin + 4, 50 + w, 50 + w, 47 + w, 53 - w, 50 - w]
			),
			hair,
			locks
		)
	if beard == "chin":
		o += shape(at("M44 65C46 63 54 63 56 65L54 {}H46Z", [chin + 4]), hair)
	if beard == "lip" or beard == "chin":
		o += shape("M42 61Q50 55 58 61Q50 59 42 61Z", hair)
	if beard == "stubble":
		o += shape(at("M36 58Q50 62 64 58L57 {}H43Z", [chin - 1]), hair, 'opacity=".25"')
	# Eyes, brows, nose and mouth.
	var iris: String = from(name, 4, EYES)
	var brow := tone(hair, -0.4 if hair == "#ffdf8c" else -0.15)
	for s: int in [-1, 1]:
		o += at('<ellipse cx="{}" cy="50" rx="3.4" ry="{}" fill="#fbf5ec"/>', [50 + s * 7, 2.6 if woman else 2.1])
		o += dot(50 + s * 7, 50, 1.9, iris)
		o += line(at("M{} 49Q{} 46 {} 49", [50 + s * 3.4, 50 + s * 7, 50 + s * 11]), "#2b1c16", 1.5 if woman else 0.9)
		o += line(at("M{} 45Q{} {} {} 45", [50 + s * 3.4, 50 + s * 8, 41 if woman else 42.5, 50 + s * 11.5]), brow, 1.3 if woman else 2.1)
	o += line("M50 51L48.6 57H51", dark, 1.2)
	o += line("M46.5 63Q50 65.5 53.5 63" if woman else "M46 63Q50 64.4 54 63", "#a8433f" if woman else tone(skin, -0.5), 2.0 if woman else 1.4)
	if role == "sabotager":
		o += shape(at("M{} 54Q50 58 {} 54L{} 64 50 {} {} 64Z", [50 - w, 50 + w, 46 + w, chin + 4, 54 - w]), tone(cloth, -0.35))
	# The hair on top.
	if edge:
		o += shape(at("M{} 52C{} 13 {} 13 {} 52L{} 43", [l, l - 4, r + 4, r, r - 3]) + hairline(edge, l, r) + "Z", hair, locks)
	else:
		o += shape(at("M{} 42C{} 20 {} 20 {} 42Q50 26 {} 42Z", [50 - w, 50 - w, 50 + w, 50 + w, 50 - w]), hair, 'opacity=".3"')
	if extra == "crest":
		o += shape("M43 38C36 6 64 6 57 38Q50 32 43 38Z", hair, locks)
	if extra == "curls":
		for i in 7:
			var a := PI * (1 + i / 6.0)
			o += dot(50 + cos(a) * w, 40 + sin(a) * 15, 5.5, hair, locks)
	if extra == "braids":
		for s: int in [-1, 1]:
			for i in 6:
				o += dot(50 + s * (w + 2.5), 54 + i * 7, 4.6 - i * 0.3, hair, locks)
	# On their brow: a healer's circlet, an enhancer's golden band.
	if elf or role == "enhancer":
		o += line(at("M{} 40Q50 34 {} 40", [50 - w, 50 + w]), trim, 1.5 if elf else 2.8)
		o += dot(50, 37, 2.4, "#3fd08a" if elf else "#fff1b8", 'stroke="%s"' % trim)
	return o


# What they wear on their shoulders, by class or role.
static func garb(kind: String, role: String, sh: float, cloth: String, trim: String) -> String:
	var edge := 'stroke="%s" stroke-width="1.6"' % trim
	var cape := at(
		"M42 79Q50 90 58 79L{} 92Q{} 106 {} 108Q50 118 {} 108Q{} 106 {} 92Z", [47 + sh, 46 + sh, 42 + sh, 58 - sh, 54 - sh, 53 - sh]
	)
	var o := ""
	if role == "tank" or kind == "Brawler":
		for s: int in [-1, 1]:
			o += shape(
				at("M{} 84Q{} 78 {} 106Q{} 100 {} 84Z", [50 + s * (sh - 18), 50 + s * (sh + 3), 50 + s * (sh + 4), 50 + s * (sh - 10), 50 + s * (sh - 18)]),
				"#93a5b5" if role == "tank" else "#7a4b2c",
				edge
			)
		return o
	if role == "healer":
		return shape(cape, tone(cloth, 0.75), edge) + dot(50, 99, 3, cloth, edge)
	if kind == "Mage":
		for s: int in [-1, 1]:
			o += shape(at("M{} 92L{} 66 {} 90Z", [50 + s * 6, 50 + s * 20, 50 + s * 24]), tone(cloth, -0.45), edge)
		return o + dot(50, 96, 3.4, trim)
	if kind == "Archer":
		return shape(cape, "#5f6b3c", edge) + line(at("M{} 92L{} 148", [58 - sh, 38 + sh]), "#4a2f1c", 5)
	if role == "enhancer":
		return shape(cape, tone(cloth, 0.35), edge)
	return shape("M37 78Q50 92 63 78L66 90Q50 104 34 90Z", tone(cloth, -0.45), edge)


static func key(c: Dictionary) -> String:
	return "|".join([c.name, c.role, str(c.get("cls", "")), str(c.get("col", "")) if c.get("hero") else "", str(c.get("look", ""))])


## Close up for a round or square frame, so many points high.
static func close(c: Dictionary, high: float) -> Texture2D:
	var svg := (
		'<svg xmlns="http://www.w3.org/2000/svg" width="66" height="66" viewBox="17 13 66 66"><path d="M0 0H100V100H0Z" fill="%s"/>%s</svg>'
		% [tone(ROLE.get(c.role, "#8a7458"), -0.45), bust(c)]
	)
	return Art.draw("face|" + key(c), svg, high)


## With their chest, for a card or a page.
static func tall(c: Dictionary, high: float) -> Texture2D:
	return Art.draw("bust|" + key(c), '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="150" viewBox="0 0 100 150">%s</svg>' % bust(c), high)
