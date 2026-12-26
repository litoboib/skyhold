# FOR NOW: what stands in for the parts of the game that are not joined yet (the battles and the trips into the
# Mist, both the battle side's; rooms, which have no 3D scene yet). Nothing here changes the town. This file
# goes when they are here.
extends RefCounted

const SAY := {
	battle = ["The battle is not here yet", "Fighting is the next part to be joined. For now your party turns back at the portal, and nothing changes in town."],
	street = ["The street fight is not here yet", "Fighting is the next part to be joined. For now the street is held without you."],
	first = ["The goblin town is not here yet", "Fighting is the next part to be joined. For now the three of you come straight home, unhurt and with nothing found."],
	mist = ["The Mist is not here yet", "Trips are the next part to be joined. For now your party stays in town."],
	room = ["The rooms are not here yet", "You will be able to go inside once the rooms are drawn in the new engine."],
}


static func told(what: String) -> Dictionary:
	return {title = SAY[what][0], text = SAY[what][1], button = "Back to town"}
