## What maths.js asks of today's game with its sums done step by step, asked of godot/rules/core/num.gd.
extends SceneTree

const Num := preload("res://rules/core/num.gd")
const DIR := "res://"


func bits(v: float) -> String:
	var b := PackedByteArray()
	b.resize(8)
	b.encode_double(0, v)
	return b.hex_encode()


func _init() -> void:
	Num.matched = true
	var all: Array = JSON.parse_string(FileAccess.get_file_as_string(DIR + "maths.json"))
	var out := []
	for q: Array in all:
		var a: float = q[1]
		var b: float = q[2]
		var got: Array
		match q[0]:
			"turn":
				got = [Num.sn(a / 4096.0), Num.cs(a / 4096.0)]
			"angle":
				got = [Num.at2(a / 64.0, b / 64.0)]
			"nought":
				var no := 0.0 * -1.0
				got = [Num.at2(a * no, b * no), Num.at2(a * no, b), Num.at2(a, b * no)]
			"power":
				got = [Num.power(a / 256.0, b)]
			_:
				got = [Num.power(a / 256.0, b / 16.0)]
		out.append(got.map(bits))
	var file := FileAccess.open(DIR + "maths-gd.json", FileAccess.WRITE)
	file.store_string(JSON.stringify(out))
	file.close()
	quit()
