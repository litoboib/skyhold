## The land of the road for the seeds of map.js.
extends SceneTree

const RoadLand := preload("res://rules/battle/roadland.gd")


func _init() -> void:
	var got := []
	for one: Array in [[1, 0], [987654321, 0], [7, 1], [2000000000, 1], [5, 0, "test"], [6, 1, "test"], [3, 0, "greywatch"], [2000000001, 0, "greywatch"], [4, 0, "emberwick"], [2000000002, 0, "emberwick"]]:
		var map := RoadLand.road_land(one[0], one[1], one[2] if one.size() > 2 else "")
		map.grid = Array(map.grid)
		map.dcell = Array(map.dcell)
		got.append(map)
	var to := FileAccess.open("res://map-gd.json", FileAccess.WRITE)
	to.store_string(JSON.stringify(got, "", true, true))
	to.close()
	quit()
