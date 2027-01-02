# A trial build's area on trial (start.gd), asked for in the settings: Greywatch Rise or Emberwick Heath (ROAD_TRIALS in
# js/roadtable.js, docs/proposals/GREYWATCH_RISE.md and EMBERWICK_HEATH.md), walked by the town's party as the goblin road is. It joins nothing: every way out of it
# leads home. All of it happens in a copy of the town that is thrown away, as in the test room: nothing is saved, won, used up
# or lost, and whoever falls there is back as they were. For trying things only: no player's game has it.
# (The owner, 1 January 2027, asked whether a walk there should count or stay a trial: "Trial always".)
extends "res://ui/start/testroom.gd"

var area := "greywatch"


func _init(game: Node, of := "greywatch", named := "Greywatch Rise") -> void:
	super(game)
	area = of
	called = named
	_leave.text = "Leave " + named
	_paths.visible = false
	_try.visible = false


# The party of the copy sets out, with whoever is at home if the party is short.
func _begin() -> void:
	var S := St.S
	while S.champs.size() < 3 and S.bench:
		S.champs.append(S.bench.pop_front())
	if S.get("road"):
		S.road.erase("run")
	if not Road.road_try(area):
		_home()
		play.told = {title = called, text = called + " opens once your party is at home and well.", button = "OK", extra = []}
		return
	room = F.R
	if not play.fights.on():
		Raid.show_battle(room)


func _process(_dt: float) -> void:
	# (Its way out stands aside while a page lies over the walk: the area's map has buttons of its own down there.)
	_bar.visible = room != null and not room.over and play.stage.over == null
	_paths.visible = false
	# (The walk is over: home from it, or everybody fell and the page that says so was closed.)
	if room and F.R != room:
		_home()
