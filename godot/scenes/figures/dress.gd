## What a champion wears and holds, over the usual body: the class's emblem, armour, hair, weapons
## (js/regalia.js and js/atelier.js), all one mesh. Who has what is the rules' business: this only draws it.
class_name Dress

const Tables := preload("res://rules/core/tables.gd")
const HUES := {
	hair = [0, 0x39201a, 0x77402d, 0xc85927, 0xf5bd68, 0xe7e6e2, 0x22203e, 0xc66080],
	dye = [0, 0x17c8bf, 0x467bff, 0xad63e3, 0xe93354, 0x50ab57, 0xffc549, 0xfff1d7],
	trim = [0, 0xffce60, 0xd9e5fe, 0xef815f, 0x6edcaf, 0x78baff, 0xcf9afe, 0x343048],
	skin = [0, 0xcd9677, 0x965f49, 0x633b32, 0xffcfac],
}
const ACCENT := {
	healer = 0x238864,
	tank = 0x7ea6d4,
	Mage = 0x6fcffa,
	Necromancer = 0xbda2ff,
	Archer = 0x92c579,
	Assassin = 0xbf4264,
	Brawler = 0xdc8e50,
	sabotager = 0xef6856,
}
## Weapons of the champions' own with a model of this game's own: lines like those of GEAR3D. (Its middle, foot and height
## are measured: own_arms.gd.)
const OURS := {
	sword = {on = "hand", like = "sword", pack = "steel-longsword", tall = 1.12, grip = [0, 0.105], turn = 1},
}
static var _known := {}
var ends := {}  ## how far what is made here for a hand (main or off) reaches, in that hand's measure
const STEEL := 0x8faac2
const OAK := 0x8a4624
## Weapons drawn with a piece of the kit: which, and how large.
const HELD := {
	sword = ["p_Sword_Bronze", 1.03],
	dagger = ["p_Sword_Bronze", 0.64],
	greatsword = ["p_Sword_Bronze", 1.15],
	axe = ["p_Axe_Bronze", 0.8],
	greataxe = ["p_Axe_Bronze", 1.15],
	halberd = ["p_Axe_Bronze", 1.3],
	shield = ["p_Shield_Wooden", 1.0],
	buckler = ["p_Shield_Wooden", 0.75],
}

var out := Shapes.new()
var who: Dictionary
var band := false  # in a battle their weapon wears a stone
var _skin: Skin
var _k := 1.0
var _hold := Basis.IDENTITY  # how a held thing lies in the hand
var _at := Transform3D.IDENTITY


static func choice(c: Dictionary, what: String) -> int:
	var look: Variant = c.get("look")
	return int(look.get(what, 0)) if look else 0


static func hue(c: Dictionary, what: String) -> int:
	return HUES[what][choice(c, what)]


static func worn(c: Dictionary, slot: String) -> Dictionary:
	var i: Variant = c.eq.get(slot) if c.get("eq") else null
	return i if i else {}


# What it is, by its type or, from before there were types, its kind.
static func _kind(i: Dictionary) -> String:
	return "" if i.is_empty() else String(i.b if i.get("b") else i.k)


## What is drawn for the thing in a slot: the usual piece for gear of the goblins (GEAR3D in js/gearmodels.js).
static func item(c: Dictionary, slot: String) -> String:
	var kind := _kind(worn(c, slot))
	var like: String = _models().get(kind, {}).get("like", kind)
	return "shield" if not HELD.has(like) and worn(c, slot).get("k") == "shield" else like


static func _models() -> Dictionary:
	if _known.is_empty():
		_known = Tables.of("gearmodels").GEAR3D.merged(OURS)
	return _known


## The model of its own that the thing in a slot has (a line of GEAR3D), or {}.
static func own(c: Dictionary, slot: String) -> Dictionary:
	var line: Dictionary = _models().get(_kind(worn(c, slot)), {})
	return line if line.get("pack") else {}


## All that shows of what c wears: another key, another figure (outfitKey in js/regalia.js).
static func key(c: Dictionary) -> String:
	var out := String(c.cls if c.get("cls") else c.role)
	for slot: String in ["main", "off", "head", "chest", "shoulder", "boots", "gloves", "necklace"]:
		var i := worn(c, slot)
		if i.is_empty():
			out += "|"
		else:
			var saga: Variant = i.get("saga")
			out += "|%s:%s:%s" % [_kind(i), i.get("g"), saga.get("title") if saga else ""]
	return out


## k: how large the hand's own measure is; hold: how a held thing is turned in it.
func _init(c: Dictionary, skin: Skin, k := 1.0, hold := Basis(Vector3.RIGHT, PI / 2)) -> void:
	who = c
	_skin = skin
	_k = k
	_hold = hold


func _on(bone: String, held := false) -> bool:
	for i in _skin.get_bind_count():
		if _skin.get_bind_name(i) == bone:
			out.bone = i
			var turn := (_hold if held else Basis.IDENTITY) * Basis.from_scale(Vector3.ONE * _k)
			out.bind = _skin.get_bind_pose(i).affine_inverse() * Transform3D(turn, Vector3(0, 0.09 * _k if held else 0.0, 0))
			_at = Transform3D.IDENTITY
			return true
	return false


func _piece(shape: Array, color: int, x: float, y: float, z: float, rz := 0.0, scaled := Vector3.ONE) -> void:
	out.add(shape, Shapes.hue(color), _at * Shapes.put(x, y, z, rz, scaled))


func _bar(w: float, h: float, d: float, color: int, x: float, y: float, z: float, rz := 0.0) -> void:
	_piece(Shapes.box(w, h, d), color, x, y, z, rz)


func _gem(r: float, color: int, x: float, y: float, z: float) -> void:
	_piece(Shapes.ball(r, 7, 5), color, x, y, z)


func _role() -> String:
	return who.cls if who.get("cls") else who.role


func gold() -> int:
	return hue(who, "trim") if hue(who, "trim") else 0xffcd65


func hold(slot: String, bone: String) -> void:
	var key := item(who, slot)
	if not key or own(who, slot) or not _on(bone, true):
		return
	var trim := gold() if _titled(slot) else STEEL
	var role := _role()
	var first := out.size()
	if key.contains("bow"):
		var long := 0.72 if key == "longbow" else (0.35 if key.contains("cross") else 0.55)
		_at = Transform3D(Basis(Vector3.RIGHT, -0.84), Vector3.ZERO)
		for s: int in [-1, 1]:
			_bar(0.043, long * 0.62, 0.04, OAK, -0.036, s * long * 0.3, 0, s * 0.2)
			_bar(0.036, long * 0.49, 0.035, gold(), -0.15, s * long * 0.8, 0, s * 0.72)
			if role == "Archer":
				_bar(0.056, 0.12, 0.053, 0x77ba72, -0.067, s * long * 0.55, 0, s * 0.46)
		_bar(0.008, long * 2, 0.008, STEEL, -0.23, 0, 0)
		_at = Transform3D.IDENTITY
		if key.contains("cross"):
			_bar(0.65, 0.07, 0.07, OAK, -0.06, 0, 0)
	elif key.contains("staff") or key in ["wand", "spear"]:
		_staff(key, 0.44 if key == "wand" else 0.93, trim, role)
	elif key == "knuckles":
		_bar(0.18, 0.07, 0.09, trim, 0, 0.05, 0)
		for x: float in [-0.065, 0.0, 0.065]:
			_gem(0.035, 0xe28a40, x, 0.092, 0)
	elif key in ["mace", "warhammer"]:
		_bar(0.045, 0.76, 0.045, OAK, 0, 0.18, 0)
		if key == "warhammer":
			_bar(0.35, 0.18, 0.17, trim, 0, 0.54, 0)
		else:
			_gem(0.123, trim, 0, 0.54, 0)
			if role == "healer":
				_piece(Shapes.tube(0.129, 0.129, 0.055, 8), gold(), 0, 0.54, 0)
				_gem(0.076, 0x54e1ac, 0, 0.665, 0)
	elif key == "sickle":
		_bar(0.05, 0.42, 0.05, OAK, 0, 0.1, 0)
		_piece(Shapes.hoop(0.15, 0.038, 4, 9, PI * 1.25), trim, -0.13, 0.32, 0, -0.3)
	if key in ["sickle", "dagger", "sword"]:
		_gem(0.057, {tank = 0x5cacf1, sabotager = 0xdb657a}.get(role, 0xb784c8), 0, -0.138, 0)
		_bar(0.078, 0.036, 0.078, gold(), 0, -0.093, 0)
	if not key.contains("bow"):
		var back := _skin.get_bind_pose(out.bone)
		for i in range(first, out.size()):
			var p := back * out.spots[i]
			if p.length() > ends.get(slot, Vector3.ZERO).length():
				ends[slot] = p
	if slot == "main" and band:
		_band()


func _titled(slot: String) -> bool:
	var saga: Variant = worn(who, slot).get("saga")
	return saga != null and Fray.yes(saga.get("title"))


# A brass band with a stone in the colour of the weapon's quality (d3Adorn in js/delve3dpaint.js).
func _band() -> void:
	var g: Variant = worn(who, "main").get("g")
	var stone: String = "#ffba39" if _titled("main") else Tables.GRADE[g if g else "common"].col
	_piece(Shapes.tube(0.063, 0.063, 0.11, 8), 0xdab770, 0, 0.125, 0)
	out.add(Shapes.ball(0.049, 6, 4), Pen.hue(stone).srgb_to_linear(), _at * Shapes.put(0, 0.125, 0.054))


## The band alone, for a weapon with a model of its own that lies so (at) in the hand.
func band_at(bone: String, at: Transform3D) -> void:
	if _on(bone):
		out.bind = out.bind * Transform3D(Basis.from_scale(Vector3.ONE / _k), Vector3.ZERO) * at
		_band()


func _staff(key: String, h: float, trim: int, role: String) -> void:
	_bar(0.042, h * 1.5, 0.042, OAK, 0, h * 0.2, 0)
	_bar(0.075, 0.1, 0.075, gold(), 0, h * 0.9, 0)
	if key == "spear":
		_piece(Shapes.cone(0.065, 0.32, 5), trim, 0, h + 0.1, 0)
		return
	var focus: int = {enhancer = 0xffc657, Necromancer = 0x95e3ad}.get(role, 0x8ef2ff)
	_gem(0.1, focus, 0, h + 0.05, 0)
	if role == "Necromancer":
		for s: int in [-1, 1]:
			_piece(Shapes.cone(0.055, 0.29, 6), 0xe0d2ae, s * 0.155, h + 0.09, 0, -s * 0.36)
	elif role in ["Mage", "enhancer"]:
		_bar(0.195, 0.195, 0.018, gold(), 0, h + 0.05, -0.025, 0.785)
		_gem(0.041, focus, 0, h + 0.225, 0)
	_piece(Shapes.hoop(0.132, 0.019, 4, 10), gold(), 0, h + 0.05, 0)


## All a champion with the usual body wears. (Townspeople are plain: nothing.)
func wear() -> void:
	if not who.get("plain"):
		_clothes()
	var cut := choice(who, "cut")
	if cut and cut != 6 and _on("Head"):
		_haircut(cut, Shapes.hue(hue(who, "hair") if hue(who, "hair") else 0x5c3526))


func _clothes() -> void:
	var role := _role()
	var eq: Dictionary = who.eq if who.get("eq") else {}
	var chest := item(who, "chest")
	var bare := chest in ["", "cloth_shirt"]
	var elf := role == "healer" and not choice(who, "frame")
	var trim := gold()
	if elf:
		for side: String in ["l", "r"]:
			_on("thigh_" + side)
			_piece(Shapes.tube(0.106, 0.148, 0.439, 10), hue(who, "dye") if hue(who, "dye") else 0xfff6db, 0, 0.207, 0)
			_piece(Shapes.tube(0.148, 0.152, 0.036, 10), 0x187b5d, 0, 0.409, 0)
			_piece(Shapes.tube(0.153, 0.153, 0.012, 10), trim, 0, 0.431, 0)
	# (heavy, medium or light, from the rules' table)
	var weight: Variant = Tables.BASES.get(chest, {}).get("wt")
	var col: int = {heavy = 0x617d9c, medium = 0x844930}.get(weight, 0x36567c)
	var edge := trim if not bare and eq.chest.get("g") == "legendary" else 0xc6c0a3
	var accent: int = ACCENT.get(role, trim)
	_on("spine_03")
	if not bare:
		_piece(Shapes.tube(0.255, 0.183, 0.34, 8), col, 0, -0.03, 0, 0, Vector3(1, 1, 0.69))
		_piece(Shapes.tube(0.21, 0.21, 0.036, 8), edge, 0, -0.15, 0, 0, Vector3(1, 1, 0.73))
	_piece(Shapes.tube(0.122, 0.235, 0.102, 9), accent, 0, 0.135, 0, 0, Vector3(1, 1, 0.76))
	_piece(Shapes.tube(0.228, 0.241, 0.019, 9), trim, 0, 0.086, 0, 0, Vector3(1, 1, 0.76))
	_gem(0.032, trim, 0, 0.09, 0.18)
	if bare:
		_bar(0.112, 0.27, 0.022, col, 0, -0.034, 0.148)
		_bar(0.084, 0.255, 0.022, accent, 0, -0.028, 0.156)
		_bar(0.041, 0.041, 0.023, trim, 0, -0.088, 0.169, 0.785)
	if item(who, "necklace") == "teeth" and not own(who, "necklace"):
		for i: int in [-2, -1, 0, 1, 2]:
			_piece(Shapes.cone(0.02, 0.075, 5), 0xefe6cc, 0.055 * i, 0.03 + 0.012 * i * i, 0.2 - 0.012 * i * i, PI)
	if not own(who, "shoulder") and (eq.get("shoulder") or role in ["tank", "Brawler"]):
		for i: int in [-1, 1]:
			_gem(0.111, STEEL if eq.get("shoulder") else col, 0.215 * i, 0.13, -0.025)
			_piece(Shapes.tube(0.107, 0.115, 0.022, 8), trim, 0.215 * i, 0.105, -0.025, -0.2 * i)
	if role == "Archer":
		_piece(Shapes.tube(0.073, 0.05, 0.48, 7), OAK, 0, 0.05, -0.19, -0.54)
		for i: int in [-1, 0, 1]:
			_bar(0.013, 0.21, 0.013, edge, 0.17 + i * 0.04, 0.35, -0.19, -0.54)
	elif role == "healer":
		_bar(0.04, 0.14, 0.025, 0xffffff, 0, 0.015, 0.195)
		_bar(0.12, 0.04, 0.025, 0xffffff, 0, 0.025, 0.195)
	elif role in ["Assassin", "sabotager"]:
		_bar(0.08, 0.47, 0.04, OAK, 0, 0, 0.14, -0.88)
	elif role not in ["tank", "Brawler"]:
		for i: int in [-1, 1]:
			_piece(Shapes.cone(0.062, 0.22, 5), accent, i * 0.192, 0.2, 0, -i * 0.35)
	for side: String in ["l", "r"]:
		if item(who, "boots") not in ["", "basic_shoes"] and _on("calf_" + side):
			_piece(Shapes.tube(0.079, 0.064, 0.21, 7), col, 0, 0.29, 0)
			_piece(Shapes.tube(0.084, 0.082, 0.034, 7), edge, 0, 0.19, 0)
		if item(who, "gloves") not in ["", "basic_gloves"] and _on("hand_" + side):
			_gem(0.084, edge, 0, 0.052, 0)
	_on("Head")
	if elf:
		_elf(trim)
	if not choice(who, "hideHead") and not own(who, "head"):
		_hat(role, accent, trim)


func _elf(trim: int) -> void:
	for s: int in [-1, 1]:
		var skin := hue(who, "skin") if hue(who, "skin") else 0xeeb58c
		out.add(
			Shapes.cone(0.035, 0.155, 6),
			Shapes.hue(skin),
			Shapes.put(0.139 * s, 0.096, 0, -s * 1.08, Vector3(1, 1, 0.5))
		)
		_gem(0.015, trim, 0.116 * s, 0.045, 0.016)
		if not choice(who, "cut"):
			var hair := hue(who, "hair") if hue(who, "hair") else 0xffdb86
			_piece(Shapes.ball(1, 8, 7), hair, 0.083 * s, -0.014, -0.09, -s * 0.09, Vector3(0.058, 0.225, 0.055))
	_piece(Shapes.tube(0.113, 0.115, 0.018, 12), trim, 0, 0.154, 0)
	_gem(0.023, 0x2ec396, 0, 0.152, 0.114)


func _hat(role: String, accent: int, trim: int) -> void:
	var head := item(who, "head")
	if head and head != "wizard_hat":
		var helm: int = {leather_cap = OAK, chain_coif = 0x596577}.get(head, STEEL)
		_piece(Shapes.ball(0.16, 10, 6, 1.54), helm, 0, 0.162, 0)
		_piece(Shapes.tube(0.165, 0.165, 0.024, 10), trim, 0, 0.164, 0)
		if head == "great_helm":
			_bar(0.032, 0.094, 0.025, trim, 0, 0.126, 0.158)
			_bar(0.05, 0.076, 0.22, 0xb33935, 0, 0.326, 0)
	elif role == "Mage" or head == "wizard_hat":
		_piece(Shapes.cone(0.21, 0.39, 9), 0x44408b, 0, 0.43, 0, -0.18)
		_piece(Shapes.tube(0.31, 0.31, 0.036, 10), 0x514694, 0, 0.232, 0)
		_piece(Shapes.tube(0.166, 0.185, 0.036, 10), trim, 0, 0.292, 0)
		_gem(0.032, accent, 0, 0.294, 0.176)
	elif role in ["Necromancer", "enhancer"]:
		_piece(Shapes.tube(0.145, 0.14, 0.028, 10), trim, 0, 0.193, 0)
		_gem(0.033, accent, 0, 0.198, 0.145)


func _haircut(cut: int, color: Color) -> void:
	out.flat = true
	var lock := func(x: float, y: float, z: float, a: float, b: float, d: float, tilt := 0.0) -> void:
		out.add(Shapes.ball(1, 10, 7), color, Shapes.put(x, y, z, tilt, Vector3(a, b, d)))
	lock.call(0.0, 0.166, -0.014, 0.103, 0.072, 0.119)
	lock.call(0.0, 0.095, -0.07, 0.096, 0.096, 0.055)
	for s: int in [-1, 1]:
		lock.call(s * 0.081, 0.134, -0.012, 0.021, 0.054, 0.067)
	if cut == 2:
		lock.call(-0.026, 0.17, 0.065, 0.095, 0.041, 0.057, 0.4)
		lock.call(0.064, 0.16, 0.055, 0.052, 0.032, 0.048, -0.65)
		lock.call(-0.086, 0.105, 0.04, 0.023, 0.073, 0.025, 0.17)
	elif cut == 3:
		lock.call(0.0, 0.236, -0.076, 0.064, 0.061, 0.064)
		lock.call(0.0, 0.207, -0.072, 0.046, 0.035, 0.049)
	elif cut == 4:
		for s: int in [-1, 1]:
			for i in 7:
				lock.call(s * (0.079 + 0.01 * sin(i * 2)), 0.09 - i * 0.035, -0.064 - i * 0.006, 0.03 - i * 0.0015, 0.034, 0.033)
	elif cut == 5:
		for i in 8:
			lock.call(0.0, 0.193 + 0.052 * sin(i * 0.53) - 0.004 * i, 0.092 - 0.032 * i, 0.03, 0.071, 0.032)
	out.flat = false
