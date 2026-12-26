extends RefCounted
## Small helpers that make GDScript count, compare and write numbers as the web game does, so that
## a rule translated here gives the same answer.

## Math.round: halves go up (GDScript's round() sends -2.5 to -3).
static func rounded(x: float) -> float:
	var f := floorf(x)
	return f + (1 if x - f >= 0.5 else 0)


static func down(x: float) -> float:
	return floorf(x)


static func up(x: float) -> float:
	return ceilf(x)


## A number as the web game writes it: 5, not 5.0.
static func num(v: Variant) -> String:
	if v is float and is_finite(v) and v == floorf(v) and absf(v) < 1e15:
		return str(int(v))
	return str(v)


## The keys whose value is missing are left out, as the web's save leaves out what is undefined.
static func lean(d: Dictionary) -> Dictionary:
	for k in d.keys():
		if d[k] == null:
			d.erase(k)
	return d


# ---------- lists of champions, items and the like ----------
# (== on two Dictionaries asks whether they look the same; these ask whether they are the same one.)

static func index_of(list: Array, x: Variant) -> int:
	for i in list.size():
		if is_same(list[i], x):
			return i
	return -1


static func has(list: Array, x: Variant) -> bool:
	return index_of(list, x) >= 0


static func without(list: Array, gone: Array) -> Array:
	return list.filter(func(x): return not has(gone, x))


## Sorts in place by cmp(a, b) -> a number (below 0: a first). Equals keep their order, which
## Godot's own sort does not promise.
static func sort_by(list: Array, cmp: Callable) -> Array:
	for i in range(1, list.size()):
		var x: Variant = list[i]
		var j := i
		while j > 0 and cmp.call(list[j - 1], x) > 0:
			list[j] = list[j - 1]
			j -= 1
		list[j] = x
	return list


## slice(-n): the last n.
static func last(list: Array, n: int) -> Array:
	return list.slice(maxi(0, list.size() - n))


static func repeat(v: Variant, n: int) -> Array:
	var out := []
	out.resize(n)
	out.fill(v)
	return out


static func sum(list: Array) -> float:
	var a := 0.0
	for x in list:
		a += x
	return a


static func clamp_to(v: float, low: float, high: float) -> Variant:
	return low if v < low else high if v > high else v


# ---------- whole numbers of 32 bits ----------

static func u32(x: int) -> int:
	return x & 0xffffffff


static func i32(x: int) -> int:
	x &= 0xffffffff
	return x - 0x100000000 if x >= 0x80000000 else x


static func imul(a: int, b: int) -> int:
	return i32(i32(a) * i32(b))


# ---------- text as the web counts it (UTF-16) ----------

static func codes(s: String) -> PackedInt32Array:
	var raw := s.to_utf16_buffer()
	var out := PackedInt32Array()
	for i in range(0, raw.size(), 2):
		out.append(raw.decode_u16(i))
	return out


static func length(s: String) -> int:
	return codes(s).size()


# ---------- checking a save ----------

static func is_num(v: Variant) -> bool:
	return v is int or (v is float and is_finite(v))


static func is_whole(v: Variant) -> bool:
	return v is int or (v is float and is_finite(v) and v == floorf(v))


## A length, to the last digit, as browsers work it out (Math.hypot). For rules where that digit decides, as when two
## ways round a lamp are equally short; elsewhere sqrt(x * x + y * y) does.
static func hypot(x: float, y: float) -> float:
	var most := maxf(absf(x), absf(y))
	if not most:
		return 0.0
	x /= most
	y /= most
	return sqrt(x * x + y * y) * most
