## Where the game starts. Shows one place at a time (the town, a battle, a trip, a room).
extends Node

const GAME := preload("res://ui/real/game.tscn")


func _ready() -> void:
	var asked := Asked.all()
	# (-- walk, -- fight and -- room=forge open the trials of the 3D views.)
	for trial: String in ["fight", "walk"]:
		if asked.has(trial):
			show_place(load("res://scenes/trial/%s.tscn" % trial))
			return
	show_place(load("res://scenes/trial/visit.tscn") if asked.has("room") else GAME)


## Frees the place shown and puts another in its stead.
func show_place(scene: PackedScene) -> Node:
	for old in get_children():
		old.queue_free()
	var place := scene.instantiate()
	add_child(place)
	return place
