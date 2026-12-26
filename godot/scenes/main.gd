## Where the game starts. Shows one place at a time (the town, a battle, a trip, a room).
extends Node

const WALK := preload("res://scenes/trial/walk.tscn")
const FIGHT := preload("res://scenes/trial/fight.tscn")


func _ready() -> void:
	show_place(FIGHT if Asked.all().has("fight") else WALK)


## Frees the place shown and puts another in its stead.
func show_place(scene: PackedScene) -> Node:
	for old in get_children():
		old.queue_free()
	var place := scene.instantiate()
	add_child(place)
	return place
