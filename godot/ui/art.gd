# The game's drawings, as pictures of the size they are shown in. They are kept as SVG
# (made/drawings.gd, written from js/ by tools/godot-check/ui/art.mjs) and drawn when first asked for.
#   "item:sword" "kind:potionS" "slot:head" "skill:h:mend" "find:vein" "bld:forge" "hud:portrait-frame"
#   "icon:haste": a small painted one (icons/)
const Drawings := preload("res://ui/made/drawings.gd")

## How many of the phone's dots make one of the screen's points (set by screen.gd).
static var dots := 1.0
static var made := {}


## high: how high it will be shown, in points.
static func get_pic(name: String, high: float) -> Texture2D:
	if name.begins_with("icon:"):
		var file := "res://ui/icons/" + name.substr(5) + ".webp"
		return load(file) if ResourceLoader.exists(file) else null
	if Drawings.PAINTED.has(name):
		return painted(name, high)
	if not Drawings.NAMES.has(name):
		return null
	return draw(name, Drawings.SVG[Drawings.NAMES[name]], high)


static func has(name: String) -> bool:
	return Drawings.NAMES.has(name) or Drawings.PAINTED.has(name) or name.begins_with("icon:")


## A painted picture (icons/skills/, as PAINTED in js/skillart.js), brought to the size it is shown in as well. round: cut to a
## circle, for one that fills a round button.
static func painted(name: String, high: float, round := false) -> Texture2D:
	var tall := maxi(8, ceili(high * dots / 8.0) * 8)
	var key := name + ("@o" if round else "@") + str(tall)
	if not made.has(key):
		var from: Texture2D = load("res://ui/icons/skills/" + Drawings.PAINTED[name])
		var img := from.get_image()
		img.resize(tall, tall, Image.INTERPOLATE_LANCZOS)
		if round:
			var r := tall / 2.0
			for y in tall:
				for x in tall:
					var out := Vector2(x + 0.5 - r, y + 0.5 - r).length() - r + 1.0
					if out > 0:
						var c := img.get_pixel(x, y)
						c.a *= clampf(1.0 - out, 0, 1)
						img.set_pixel(x, y, c)
		made[key] = ImageTexture.create_from_image(img)
	return made[key]


## An item's picture: by its type, else its kind. it: { b, k } as in the rules.
static func item(it: Dictionary) -> String:
	var b: String = "item:" + str(it.get("b", ""))
	return b if Drawings.NAMES.has(b) else "kind:" + str(it.get("k", ""))


## Any SVG as a picture so high, kept under its name.
static func draw(name: String, svg: String, high: float) -> Texture2D:
	# (In steps, so that a row of nearly equal sizes shares one.)
	var tall := maxi(8, ceili(high * dots / 8.0) * 8)
	var key := name + "@" + str(tall)
	if made.has(key):
		return made[key]
	var img := Image.new()
	if img.load_svg_from_string(svg, tall / height_of(svg)) != OK:
		push_error("A drawing that cannot be read: " + name)
		return null
	if made.size() > 400:
		made.clear()
	made[key] = ImageTexture.create_from_image(img)
	return made[key]


static func height_of(svg: String) -> float:
	var head := svg.substr(0, svg.find(">"))
	for mark: String in [' height="', ' viewBox="']:
		var at := head.find(mark)
		if at >= 0:
			var said := head.substr(at + mark.length(), head.find('"', at + mark.length()) - at - mark.length())
			return float(said.split(" ")[-1])
	return 100.0
