## Arithmetic as today's game does it (JavaScript's Math), for every rule. Rules use plain floats and these,
## never Vector2 (half as exact) and never Array.sort for things that may be equal (Godot shuffles those).
extends RefCounted

## For checks only (tools/godot-check): sines cut to ten digits, as the check has today's game do too, so that one
## battle comes out the same in both. The game itself leaves this off.
static var matched := false


static func cut(v: float) -> float:
	return floorf(v * 1e10 + 0.5) / 1e10


static func sn(v: float) -> float:
	return cut(sin(v)) if matched else sin(v)


static func cs(v: float) -> float:
	return cut(cos(v)) if matched else cos(v)


static func at2(y: float, x: float) -> float:
	return cut(atan2(y, x)) if matched else atan2(y, x)


static func hyp(x: float, y: float) -> float:
	return sqrt(x * x + y * y)


## x to the power y.
static func power(x: float, y: float) -> float:
	return cut(pow(x, y)) if matched else pow(x, y)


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
