extends RefCounted
## MOVED: a trip into the Mist is all in rules/battle/trip.gd (js/trip.js). Only one-line forwards for the screens are left here;
## this file goes when they call the other themselves.

const Trip = preload("res://rules/battle/trip.gd")


## moved: call rules/battle/trip.gd
static func rest_left(c: Dictionary) -> String:
	return Trip.rest_left(c)


## moved: call rules/battle/trip.gd
static func in_mist(name: String) -> bool:
	return Trip.in_mist(name)


## moved: call rules/battle/trip.gd
static func trip_why(team: Array) -> String:
	return Trip.trip_why(team)
