extends RefCounted
## Weather (js/weather.js): a fixed forecast for every day, and what it is now.

const D = preload("data.gd")
const J = preload("js.gd")
const Clock = preload("clock.gd")
const Wild = preload("wildgate.gd")


static func _roll(k: float, i: float) -> float:
	var x := J.i32(J.i32(k * 31 + i * 977) ^ 0x5bd1e995)
	x = J.imul(x ^ (J.u32(x) >> 15), 2246822507)
	x = J.imul(x ^ (J.u32(x) >> 13), 3266489909)
	return J.u32(x ^ (J.u32(x) >> 16)) / 4294967296.0


static func _forecast(time: float) -> Array:
	var d := Time.get_date_dict_from_unix_time(J.down(time / 1000.0))
	var k: float = d.year * 10000 + d.month * 100 + d.day
	var pool: Array = D.WXS[Wild.season_at(J.down(Clock.day_id(time) * 24.0))]
	return range(6).map(func(i): return pool[J.down(_roll(k, i) * pool.size())])


## The weather now: { k, w (WX), h: the hour, f: the day's forecast in six parts, phase }.
static func wx_now() -> Dictionary:
	var now := Clock.world_now()
	var h := Clock.hour_of(now)
	var f := _forecast(now)
	var k: String = f[J.down(h / 4.0)]
	var phase := (
		"night" if h >= 20 or h < 5 else "dawn" if h < 7 else "dusk" if h >= 18 else "day")
	return {"k": k, "w": D.WX[k], "h": h, "f": f, "phase": phase}


## How much faster or slower work of kind k goes in this weather.
static func wx_mul(k: String) -> float:
	var w: Dictionary = wx_now().w
	return w.get("all", 1.0) * (w.get("farm", 1.0) if k == "farm" else 1.0)
