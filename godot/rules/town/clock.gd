extends "res://rules/core/clock.gd"
## The world clock (js/clock.js; the clock itself is core/clock.gd). One game day lasts one real hour
## of play, and the world only moves while the game is open.
##
## World times are ms on the game's own calendar, read as UTC. The web game read them in the
## phone's time zone; here the town takes the phone's time of day once, when it is founded
## (state.gd: fresh), so travel and summer time never shift its hours.

const HOUR := 3600000.0
const DAY := 86400000.0


## The hour of the day, 0 to 23.
static func hour_of(time: float) -> float:
	return fposmod(floorf(time / HOUR), 24)


## The day a moment belongs to, as a number (dayId in js/hold.js).
static func day_id(time: Variant = null) -> float:
	return floorf((world_now() if time == null else time) / DAY)
