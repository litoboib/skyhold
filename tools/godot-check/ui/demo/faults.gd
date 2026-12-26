# A page with one of every fault fit.gd looks for, to see that it finds each (run.js faults).
extends "res://ui/page.gd"

const WANTED := ["too small to tap", "covered", "past the screen's edge", "cut off", "breaks in a word", "lines cut off", "too small to read", "a key, not words", "not filled in", "no letter for", "words over words"]


func build() -> void:
	corner(K.button("low", Callable(), {low = 20}), 10, 10, 100)
	corner(K.button("under", Callable()), 10, 50, 100)
	corner(K.panel("plate", K.words("on it")), 60, 45, 70, 60)
	corner(K.button("edge", Callable()), size.x - 40, 50, 100)
	var cut := K.button("far too many words for this", Callable())
	cut.clip_text = true
	corner(cut, 200, 10, 80, 42)
	var tight := K.words("unbreakable")
	corner(tight, 400, 10, 30, 90)
	var low := K.words("lines and lines and lines and lines")
	low.clip_text = true
	low.max_lines_visible = 1
	corner(low, 480, 10, 60, 30)
	corner(K.words("tiny", {size = 8, wrap = false}), 10, 160)
	corner(K.words("set.title", {wrap = false}), 10, 200)
	corner(K.words("{n} left", {wrap = false}), 10, 230)
	corner(K.words("🛸 none drawn", {wrap = false}), 10, 260)
	corner(K.words("one over", {wrap = false}), 200, 200)
	corner(K.words("the other", {wrap = false}), 210, 205)
