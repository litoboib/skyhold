## Crystals on the ground (js/loot.js): a glittering heap where the monster that carried them fell, or by an opened
## chest, with how many there are over it. A champion who comes near gathers them. Only to be seen: they are the
## party's from the moment they fall, so a heap nobody walks over is not lost. Every fallen monster leaves
## one crystal, for show (the owner, 27 December 2026): what the rules pay for it is told as it is gathered.
## And gear one left: only its name, a little to the side.
class_name Loot

const NEAR := 48.0
const LIE := 0.9
const STAY := 25.0
const FLY := 0.4
const MOST := 24
const HEAP := [[-0.3, -0.02, 0.3, -0.35], [0.28, -0.04, 0.34, 0.3], [0.0, 0.0, 0.5, 0.05], [-0.14, 0.1, 0.26, -0.7], [0.2, 0.11, 0.24, 0.75]]

var words := "%d crystals"  ## how the count is written (raid.crystals in js/text.js)
var taken := Callable()  ## told who gathered a heap, and whether it was gear, as it comes into their hands
var _heaps: Array[Dictionary] = []
var _now := 0.0  # (its own clock: the battle's stops as it is won)


## n crystals fall at a spot, wait seconds from now. one: a monster's, seen as a single crystal.
func drop(at: Dictionary, n: float, wait := 0.0, one := false) -> void:
	if n:
		_put(at, int(n), wait, one)


## The crystal of a fallen monster, unless what it carried lies there already.
func leave(at: Dictionary, wait: float) -> void:
	if not _heaps.any(func(l: Dictionary) -> bool: return l.n and l.at > _now and Fray.apart(l, at) < NEAR):
		_put(at, 0, wait, true)


## What lay there already as the battle was opened again: crystals, or gear by its name. It does not fall once more.
func lies(at: Dictionary, n: float, name := "") -> void:
	_put(at, int(n), -LIE, n <= 0)
	_heaps[-1].name = name


## A piece of gear a monster left, by its name.
func gear(at: Dictionary, name: String, wait := 0.0) -> void:
	_put({x = at.x + 16, y = at.y + 8}, 0, wait, true)
	_heaps[-1].name = name


func _put(at: Dictionary, n: int, wait: float, one: bool) -> void:
	if _heaps.size() >= MOST:
		# (Those without a number make way first.)
		var i := _heaps.find_custom(func(l: Dictionary) -> bool: return not l.n and not l.name)
		_heaps.remove_at(maxi(i, 0))
	_heaps.append({x = at.x, y = at.y, n = n, one = one, name = "", at = _now + wait, by = null, gone = 0.0})


func step(gone: float) -> void:
	_now += gone


func draw(x: Pen, scr: Callable, font: Font, text: float) -> void:
	if not _heaps:
		return
	var R := Fray.R
	var t := _now
	_heaps = _heaps.filter(func(l: Dictionary) -> bool: return t - l.gone < FLY if l.by else t - l.at < STAY)
	var names: Array[Vector2] = []
	for l in _heaps:
		if l.at > t:
			continue
		if not l.by and t - l.at > LIE:
			for u: Dictionary in R.units:
				if not u.dead and Fray.apart(u, l) < NEAR:
					l.by = u
					l.gone = t
					if taken.is_valid():
						taken.call(u, l.name != "")
					if l.name:
						R.txt.append({x = u.x, y = u.y - 20, s = "+ " + l.name, col = "#ffd98a", t = 1.0})
					elif l.n:
						R.txt.append({x = u.x, y = u.y - 20, s = "+%d ◆" % l.n, col = "#9fe9ff", t = 1.0})
					break
		if not Fray.in_sight(l):
			continue
		var p: Vector2 = scr.call(l.x, 0, l.y)
		var tall: float = p.y - scr.call(l.x, 1, l.y).y
		if tall <= 0:
			continue
		var size := tall * (0.5 if l.one else 0.62)
		var shown := clampf((STAY - (t - l.at)) / 2, 0, 1)
		if l.by:
			# Up from the ground and into their hands.
			var k := minf(1, (t - l.gone) / FLY)
			p = p.lerp(scr.call(l.by.x, 0.8, l.by.y), k) - Vector2(0, sin(k * PI) * tall * 0.5)
			size *= 1 - 0.6 * k
		elif Fray.moves:
			# They drop with a small bounce.
			var k := minf(1, (t - l.at) / 0.35)
			p.y -= absf(cos(k * PI * 1.5)) * (1 - k) * tall * 0.9
		x.alpha = shown
		if l.name:
			if not l.by:
				_label(x, l.name, "#ffd98a", p.x, p.y, text, names, font)
			x.alpha = 1
			continue
		x.soft = Pen.sunny(p.x, p.y, size * 1.15, [[0.0, Pen.hue("rgba(90,205,255,0.5)")], [1.0, Pen.hue("rgba(90,205,255,0)")]])
		x.begin()
		x.oval(p.x, p.y, size * 1.15, size * 0.65)
		x.fill()
		x.soft = {}
		for i in 1 if l.one else (5 if l.n >= 60 else 3):
			var c: Array = HEAP[2] if l.one else HEAP[i]
			_crystal(x, p.x + c[0] * size, p.y + c[1] * size, c[2] * size * (1.5 if l.n >= 200 and not l.one else 1.15), c[3])
		if Fray.moves:
			_twinkle(x, p.x, p.y - size * 0.4, size * 0.2, (t - l.at) * 0.8)
		if not l.one and not l.by:
			_label(x, words % l.n, "#c9f3ff", p.x, p.y - size * 0.85 - text, text, names, font)
		x.alpha = 1


# One crystal standing on a spot: two faces, the left one in the light.
static func _crystal(x: Pen, x0: float, y0: float, h: float, lean: float) -> void:
	var w := h * 0.24
	x.save()
	x.shift(x0, y0)
	x.turn(lean)
	for f: Array in [[1, "#2f7fd0"], [-1, "#a9ecff"]]:
		x.ink = Pen.hue(f[1])
		x.begin()
		x.move(0, 0.12 * h)
		x.to(f[0] * w, -0.08 * h)
		x.to(f[0] * w * 0.9, -0.68 * h)
		x.to(0, -h)
		x.fill()
	x.line = Pen.hue("rgba(12,38,74,0.75)")
	x.wide = maxf(0.6, h * 0.045)
	x.begin()
	for p: Vector2 in [Vector2(0, 0.12), Vector2(0.24, -0.08), Vector2(0.216, -0.68), Vector2(0, -1), Vector2(-0.216, -0.68), Vector2(-0.24, -0.08)]:
		x.to(p.x * h, p.y * h)
	x.shut()
	x.stroke()
	x.restore()


static func _twinkle(x: Pen, x0: float, y0: float, r: float, time: float) -> void:
	var k := maxf(0, sin(time * TAU))
	if k < 0.05:
		return
	var side := 1 if floori(time) % 2 else -1
	x.line = Color(1, 1, 1, k)
	x.wide = maxf(1, r * 0.16)
	x.lines([Vector2(x0 + side * r - r * k, y0), Vector2(x0 + side * r + r * k, y0)])
	x.lines([Vector2(x0 + side * r, y0 - r * k), Vector2(x0 + side * r, y0 + r * k)])


# How many, or what, on a small dark plate; heaps close together stack theirs.
func _label(x: Pen, s: String, hue: String, px: float, py: float, text: float, names: Array[Vector2], font: Font) -> void:
	var h := text * 1.55
	var w := font.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, roundi(text)).x + text
	while names.any(func(o: Vector2) -> bool: return absf(o.x - px) < w and absf(o.y - py) < h):
		py -= h + 1
	names.append(Vector2(px, py))
	x.ink = Pen.hue("rgba(8,8,10,0.72)")
	x.fill_rect(px - w / 2, py - h / 2, w, h)
	x.words(s, px, py + 0.5, font, text, Pen.hue(hue))
