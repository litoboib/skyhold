extends RefCounted
## The open market (js/market.js): the town sells what it likes, as much as it likes, and buys what
## it can pay for. The numbers are MARKET in js/economy.js.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Hold = preload("hold.gd")
const Money = preload("money.gd")


## What can be traded.
static func goods() -> Array:
	return D.MARKET.goods.keys()


## How much of its full price a good brings now, from 0 to 1: sales lower it, days bring it back.
static func price_level(key: String) -> float:
	var m: Variant = St.S.get("market", {}).get(key)
	if m == null:
		return 1.0
	var days := maxf(0, Clock.world_now() - m.at) / Clock.DAY
	return 1 - (1 - m.level) * pow(1 - D.MARKET.back, days)


# Today's full price of one.
static func _full(key: String) -> float:
	var days: Array = D.MARKET.days
	return D.MARKET.goods[key].price * days[(int(Clock.day_id()) + goods().find(key)) % days.size()]


## What selling n of a good brings now, in whole crystals. The price falls with every single one, so
## selling all at once brings the same as selling them one by one.
static func sell_pays(key: String, n: float) -> float:
	var slow: float = D.MARKET.goods[key].slow
	return J.down(_full(key) * price_level(key) * slow * (1 - exp(-n / slow)))


## What buying n of a good costs now.
static func buy_costs(key: String, n: float) -> float:
	var guest: float = D.MARKET.guest if Hold.visitor()[2] == key else 1.0
	return J.up(n * _full(key) * D.MARKET.markup * guest)


## Sells n of a good: gives what it brought, or 0 (and nothing changes) when the town has not so many
## or they are worth nothing today.
static func sell(key: String, n: float) -> float:
	var pay : float = sell_pays(key, n) if n > 0 and St.S.res.get(key, 0) >= n else 0
	if pay <= 0:
		return 0
	var level := price_level(key) * exp(-n / float(D.MARKET.goods[key].slow))
	St.S.get_or_add("market", {})[key] = {"level": level, "at": Clock.world_now()}
	St.S.res[key] -= n
	Money.town_gain(pay)
	return pay


## Buys n of a good, or cannot (false).
static func buy(key: String, n: float) -> bool:
	if n <= 0 or not Money.town_pay(buy_costs(key, n)):
		return false
	St.S.res[key] = St.S.res.get(key, 0.0) + n
	return true
