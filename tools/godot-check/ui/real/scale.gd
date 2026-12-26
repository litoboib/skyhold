# How tall the champion stands on the screen in the town, beside Diablo Immortal's 15% of its height.
#   -- size=2000x1510 shots=<folder>
extends "play.gd"


func play() -> void:
	g.Opening.opening_step()
	S().opening.step = "street"
	S().champs = [S().opening.five[0]]
	S().champs[0].hero = true
	S().started = true
	S().erase("opening")
	S().heroAsked = true
	g.Ui.view = "game"
	g.Ui.tab = "town"
	g.draw()
	await rest(0.5)
	await game(3)
	var st: Node = g.streets
	var feet: Vector2 = st._screen(st.at.x, 0, st.at.y)
	var head: Vector2 = st._screen(st.at.x, 1.3, st.at.y)
	var part: float = (feet.y - head.y) / g.stage.size.y
	ok("the champion stands %.1f%% of the screen's height" % (part * 100), part > 0.14 and part < 0.165)
	await shot("the town")
	# Among houses: nothing may stand between the camera and them for good.
	for p: Dictionary in st.places:
		if p.key in ["lodge", "wild", "forge", "chamber"]:
			st.stand(p.door)
			await game(1.5)
			await shot(p.key)
