extends SceneTree

func _init() -> void:
	for f in DirAccess.get_files_at("res://rules/battle"):
		if f.ends_with(".gd"):
			var s: GDScript = load("res://rules/battle/" + f)
			print(f, " ", s != null and s.can_instantiate())
	quit()
