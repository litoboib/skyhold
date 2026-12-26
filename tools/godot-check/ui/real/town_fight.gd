# The goblin town alone, by a finger's touches, with a party of three.  -- size=844x390 [shots=<folder>] [log=1]
extends "play.gd"


func play() -> void:
	g.Opening.opening_step()
	var five: Array = S().opening.five
	S().champs = five.slice(0, 3)
	S().champs[0].hero = true
	S().started = true
	S().erase("opening")
	S().heroAsked = true
	for c: Dictionary in S().champs:
		c.lv = 4.0
	g.Ui.view = "game"
	g.Ui.tab = "town"
	g.draw()
	await rest(0.5)
	g.Taps.act(g, "enter")
	await fight("the goblin town", float(asked.get("most", "600")))
	print("      left: ", S().champs.map(func(c: Dictionary) -> String: return c.name), " now on ", g.stage.shown[0], " ", g.stage.shown_over[0])
	await shot("back in town")
