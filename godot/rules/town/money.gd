extends RefCounted
## Mana crystals, the only money (js/money.js): the town's own, what the portal has gathered, and
## what each champion keeps in their purse. Everything paid or earned goes through here, and
## nobody's money ever falls below 0.

const St = preload("state.gd")
const Hold = preload("hold.gd")
const J = preload("js.gd")


## The crystals the town may spend.
static func town_money() -> Variant:
	return St.S.get("manaCrystals", 0.0)


## What the portal has gathered towards the next champion (portal.gd).
static func portal() -> Dictionary:
	return St.S.get_or_add("portal", {"held": 0.0})


## The town receives crystals, from anywhere: half fills the portal, the other half is the town's to
## spend. An odd crystal goes to the town, the next odd one to the portal.
static func town_gain(amount: float) -> void:
	if not is_finite(amount) or J.down(amount) <= 0:
		return
	var n := J.down(amount)
	var p := portal()
	var odd := int(n) % 2 == 1
	@warning_ignore("integer_division")
	var town := J.down(n / 2) + (1 if odd and not p.get("odd", false) else 0)
	if odd:
		p.odd = not p.get("odd", false)
	St.S.manaCrystals = town_money() + town
	p.held += n - town


## The town pays, or cannot (false, and nothing changes).
static func town_pay(n: float) -> bool:
	if not n >= 0 or town_money() < n:
		return false
	St.S.manaCrystals = town_money() - (n)
	return true


## The town takes back a price it had paid, whole: none of it goes to the portal.
static func pay_back(cost: Dictionary) -> void:
	for r in cost:
		if r == "crystals":
			St.S.manaCrystals = town_money() + cost[r]
		else:
			St.S.res[r] = St.S.res.get(r, 0.0) + cost[r]


## What the town has of something a price can ask for: crystals, or a kind of goods.
static func stock(r: String) -> Variant:
	return town_money() if r == "crystals" else St.S.res.get(r, 0)


## The town pays a whole price ({"wood": 20, "crystals": 3}), or cannot (false).
static func spend(cost: Dictionary) -> bool:
	if not St.afford(cost):
		return false
	for r in cost:
		if r == "crystals":
			town_pay(cost[r])
		else:
			St.S.res[r] = St.S.res.get(r, 0) - cost[r]
	return true


## A price in whole crystals, rounded up.
static func price(n: float) -> float:
	return J.up(J.rounded(n * 1000) / 1000.0)


## What a champion has in their purse.
static func purse(c: Dictionary) -> Variant:
	return Hold.resident(c).get("coin", 0.0)


static func earn(c: Dictionary, n: Variant) -> void:
	if n > 0:
		Hold.resident(c).coin = purse(c) + n


## A champion pays from their purse, or cannot (false).
static func pays(c: Dictionary, n: Variant) -> bool:
	if not n >= 0 or purse(c) < n:
		return false
	Hold.resident(c).coin = purse(c) - n
	return true


## What a trip brought home: a third to the purses of those who came back, the same for each; the
## rest is the town's. Gives back what each of them got.
static func trip_pay(n: float, home: Array) -> float:
	var each : float = J.down(n / 3.0 / home.size()) if home.size() else 0
	for c in home:
		earn(c, each)
	town_gain(n - each * home.size())
	return each
