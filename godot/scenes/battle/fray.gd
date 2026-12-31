## The battle being shown (R, as the rules hold it, with the names of today's game) and the few sums every file
## that draws it needs (js/drawkit.js, js/combat.js). Nothing here or in the other files of this folder changes R,
## but for what js/fx.js writes on the fighters too: when they last swung (lgAt, lgA) or were struck (kbAt, kbA),
## and a number of their own (vid).
class_name Fray

const S := 0.025  ## what one unit of the level is in 3D (T3S in js/dom.js)

static var R := {}
static var moves := true  ## Animations are on (Settings)
static var writing := 1.0  ## the size of writing (Settings)
static var lit: Array[Dictionary] = []  ## all monsters where the party can see now, the fallen too (watch())
static var up: Array[Dictionary] = []  ## the living monsters the party can see now (watch())
static var past := 0.0  ## how long ago the battle ended: the rules' clock stands still then (Battle.step())
static var _next := 1
static var _looks := {}


static func begin(battle: Dictionary) -> void:
	R = battle
	past = 0


## The number a fighter, or anything else in the battle, is known by here.
static func id(o: Dictionary) -> int:
	if not o.has("vid"):
		o.vid = _next
		_next += 1
	return int(o.vid)


## Field k of o as a number; 0 (or d) if it has none.
static func num(o: Dictionary, k: String, d := 0.0) -> float:
	var v: Variant = o.get(k)
	return d if v == null else float(v)


## Field k of o as a list; an empty one if it has none.
static func list(o: Dictionary, k: String) -> Array:
	var v: Variant = o.get(k)
	return v if v is Array else []


## The battle's clock, which goes on when all is over: the last blow is seen to its end.
static func t() -> float:
	return R.t + past


## The battle's clock, which stands still with Animations off.
static func clock() -> float:
	return R.t if moves else 0.0


static func unit(v: float) -> float:
	return clampf(v, 0, 1)


## For each number n always the same number from 0 to 1.
static func scatter(n: float, times := 127.1, plus := 11.7, spread := 43758.5453) -> float:
	var v := sin(n * times + plus) * spread
	return v - floorf(v)


static func apart(a: Dictionary, b: Dictionary) -> float:
	return Vector2(a.x - b.x, a.y - b.y).length()


## Dice that always fall the same way for a seed (seededRng in js/core.js).
static func dice(from: int) -> Callable:
	var a := [from]
	return func() -> float:
		a[0] = (a[0] + 0x6d2b79f5) & 0xffffffff
		var s: int = a[0]
		var v := _times(s ^ (s >> 15), 1 | s)
		v = ((v + _times(v ^ (v >> 7), 61 | v)) & 0xffffffff) ^ v
		return ((v ^ (v >> 14)) & 0xffffffff) / 4294967296.0


static func _times(a: int, b: int) -> int:
	return (a * b) & 0xffffffff


## How monsters look (assets/bake/battle.js).
static func looks() -> Dictionary:
	if _looks.is_empty():
		_looks = Models.json("shared/monsters/looks.json")
	return _looks


static func kind_of(g: Dictionary) -> Dictionary:
	return looks().kinds.get(g.get("k"), {})


static func family_of(g: Dictionary) -> Dictionary:
	return looks().families.get(g.get("family") if g.get("family") else R.get("mon"), {})


static func look_of(g: Dictionary) -> Dictionary:
	var out: Dictionary = family_of(g).get("look", {}).duplicate()
	out.merge(kind_of(g).get("look", {}), true)
	return out


# The cell of the level that something stands in; -1 where there is no fog.
static func _cell(o: Dictionary) -> int:
	var f: Variant = R.get("fog")
	if not f:
		return -1
	var c := floori(o.x / 30.0)
	var r := floori(o.y / 30.0)
	return r * int(f.cols) + c if c >= 0 and r >= 0 and c < f.cols and r < f.rows else 1 << 30


static func seen(o: Dictionary) -> bool:
	var i := _cell(o)
	return i < 0 or (i < R.fog.seen.size() and R.fog.seen[i])


static func in_sight(o: Dictionary) -> bool:
	var i := _cell(o)
	return i < 0 or (i < R.fog.vis.size() and R.fog.vis[i])


## Whether v holds: anything but nothing, 0, false and an empty text (as today's game takes it).
static func yes(v: Variant) -> bool:
	return true if v else false


## What a monster with a name of its own is called by the rules ("" for all the rest), and how it is told from its kind:
## how much larger it stands, and its colour. (Step 1 of the first zone: docs/proposals/FIRST_ZONE_STEP1.md. The names are proposals.)
const NAMED := {sackfingers = [1.3, "#9fd8d0"], bramble = [1.25, "#b4f08c"]}
const NAMED_ELSE := [1.25, "#ffe6b0"]


static func named(g: Dictionary) -> String:
	var n: Variant = g.get("named")
	return str(n) if n else ""


static func named_look(g: Dictionary) -> Array:
	var n := named(g).to_lower()
	if not n:
		return [1.0, "#ffffff"]
	for k: String in NAMED:
		if n.contains(k):
			return NAMED[k]
	return NAMED_ELSE


## Whether monster g is drawn: only where the party can see right now, and not before it has come.
static func shown(g: Dictionary) -> bool:
	return R.t >= num(g, "spawnAt") and (not R.get("ex") or in_sight(g))


## Says anew who is up: once for every picture, before anything is drawn.
static func watch() -> void:
	up.clear()
	lit.clear()
	var fog: Variant = R.get("fog")
	var vis: Variant = fog.vis if fog else null
	var cols := int(fog.cols) if fog else 0
	var size: int = vis.size() if fog else 0
	var now: float = R.t
	for g: Dictionary in R.gobs:
		if fog:
			var c := floori(g.x / 30.0)
			var i := floori(g.y / 30.0) * cols + c
			if c < 0 or c >= cols or i < 0 or i >= size or not vis[i]:
				continue
		if g.get("breach") or now < num(g, "spawnAt"):
			continue
		lit.append(g)
		if not g.dead:
			up.append(g)


## So many monsters awake that what matters less steps back.
static func crowded() -> bool:
	var n := 0
	for g: Dictionary in R.gobs:
		if g.get("aggro") and not g.dead and R.t >= num(g, "spawnAt"):
			n += 1
	return n > 5


## Whether this champion is the one who leads.
static func leads(u: Dictionary) -> bool:
	return R.get("lead") != null and is_same(R.lead, u)


## The monster the leader is after, if any.
static func after() -> Dictionary:
	var l: Variant = R.get("lead")
	var order: Variant = l.get("order") if l else null
	return order.g if order and order.get("g") else {}
