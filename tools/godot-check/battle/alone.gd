## A battle in a town that was never loaded and that nobody joined to the battles: one falls, and the death note must be
## written all the same (files.js looks at the number told).
extends SceneTree

const Clock := preload("res://rules/core/clock.gd")
const F := preload("res://rules/battle/fight.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidFight := preload("res://rules/battle/raidfight.gd")
const RaidHits := preload("res://rules/battle/raidhits.gd")
const Device := preload("res://rules/town/device.gd")
const Notes := preload("res://rules/town/deathnote.gd")
const Opening := preload("res://rules/town/opening.gd")
const St := preload("res://rules/town/state.gd")


func _init() -> void:
	Device.folder = "res://user-alone"
	for f in DirAccess.get_files_at(Device.folder) if DirAccess.dir_exists_absolute(Device.folder) else PackedStringArray():
		DirAccess.remove_absolute(Device.folder.path_join(f))
	Clock.clock_held(func() -> bool: return true)
	St.S = St.fresh()
	Opening.found_plain("Aria")
	St.finish_load()
	St.save()
	Raid.start_dungeon(1)
	for i in 50:
		if not F.R.units[0].dead:
			RaidHits.raid_hurt_unit(F.R.units[0], 999.0, F.R.gobs[0])
	RaidFight.raid_step(0.05)
	print("NOTES ", Notes.read_notes().size(), "\n")
	Raid.raid_forget()
	quit()
