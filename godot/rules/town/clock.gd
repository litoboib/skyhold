extends "res://rules/core/clock.gd"
## The world clock (js/clock.js; the clock itself is core/clock.gd). One game day lasts one real hour
## of play, and the world only moves while the game is open.
##
## World times are ms since 1970. What hour and day they are is read here and nowhere else.

const Device := preload("device.gd")
const HOUR := 3600000.0
const DAY := 86400000.0

## Whose time of day the town keeps (the owner's to decide; choose before the first town is kept, for a
## change shifts the hours of a town already saved):
## true: the phone's time zone, wherever it is, as in the web game.
## false: the time zone the town was founded in, for good (state.gd: fresh), read as UTC from then on.
static var follow_phone := true


## A moment as the town's own wall clock shows it, in ms.
static func local(time: float) -> float:
	return time + (Device.zone(time) if follow_phone else 0.0)


## The moment the day of `time` began.
static func midnight(time: float) -> float:
	var day := floorf(local(time) / DAY) * DAY
	if not follow_phone:
		return day
	# (The clocks may have changed since.)
	return day - Device.zone(day - Device.zone(time))


## The year, month and day of a moment as one number: 20260601.
static func date_of(time: float) -> float:
	var d := Time.get_date_dict_from_unix_time(int(floorf(local(time) / 1000.0)))
	return d.year * 10000.0 + d.month * 100 + d.day


## The hour of the day, 0 to 23.
static func hour_of(time: float) -> float:
	return fposmod(floorf(local(time) / HOUR), 24)


## The day a moment belongs to, as a number (dayId in js/hold.js).
static func day_id(time: Variant = null) -> float:
	return floorf(local(world_now() if time == null else time) / DAY)
