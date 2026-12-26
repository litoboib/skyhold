## Where one can walk in Stonebridge and how high the ground is, read from a grid today's game wrote down.
## Only until the town's rules (rules/town/) are here: they decide it then.
class_name Ground

var cell: float
var reach: float
var side: int
var _heights: PackedFloat32Array
var _open: PackedByteArray


func _init(grid: Dictionary, town: String) -> void:
	cell = grid.cell
	reach = grid.reach
	side = int(grid.side)
	_heights = FileAccess.get_file_as_bytes(Models.MADE + town + "/heights.bin").to_float32_array()
	_open = FileAccess.get_file_as_bytes(Models.MADE + town + "/free.bin")


func height(x: float, z: float) -> float:
	var c := clampf((x + reach) / cell, 0, side - 1.001)
	var r := clampf((z + reach) / cell, 0, side - 1.001)
	var i := int(r) * side + int(c)
	return lerpf(
		lerpf(_heights[i], _heights[i + 1], c - int(c)),
		lerpf(_heights[i + side], _heights[i + side + 1], c - int(c)),
		r - int(r)
	)


func is_open(x: float, z: float) -> bool:
	var c := roundi((x + reach) / cell)
	var r := roundi((z + reach) / cell)
	return c >= 0 and r >= 0 and c < side and r < side and _open[r * side + c] == 1


func can_step(from: Vector2, to: Vector2) -> bool:
	return is_open(to.x, to.y) and absf(height(to.x, to.y) - height(from.x, from.y)) < 0.35


## Where a step ends: straight on, or sliding along what is in the way.
func walk(from: Vector2, by: Vector2) -> Vector2:
	var n := maxi(1, ceili(by.length() / 0.2))
	var step := by / n
	for i in n:
		if can_step(from, from + step):
			from += step
		elif step.x and can_step(from, from + Vector2(step.x, 0)):
			from.x += step.x
		elif step.y and can_step(from, from + Vector2(0, step.y)):
			from.y += step.y
		else:
			break
	return from


## Whether one can go straight from one spot to another.
func clear(from: Vector2, to: Vector2) -> bool:
	var n := maxi(1, ceili(from.distance_to(to) / 0.2))
	for i in range(1, n + 1):
		if not can_step(from.lerp(to, float(i - 1) / n), from.lerp(to, float(i) / n)):
			return false
	return true
