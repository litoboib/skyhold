## What makes one champion move a little differently from the next (js/manner.js): numbers from 0 to 1 that are always
## the same for the same champion, from their name. No dice.
extends RefCounted

const Num := preload("res://rules/core/num.gd")

static var _known := {}


static func manner(name: String) -> PackedFloat64Array:
	if _known.has(name):
		return _known[name]
	var h := 7
	for n in Num.letters(name):
		h = (h * 31 + n) % 99991
	var got := PackedFloat64Array([(h % 101) / 100.0, (h % 89) / 88.0, (h % 71) / 70.0, (h % 61) / 60.0])
	_known[name] = got
	return got


## A value of a pair [least, more] from the tables.
static func between(pair: Array, share: float) -> float:
	return pair[0] + pair[1] * share


## How they feel about it this time, the n-th: another for the next.
static func whim(name: String, n: int) -> float:
	var h := 11 + n * 131
	for l in Num.letters(name):
		h = (h * 37 + l) % 99989
	return (h % 97) / 97.0
