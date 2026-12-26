extends RefCounted
## The jail and the debt after it (js/jail.js): where whoever cannot pay the tax goes. What they had
## saved has gone towards it.
##
## In jail a champion does nothing and costs nothing. After JAIL.days they are released and work off
## what they still owe (c.owes): that share of each wage goes to the town, and no new tax falls due
## until it is paid. Without work the debt waits: it never grows, and nobody goes back to jail for
## it. The town can pay it at any time. Nobody is ever lost over the tax.

const J = preload("js.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Defenses = preload("defenses.gd")
const Hold = preload("hold.gd")
const Lodge = preload("lodge.gd")
const Money = preload("money.gd")
const Posts = preload("posts.gd")
const Tax = preload("tax.gd")
const Town = preload("town.gd")
const Words = preload("res://rules/core/text.gd")

const JAIL := {
	"days": 30.0,  # the longest anyone stays
	"share": 0.5,  # of each wage, once they are out, until the debt is paid
}


static func jailed(c: Dictionary) -> bool:
	return c.has("jail")


## The same, by name.
static func in_jail(name: String) -> bool:
	for c in St.all_c():
		if c.name == name and c.has("jail"):
			return true
	return false


## Everyone in jail, who has the least time first.
static func prisoners() -> Array:
	return J.sort_by(St.all_c().filter(jailed), func(a, b): return a.jail.at - b.jail.at)


## World time (ms) champion c still has in jail.
static func jail_left(c: Dictionary) -> float:
	return maxf(0, c.jail.at - Clock.world_now()) if jailed(c) else 0


## The crystals champion c owes for a tax they could not pay: in jail, or working it off.
static func debt(c: Dictionary) -> Variant:
	return c.jail.debt if jailed(c) else c.get("owes", 0.0)


## Everyone out of jail who is working off a debt, who owes the least first.
static func debtors() -> Array:
	return J.sort_by(
		St.all_c().filter(func(c): return c.get("owes", 0.0)), func(a, b): return debt(a) - debt(b))


## They leave the party, their work and their bed.
static func send_to_jail(list: Array, time: float) -> void:
	var S := St.S
	var names := list.map(func(c): return c.name)
	Posts.take_off(names)
	for c in list:
		Posts.drop_post(c.name)
		var saved := minf(Tax.TAX.due, Money.purse(c))
		Money.pays(c, saved)
		Money.town_gain(saved)
		c.jail = {"at": time + JAIL.days * Clock.DAY, "debt": Tax.TAX.due - saved}
		c.erase("tax")
		Hold.report_town(Words.t(
			"jail.news.in", {"name": c.name, "n": c.jail.debt, "days": JAIL.days}), time)
	S.champs = J.without(S.champs, list)
	S.bench = J.without(S.get("bench", []), list) + list
	if S.has("lodge"):
		S.lodge.rooms = S.lodge.rooms.map(func(n): return null if names.has(n) else n)
	_tidy()


static func _tidy() -> void:
	Lodge.lodge_fix()
	Defenses.def_fix()
	Town.job_fix()
	St.save()


## The town pays what champion c still owes, in jail (they walk free at once) or after; their next bill
## comes in a month. False when the town cannot, or they owe nothing.
static func debt_pay(c: Dictionary) -> bool:
	var n: Variant = debt(c)
	if not n or not Money.town_pay(n):
		return false
	Hold.report_town(Words.t(
		"jail.news.free" if jailed(c) else "debt.news.helped", {"name": c.name, "n": n}))
	_settled(c)
	St.save()
	return true


# Nothing is owed any more: a new month begins.
static func _settled(c: Dictionary, time: Variant = null) -> void:
	c.erase("jail")
	c.erase("owes")
	Tax.first_bill(c, time)


## Champion c is paid n crystals for their work. A share of it goes to what they owe, never more than
## that, and reaches the town as the tax does.
static func wage(c: Dictionary, n: float, time: float) -> void:
	Money.earn(c, (n))
	var owes: Variant = c.get("owes", 0.0)
	var part := minf(owes, J.down(n * JAIL.share))
	if not part or not Money.pays(c, part):
		return
	Money.town_gain(part)
	c.owes -= part
	if c.owes:
		return
	_settled(c, time)
	Hold.report_town(Words.t("debt.news.paid", {"name": c.name, "days": Tax.TAX.every}), time)


## One hour of the town: whose month is over is out.
static func jail_hour(time: float) -> void:
	var out := St.all_c().filter(func(c): return jailed(c) and time >= c.jail.at)
	if out.is_empty():
		return
	for c in out:
		c.owes = debt(c)
		c.erase("jail")
		Hold.report_town(Words.t(
			"jail.news.out", {"name": c.name, "days": JAIL.days, "n": c.owes}), time)
	_tidy()
