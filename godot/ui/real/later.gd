# FOR NOW: what stands in for the part of the game that is not joined yet, the rooms inside the buildings. Nothing
# here changes the town. This file goes when they are here.
extends RefCounted

const SAY := {
	room = ["The rooms are not here yet", "You will be able to go inside once the rooms are drawn in the new engine."],
}


static func told(what: String) -> Dictionary:
	return {title = SAY[what][0], text = SAY[what][1], button = "Back to town"}
