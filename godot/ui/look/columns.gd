# Columns as many as fit, each at least `least` wide, all of a row as high as its highest.
@tool
extends Container

const Iron := preload("res://ui/look/iron.gd")
var least := 90.0
var gap := 8
var across := -1  # between columns, if not as between rows
var most := 99
var tall := 0.0  # height for each point of width, for cards of one shape (0: as high as they need)


func kids() -> Array:
	return get_children().filter(func(c: Node) -> bool: return c is Control and c.visible and not c.top_level)


func beside() -> int:
	return gap if across < 0 else across


func columns(wide: float) -> int:
	return clampi(int((wide + beside()) / (least + beside())), 1, most)


func rows(wide: float) -> Array:
	var n := columns(wide)
	var each := (wide - beside() * (n - 1)) / n
	var out := []
	var all := kids()
	for i in range(0, all.size(), n):
		var high := each * tall
		for k: Control in all.slice(i, i + n):
			high = maxf(high, k.get_combined_minimum_size().y)
		out.append(high)
	return out


func _get_minimum_size() -> Vector2:
	var high := 0.0
	var all := rows(maxf(size.x, 1))
	for h: float in all:
		high += h
	var wide := 0.0
	for k: Control in kids():
		wide = maxf(wide, k.get_combined_minimum_size().x)
	return Vector2(wide, high + gap * maxi(0, all.size() - 1))


var was := -1.0


func _notification(what: int) -> void:
	if what == NOTIFICATION_RESIZED and size.x != was:
		was = size.x
		update_minimum_size()
	if what != NOTIFICATION_SORT_CHILDREN:
		return
	var n := columns(size.x)
	var each := (size.x - beside() * (n - 1)) / n
	var all := kids()
	var highs := rows(size.x)
	var y := 0.0
	for i in all.size():
		if i and i % n == 0:
			y += highs[i / n - 1] + gap
		fit_child_in_rect(all[i], Rect2((i % n) * (each + beside()), y, each, highs[i / n]))
	# (Words that wrap know how high they are only once their width is set.)
	update_minimum_size.call_deferred()
