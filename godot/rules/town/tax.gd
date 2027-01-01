extends RefCounted
## The tax (js/tax.js). Every champion pays the town TAX.due crystals every TAX.every days from
## their own purse. Whoever cannot goes to jail (jail.gd) for a month, and then works off what is
## missing before any new bill.
##
## None of it comes as a surprise. A week before, whoever will not make it is marked (tax_mark). One
## day before, the game stops and asks (tax_ask): find them work, or pay what is missing from the
## town's money (tax_help). Only the player's answer (tax_told) starts the last day, and nothing
## happens to anyone before a full day has passed since then, in hours the town has really lived.
##
## Whoever is away is not billed there: they are asked about anew at home, and have a day.

const D = preload("data.gd")
const J = preload("js.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Hold = preload("hold.gd")
const Jail = preload("jail.gd")
const Hurt = preload("res://rules/battle/hurt.gd")
const Mode = preload("res://rules/battle/mode.gd")
const Money = preload("money.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")

const HOUR := Clock.HOUR
const DAY := Clock.DAY
const TAX := {
	"due": 1000.0,  # crystals each time
	"every": 30.0,  # days from one bill to the next, and before a newcomer's first
	"mark": 7.0,  # days before the bill that whoever will not make it is marked
}


# ---------- what a champion owes ----------

## The crystals champion c still lacks for their next bill.
# Whether champion c is asked for nothing now: away, or in bed after a fall (a Normal town, rules/battle/hurt.gd).
static func _bill_waits(c: Dictionary) -> bool:
	return Wild.is_away(c.name) or (Mode.NORMAL.tax and Hurt.is_hurt(c))


static func tax_need(c: Dictionary) -> Variant:
	return maxf(0, TAX.due - Money.purse(c)) if c.has("tax") else 0


## What champion c should have put aside by now: a thirtieth of the tax for each day of the month, the
## one in hand included. Nobody spends below it.
static func tax_pace(c: Dictionary, now: Variant = null) -> float:
	if not c.has("tax"):
		return 0
	if now == null:
		now = Clock.world_now()
	var gone: float = TAX.every - J.down((c.tax.at - now) / DAY)
	return J.up(TAX.due * minf(TAX.every, maxf(0, gone)) / TAX.every)


# ---------- the last day of a bill ----------

## When they go to jail if nobody pays. Never before a full day after the question.
static func last_call(b: Dictionary, now: float) -> float:
	return maxf(b.at, b.get("told", now) + DAY)


# Which of these the game must stop and ask about now: from a day before the first of their dates,
# with everyone whose date falls on that same day. None while the town has hours to catch up on.
static func _ask_now(list: Array, now: float) -> Array:
	if St.S.get("hapT", 0.0) and now - St.S.hapT >= HOUR:
		return []
	var open := list.filter(func(c): return c.has("tax") and not c.tax.has("told"))
	J.sort_by(open, func(a, b): return a.tax.at - b.tax.at)
	if open.is_empty() or open[0].tax.at - now > DAY:
		return []
	var day := Clock.day_id(open[0].tax.at)
	return open.filter(
		func(c): return c.tax.at - now <= DAY or Clock.day_id(c.tax.at) == day)


# One more hour of the last day; true once it is over.
static func _runs_out(b: Dictionary, time: float) -> bool:
	if not b.has("told") or time <= b.told:
		return false
	b.hours = b.get("hours", 24.0) - 1
	return b.hours <= 0 and time >= last_call(b, time)


# ---------- who is short ----------

## What champion c lacks for their next bill and will not have earned by then either; 0 when they will
## make it. (Someone at work is paid every day, and who is behind the pace spends nothing.)
static func tax_short(c: Dictionary, now: Variant = null) -> Variant:
	var need: Variant = tax_need(c)
	if not need or not c.has("tax") or not Wild.has_job(c.name):
		return need
	if now == null:
		now = Clock.world_now()
	# The town's own hours may begin partway through a clock hour, and pay wages before the tax.
	var last: float = St.S.get("hapT", 0.0)
	if not last or last > now or now - last >= HOUR:
		last = now
	var well: float = c.get("life", {}).get("illUntil", 0.0)
	var wages := 0.0
	var time := last
	while time < c.tax.at:
		var tick := time + HOUR
		if tick >= well and D.PAY.at.has(Clock.hour_of(tick)):
			wages += D.PAY.day / float(D.PAY.at.size())
		time += HOUR
	return 0 if wages >= need else need


## For a champion at home whose bill is near (or past) and who will not make it: { need, left: the
## world time left (ms), told: whether the question has been asked }. Otherwise null.
static func tax_mark(c: Dictionary, now: Variant = null) -> Variant:
	if now == null:
		now = Clock.world_now()
	if not c.has("tax") or _bill_waits(c) or c.tax.at - now > TAX.mark * DAY:
		return null
	var need: Variant = tax_short(c, now)
	if not need:
		return null
	return {"need": need, "left": maxf(0, last_call(c.tax, now) - now), "told": c.tax.has("told")}


## Who the game must stop and ask about now: whoever is at home and will not make it.
static func tax_ask(now: Variant = null) -> Array:
	if now == null:
		now = Clock.world_now()
	return _ask_now(St.all_c().filter(
		func(c): return not _bill_waits(c) and tax_short(c, now) > 0), now)


# ---------- the player's answer ----------

## Whether the town can pay for champion c now: they are short, at home, and it is the day before
## their bill or later.
static func can_help(c: Dictionary, now: Variant = null) -> bool:
	if now == null:
		now = Clock.world_now()
	return (
		c.has("tax")
		and tax_need(c) > 0
		and not _bill_waits(c)
		and Clock.day_id(c.tax.at) <= Clock.day_id(now + DAY))


## The player has seen the question about these champions and leaves it to them to earn the rest: the
## last day begins.
static func tax_told(list: Array) -> void:
	var now := Clock.world_now()
	var asked := tax_ask(now)
	for c in list:
		if c.has("tax") and J.has(asked, c):
			c.tax.told = now
			c.tax.hours = 24.0
	St.save()


## The town pays what champion c lacks, and their bill is settled at once. Their own crystals go to the
## town as always; the town's are gone. False when it is not the time, or the town cannot.
static func tax_help(c: Dictionary) -> bool:
	var need: Variant = tax_need(c)
	var own: Variant = TAX.due - need
	if not can_help(c) or not Money.town_pay(need):
		return false
	Money.pays(c, own)
	Money.town_gain(own)
	_settle(c)
	Hold.report_town(Words.t("tax.news.helped", {"name": c.name, "n": need}))
	St.save()
	return true


# ---------- the hourly count ----------

## A month from now is champion c's next bill: they are new here, or have paid off a debt.
static func first_bill(c: Dictionary, time: Variant = null) -> void:
	c.tax = {"at": (Clock.world_now() if time == null else time) + TAX.every * DAY}


# This bill is paid. The next comes a month after its date, however late the money was.
static func _settle(c: Dictionary) -> void:
	c.tax = {"at": c.tax.at + TAX.every * DAY}


## One hour of the town, once its wages are in: new bills, payments, and jail for whoever is out of
## time.
static func tax_hour(time: float) -> void:
	# (No hour of the town passes in a battle, and none may ever count: work pays nothing in it.)
	if St.busy:
		return
	var short := []
	var paid := 0.0
	for c in St.all_c():
		# (In jail, or working off what they could not pay: no new bill until that is done.)
		if c.has("jail") or c.get("owes", 0.0):
			continue
		if not c.has("tax"):
			first_bill(c)
		var b: Dictionary = c.tax
		if _bill_waits(c):
			# What the player was told before counts no more: they are asked again at home.
			c.tax = {"at": b.at}
		elif time >= b.at and Money.pays(c, TAX.due):
			paid += TAX.due
			_settle(c)
		elif _runs_out(b, time) and tax_need(c):
			short.append(c)
	if paid:
		Money.town_gain(paid)
		Hold.report_town(Words.t("tax.news.paid", {"n": paid}), time)
	if short.size():
		Jail.send_to_jail(short, time)
	Jail.jail_hour(time)
