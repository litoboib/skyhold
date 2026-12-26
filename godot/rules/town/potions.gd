extends RefCounted
## Potions (js/potions.js): healing and mana, each in three sizes. The Apothecary brews what the
## player orders there: an order is paid whole when it is made and never renews itself. They wait in
## the town's store (S.res, by kind) until packed.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Hold = preload("hold.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Money = preload("money.gd")
const Words = preload("res://rules/core/text.gd")
const Fight = preload("res://rules/battle/potions.gd")


static func kinds() -> Array:
	return D.POTION.keys()


## The potions of kind k in the town's store.
static func potion_stock(k: String) -> float:
	return J.down(St.S.res.get(k, 0))


static func potions_all() -> float:
	return J.sum(kinds().map(potion_stock))


## All those champion c carries.
static func potions_held(c: Dictionary) -> float:
	return J.sum(kinds().map(func(k): return Inv.bag_count(c, k)))


# ---------- brewing ----------

static func _times(cost: Dictionary, n: float) -> Dictionary:
	var out := {}
	for r in cost:
		out[r] = cost[r] * n
	return out


static func brew_cost(k: String, n := 1) -> Dictionary:
	return _times(D.POTION[k].cost, n)


## Orders n potions of kind k at Apothecary p, and pays for them all; false when it cannot be done.
static func brew_start(p: Dictionary, k: String, n: float) -> bool:
	if not D.POTION.has(k) or p.k != "apoth" or p.has("brew") or p.hp <= 0 or p.l < D.POTION[k].lv:
		return false
	if n < 1 or n > D.BREW.most or not Money.spend(brew_cost(k, n)):
		return false
	p.brew = {"k": k, "n": n, "h": 0.0, "paid": brew_cost(k)}
	return true


## The order is given up: what was paid for each potion not yet finished comes back.
static func brew_stop(p: Dictionary) -> void:
	if not p.has("brew"):
		return
	var b: Dictionary = p.brew
	p.erase("brew")
	Money.pay_back(_times(b.paid, b.n))


## An hour goes by at Apothecary p, with r hours of work done in it.
static func brew_hour(p: Dictionary, r: float, time: Variant = null) -> void:
	if not p.has("brew") or not r > 0:
		return
	var b: Dictionary = p.brew
	var hours: float = D.POTION[b.k].hours
	b.h += r
	while b.n > 0 and b.h >= hours:
		b.h -= hours
		St.S.res[b.k] = St.S.res.get(b.k, 0.0) + 1
		p.made = p.get("made", 0.0) + 1
		b.n -= 1
	if b.n:
		return
	p.erase("brew")
	Hold.report_town(Words.t("brew.done", {"what": D.POTION[b.k].n}), time)


# ---------- between the town's store and a bag ----------

## The most of the town's potions of kind k that c's bag has room for.
static func potions_most(c: Dictionary, k := "potion") -> float:
	Inv.ensure_inv(c)
	var room := 0.0
	for it in c.inv:
		if it == null:
			room += D.BAG.stack
		elif it.k == k:
			room += maxf(0, D.BAG.stack - it.get("q", 0.0))
	return minf(potion_stock(k), room)


## Packs n of the town's potions of kind k into c's bag: all of them, or none. Returns what to tell
## the player, or "".
static func pack_potion(c: Dictionary, n := 1, k := "potion") -> String:
	if n < 1 or potion_stock(k) < n:
		return Words.t("inv.noPotion")
	if potions_most(c, k) < n:
		return Words.t("inv.full")
	St.S.res[k] -= Inv.bag_add(c, k, n)
	return ""


## One potion from bag slot i goes back to the town; true while some are left in that slot.
static func return_potion(c: Dictionary, i: float) -> bool:
	var it: Dictionary = c.inv[i]
	it.q = it.get("q", 0.0) - 1
	St.S.res[it.k] = St.S.res.get(it.k, 0.0) + 1
	if it.q > 0:
		return true
	c.inv[i] = null
	return false


# ---------- moved ----------
# (Which potion is drunk in a fight: rules/battle/potions.gd.)

## moved: call rules/battle/potions.gd
static func is_potion(it: Variant) -> bool:
	return Fight.is_potion(it)
