# Leading the party with a held thumb or held keys (js/keys.js). A steady thumb says nothing new, so the short step
# is renewed here, in the battle's own time. While anyone casts or dodges the march waits, touching nothing, and
# then goes on by itself; whoever leads now is the one who walks. A fight that begins stops the step they were on
# and no more. A new order or a leader's death ends it: then it takes a new touch.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Delve := preload("res://rules/battle/delve.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")

const STRIDE := 48.0  # how far ahead each step is ordered
const EVERY := 0.2  # seconds between two steps

var dir := Vector2.ZERO  # the way the player steers, one long, or none
var on := false
var _leader: F.Body
var _orders := []
var _dest: Variant = null
var _own := false  # the battle's goal is this march's (an order from elsewhere may have set another: that stays)
var _walked := false
var _auto := false
var _fought := false
var _last := -INF


## The way they steer as an angle, or NAN.
func angle() -> float:
	return dir.angle() if dir else NAN


func steer(to: Vector2) -> void:
	var starting := to != Vector2.ZERO and dir == Vector2.ZERO
	dir = to
	if not to:
		end(true)
	elif starting:
		start()


## After a dash the player steered: the thumb still held leads on, even where a fight or an order had ended the march.
func again() -> void:
	if dir:
		start()


## halt: stop at once, rather than finish the last short step.
func end(halt: bool) -> void:
	var R := F.R
	if on and halt and _own and R and is_same(R.dest, _dest):
		R.dest = null
	on = false
	_own = false


func start() -> void:
	var R := F.R
	end(false)
	if not R:
		return
	on = true
	_leader = R.lead
	_orders = R.units.map(func(u: F.Body) -> Variant: return u.order)
	_dest = R.dest
	_walked = false
	_auto = R.mist != null and R.mist.auto == true
	_fought = _fights()
	_last = -INF
	step()


static func _fights() -> bool:
	return true if F.R.fightWas else false


# Whether something else has taken the party over since the last look.
func _taken() -> bool:
	var R := F.R
	if _walked and _leader and _leader.dead:
		return true
	if R.mist and R.mist.auto and not _auto:
		return true
	if R.dest and not is_same(R.dest, _dest) and not _auto:
		return true
	# (Gather tells the others what to do, and leaves the leader to the player.)
	for i in R.units.size():
		var u: F.Body = R.units[i]
		if not u.dead and u.order and not u.order.get("gather") and not (i < _orders.size() and is_same(u.order, _orders[i])):
			return true
	return false


static func _busy(u: F.Body) -> bool:
	return not u.dead and (u.cast != null or u.dash != null or u.evadeUntil > F.R.t)


## For every picture, before the battle's step.
func step() -> void:
	var R := F.R
	if not R or R.over:
		return end(false)
	if not dir:
		return
	if not R.ex or R.auto:
		# (Not exploring: the one who is picked is told where to go, over and over.)
		on = false
		if R.brief or R.t - _last >= EVERY or R.t < _last:
			_last = R.t
			nudge()
		return
	if not on:
		return
	if not R.speed or R.packing or _taken():
		return end(true)
	var ambush := _fights() and not _fought
	_fought = _fights()
	if ambush or (R.lead and _busy(R.lead)) or (R.units.any(_busy) and not Delve.aside_next(dir.x * STRIDE, dir.y * STRIDE)):
		# They stand while it lasts. (Not for a friend's cast that a step aside does not break off.)
		if _own:
			R.dest = null
		_own = false
		_dest = R.dest
		_leader = R.lead
		_last = -INF
	elif _own and not R.dest and not is_same(R.came, _dest):
		end(true)
	elif R.t - _last >= EVERY or R.lead != _leader or not R.dest:
		var before: Variant = R.dest
		nudge()
		# (Reaching a monster can give an order to attack instead of a new goal.)
		if not R.dest or is_same(before, R.dest):
			return end(true)
		_dest = R.dest
		_own = true
		_walked = true
		_auto = false
		_orders = []
		_leader = R.lead
		_last = R.t


## A step that way: whoever is picked is ordered there; with nobody picked, exploring, the leader leads there.
func nudge() -> void:
	var R := F.R
	if R.over or R.packing:
		return
	var s: F.Body = R.sel if R.sel and not R.sel.dead else null
	if s:
		if s.cast:  # (a held thumb never breaks off a cast)
			return
		# Before a town's defense starts nobody moves yet: each step goes on from the last.
		var from := Vector2(s.x, s.y)
		if R.brief and s.order and s.order.k == "move":
			from = Vector2(s.order.x, s.order.y)
		RaidOrders.raid_order_move(s, from.x + dir.x * STRIDE, from.y + dir.y * STRIDE)
	elif R.ex:
		Delve.delve_lead()
		if R.lead:
			Delve.delve_tap(R.lead.x + dir.x * STRIDE, R.lead.y + dir.y * STRIDE)
