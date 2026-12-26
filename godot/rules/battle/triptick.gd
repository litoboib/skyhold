## What a Mist trip does at every step of a battle besides the fight itself, in this order (js/triptick.js): the camp,
## what they come upon on the way, and what the party decides for itself. Called once from raid_step.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Camping := preload("res://rules/battle/camping.gd")
const FindMore := preload("res://rules/battle/findmore.gd")
const Finds := preload("res://rules/battle/finds.gd")
const TripMind := preload("res://rules/battle/tripmind.gd")


static func trip_tick(r: F.Battle, dt: float) -> void:
	Camping.tick_camp(r, dt)
	Finds.tick_finds(r, dt)
	FindMore.tick_more(r)
	TripMind.trip_mind(r, dt)
