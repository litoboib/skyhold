## Arithmetic as today's game does it (JavaScript's Math), for every rule. Rules use plain floats and these,
## never Vector2 (half as exact) and never Array.sort for things that may be equal (Godot shuffles those).
extends RefCounted

## For checks only (tools/godot-check): sines, angles and powers worked out with + - * / alone, in the same order as
## the check has today's game do (cutMath in tools/godot-check/battle/lib.js), so that one battle comes out the same in
## both to the last digit: those four every machine does alike, its own sine it may not. Right to about 1e-15
## (tools/godot-check/battle/maths.js). The game itself leaves this off.
static var matched := false

# Half of pi, its first 31 bits and then the rest; the logarithm of 2 the same way. (From whole numbers, which every
# reader of numbers reads alike.)
static var _hi := float(1686629713) / float(1073741824)
static var _lo := float(4701928774853425) / float(8796093022208) / float(8796093022208)
static var _half := _hi + _lo
static var _ln_hi := float(2977044471) / float(4294967296)
static var _ln_lo := float(3691024475790907) / float(4398046511104) / float(4398046511104)
static var _ln2 := _ln_hi + _ln_lo


# [sine, cosine] of v.
static func _both(v: float) -> Array[float]:
	var n := floorf(v / _half + 0.5)
	var r := v - n * _hi - n * _lo
	var r2 := r * r
	var q := n - 4.0 * floorf(n / 4.0)
	var a := (r2 / 156.0) * (1.0 - (r2 / 210.0) * (1.0 - r2 / 272.0))
	var s := r * (1.0 - (r2 / 6.0) * (1.0 - (r2 / 20.0) * (1.0 - (r2 / 42.0) * (1.0 - (r2 / 72.0) * (1.0 - (r2 / 110.0) * (1.0 - a))))))
	var b := (r2 / 132.0) * (1.0 - (r2 / 182.0) * (1.0 - (r2 / 240.0) * (1.0 - r2 / 306.0)))
	var c := 1.0 - (r2 / 2.0) * (1.0 - (r2 / 12.0) * (1.0 - (r2 / 30.0) * (1.0 - (r2 / 56.0) * (1.0 - (r2 / 90.0) * (1.0 - b)))))
	if q == 0.0:
		return [s, c]
	if q == 1.0:
		return [c, -s]
	if q == 2.0:
		return [-s, -c]
	return [-c, s]


# The angle whose tangent is z, for z from 0 to 1.
static func _slope(z: float) -> float:
	var w := (z - 1.0) / (z + 1.0) if z > 0.4375 else z
	var w2 := w * w
	var p := 1.0 / 47.0
	for k in range(22, -1, -1):
		p = 1.0 / float(2 * k + 1) - w2 * p
	return _half / 2.0 + w * p if z > 0.4375 else w * p


# Below nought, the nought with a minus before it too.
static func _under(v: float) -> bool:
	return v < 0.0 or (v == 0.0 and 1.0 / v < 0.0)


static func _angle(y: float, x: float) -> float:
	var ax := absf(x)
	var ay := absf(y)
	var a := 0.0 if ax == 0.0 and ay == 0.0 else _slope(ay / ax) if ay <= ax else _half - _slope(ax / ay)
	if _under(x):
		a = 2.0 * _half - a
	return -a if _under(y) else a


static func _ln(x: float) -> float:
	var m := x
	var e := 0.0
	while m >= 1.5:
		m /= 2.0
		e += 1.0
	while m < 0.75:
		m *= 2.0
		e -= 1.0
	var s := (m - 1.0) / (m + 1.0)
	var s2 := s * s
	var p := 1.0 / 27.0
	for k in range(12, -1, -1):
		p = 1.0 / float(2 * k + 1) + s2 * p
	return e * _ln_hi + (e * _ln_lo + 2.0 * s * p)


static func _exp(v: float) -> float:
	if v > 709.0:
		return INF
	if v < -744.0:
		return 0.0
	var k := floorf(v / _ln2 + 0.5)
	var r := v - k * _ln_hi - k * _ln_lo
	var p := 1.0
	for n in range(18, 0, -1):
		p = 1.0 + (r / float(n)) * p
	for i in int(absf(k)):
		p = p * 2.0 if k > 0.0 else p / 2.0
	return p


static func _power(x: float, y: float) -> float:
	if y == floorf(y) and absf(y) <= 1024.0:
		var out := 1.0
		var b := x
		var n := absf(y)
		while n > 0.0:
			if fmod(n, 2.0) == 1.0:
				out *= b
			b *= b
			n = floorf(n / 2.0)
		return 1.0 / out if y < 0.0 else out
	if not (x > 0.0) or not (x < INF) or not (absf(y) < INF):
		return 0.0 if x == 0.0 and y > 0.0 else INF if x == 0.0 and y < 0.0 else NAN
	return _exp(y * _ln(x))


static func sn(v: float) -> float:
	return _both(v)[0] if matched else sin(v)


static func cs(v: float) -> float:
	return _both(v)[1] if matched else cos(v)


static func at2(y: float, x: float) -> float:
	return _angle(y, x) if matched else atan2(y, x)


static func hyp(x: float, y: float) -> float:
	return sqrt(x * x + y * y)


## x to the power y.
static func power(x: float, y: float) -> float:
	return _power(x, y) if matched else pow(x, y)


## Math.round: halves go up. (Godot's round() sends them away from 0.)
static func jsround(v: float) -> float:
	var f := floorf(v)
	return f + 1 if v - f >= 0.5 else f


## The letters of a text as today's game walks over them (for (const ch of name) ch.charCodeAt(0)): one number each, and
## of a rare letter, which JavaScript writes as two, the first.
static func letters(text: String) -> PackedInt32Array:
	var out := PackedInt32Array()
	for i in text.length():
		var n := text.unicode_at(i)
		out.append(n if n < 0x10000 else 0xD800 + ((n - 0x10000) >> 10))
	return out


## How long JavaScript says a text is: a rare letter counts twice.
static func length(text: String) -> int:
	var n := text.length()
	for i in text.length():
		if text.unicode_at(i) >= 0x10000:
			n += 1
	return n


static func turned(from: float, to: float) -> float:
	return at2(sn(to - from), cs(to - from))


## A number as today's wording shows it: 3, not 3.0.
static func shown(v: Variant) -> String:
	if v is float and is_finite(v) and v == floorf(v) and absf(v) < 1e15:
		return str(int(v))
	return str(v)


## The list in a new order, equal things as they stood (JavaScript's sort). before(a, b): a must come first.
static func steady(list: Array, before: Callable) -> Array:
	var got := []
	for one: Variant in list:
		var lo := 0
		var hi := got.size()
		while lo < hi:
			@warning_ignore("integer_division")
			var mid := (lo + hi) / 2
			if before.call(one, got[mid]):
				hi = mid
			else:
				lo = mid + 1
		got.insert(lo, one)
	return got


## a = a * m of 32 bits (Math.imul), kept as 0 to 4294967295.
static func imul(a: int, b: int) -> int:
	return ((a & 0xffffffff) * (b & 0xffffffff)) & 0xffffffff


## A number of 32 bits as JavaScript counts on with it: from -2147483648.
static func signed32(a: int) -> int:
	a &= 0xffffffff
	return a - 0x100000000 if a >= 0x80000000 else a
