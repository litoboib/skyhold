## The game's dice (js/core.js): everything that changes what happens is thrown here. Looks alone (sparks, idle
## animations) must use Godot's own randf(), never these, so that a picture cannot change a battle.
extends RefCounted

const Num := preload("res://rules/core/num.gd")


## The same seed gives the same numbers, from 0 up to 1, to the last digit as in today's game (mulberry32).
class Seeded:
	var a := 0

	func _init(from: int) -> void:
		a = from & 0xffffffff

	func roll() -> float:
		a = (a + 0x6d2b79f5) & 0xffffffff
		var t := ((a ^ (a >> 15)) * (1 | a)) & 0xffffffff
		t = ((t + (((t ^ (t >> 7)) * (61 | t)) & 0xffffffff)) & 0xffffffff) ^ t
		return float((t ^ (t >> 14)) & 0xffffffff) / 4294967296.0


static var _own: Seeded  # null: the player's game, whose dice nobody can foretell


static func rand() -> float:
	if _own:
		return _own.roll()
	return randi() / 4294967296.0


## From now on the dice of this word (SKYHOLD_SEED in today's game); '' gives chance back.
static func seed_with(word: String) -> void:
	_own = null
	if word == "":
		return
	var a := 0
	for n in Num.letters(word):
		a = (a * 31 + n) & 0xffffffff
	_own = Seeded.new(a)


## What fn makes with dice of its own, always the same for this seed; the game's dice stay as they were.
static func with_dice(from: int, fn: Callable) -> Variant:
	var was := _own
	_own = Seeded.new(from)
	var got: Variant = fn.call()
	_own = was
	return got


## A whole number from 0 to n - 1.
static func rnd(n: int) -> int:
	return int(floorf(rand() * n))


static func pick(list: Array) -> Variant:
	return list[rnd(list.size())]


## Mixes a list in place, exactly as unevenly as today's game does (the game is balanced on it).
static func shuffle(list: Array) -> Array:
	for i in range(1, list.size()):
		var lo := 0
		var hi := i
		while lo < hi:
			var mid := (lo + hi) >> 1
			if rand() < 0.5:
				hi = mid
			else:
				lo = mid + 1
		var one: Variant = list.pop_at(i)
		list.insert(lo, one)
	return list
