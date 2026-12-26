## News on a battle's screen (js/raidnews.js): r.msg, shown for r.msgT seconds. That the leader fell stays up its
## whole time; what comes meanwhile waits in r.msgNext.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")


static func fell_up(r: F.Battle) -> bool:
	return r.msgT > 0 and r.fellMsg != null and r.msg == r.fellMsg


static func tell(r: F.Battle, text: String) -> void:
	if fell_up(r) and text != r.fellMsg:
		r.msgNext = text
		return
	r.msg = text
	r.msgT = 3.0
	r.msgNext = ""
