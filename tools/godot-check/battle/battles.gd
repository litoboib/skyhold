## One part of the battles that today's game played (battles.js), played again.
extends SceneTree

const Play := preload("res://checks/play.gd")


func _init() -> void:
	Play.file("fights-" + OS.get_cmdline_user_args()[0])
	quit()
