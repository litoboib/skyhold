## Leading the party with a held stick or held keys (the march in js/keys.js), in the dungeon, the Mist and the street. A
## steady thumb says nothing new, so the short step ahead is renewed here, in battle time. While anyone casts or dodges the
## march waits, touching nothing, and then goes on by itself; whoever leads now is the one who walks. A fight that begins
## stops the step they were on and no more: the thumb still down walks on. When whoever leads falls, the next one walks on
## (the owner, 27 December 2026). A new order ends it: then it takes a new touch.
##   steer([x, y])   the thumb points that way (one long); steer(null): it lifted
##   picture()       in every picture, before the battle's step
##   go_on()         after a dash the player steered
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Delve := preload("res://rules/battle/delve.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const STRIDE := 48.0  # how far ahead each step of a march is ordered
const EVERY := 0.2  # seconds between a march's steps


class March:
	extends RefCounted
	var raid: F.Battle
	var leader: F.Body
	var orders := []
	var dest: Variant
	var own := false  # R.dest is this march's. (An order from elsewhere may have set another: that one stays.)
	var auto := false
	var fought := false
	var last := -INF


static var dir: Variant = null  # the way the player steers now, or null
static var _march: March = null


## The way the player steers, as an angle, or NAN (for the attack button).
static func angle() -> float:
	return Num.at2(dir[1], dir[0]) if dir != null else NAN


static func steer(d: Variant) -> void:
	var starting: bool = d != null and dir == null
	dir = d
	if d == null:
		_end(true)
	elif starting:
		_start()


static func go_on() -> void:
	if dir != null:
		_start()


## halt: stop at once, rather than finish the last short step.
static func _end(halt: bool) -> void:
	var m := _march
	if halt and m and m.own and F.R == m.raid and is_same(F.R.dest, m.dest):
		F.R.dest = null
	_march = null


static func _start() -> void:
	_end(false)
	var R := F.R
	if not R:
		return
	var m := March.new()
	m.raid = R
	m.leader = R.lead
	m.orders = R.units.map(func(u: F.Body) -> Variant: return u.order)
	m.dest = R.dest
	m.auto = R.mist != null and R.mist.get("auto", false)
	m.fought = R.fightWas
	_march = m
	picture()


## Whether something else has taken the party over since the last look.
static func _taken(m: March) -> bool:
	var R := F.R
	var auto: bool = R.mist != null and R.mist.get("auto", false)
	if auto and not m.auto:
		return true
	if R.dest != null and not is_same(R.dest, m.dest) and not m.auto:
		return true
	# (Gather tells the others what to do, and leaves the leader to the player.)
	for i in R.units.size():
		var u := R.units[i]
		if (
			not u.dead and u.order and not u.order.get("gather")
			and (i >= m.orders.size() or not is_same(u.order, m.orders[i]))
		):
			return true
	return false


static func _busy(u: F.Body) -> bool:
	return not u.dead and (u.cast != null or u.dash != null or u.evadeUntil > F.R.t)


static func picture() -> void:
	var m := _march
	if not m:
		return
	var R := F.R
	if R != m.raid or R.over:
		_end(true)
		return
	if dir == null:
		_end(false)
		return
	if not R.ex or R.auto or not R.speed or R.packing or _taken(m):
		_end(true)
		return
	var ambush := R.fightWas and not m.fought
	m.fought = R.fightWas
	# (A leader who fell: until the next of them leads, delve_lead in delve.gd.)
	if (
		ambush or R.lead.dead or _busy(R.lead)
		or (R.units.any(_busy) and not Delve.aside_next(dir[0] * STRIDE, dir[1] * STRIDE))
	):
		# They stand while it lasts. (Not for a friend's cast that a step aside does not break off.)
		if m.own:
			R.dest = null
		m.own = false
		m.dest = R.dest
		m.leader = R.lead
		m.last = -INF
	elif m.own and R.dest == null and R.lead == m.leader and not is_same(R.came, m.dest):
		_end(true)
	# (A step already done: this phone draws few pictures, or hung for a moment.)
	elif R.t - m.last >= EVERY or R.lead != m.leader or R.dest == null:
		var before: Variant = R.dest
		nudge(dir[0], dir[1])
		# (There is no way there: nothing was ordered.)
		if R.dest == null or is_same(before, R.dest):
			_end(true)
			return
		m.dest = R.dest
		m.own = true
		m.auto = false
		m.orders = []
		m.leader = R.lead
		m.last = R.t


## A battle step that way (about one long): the selected champion is ordered there; with no one selected, while
## exploring, the party's leader leads there. (Where there is no leader, a town's defense, call this for a key or a push.)
static func nudge(dx: float, dy: float) -> void:
	var R := F.R
	# (With the pack open the party stands still.)
	if not R or R.over or R.packing:
		return
	var s := R.sel if R.sel and not R.sel.dead else null
	if s:
		# (A held stick or key never breaks off a cast.)
		if s.cast:
			return
		# Before a town's defense starts nobody moves yet: each step goes on from the last.
		var from: Variant = s.order if R.brief and s.order and s.order.k == "move" else s
		RaidOrders.raid_order_move(s, from.x + dx * STRIDE, from.y + dy * STRIDE)
	elif R.ex:
		Delve.delve_lead()  # (someone living leads, and the fall of the last is told)
		if R.lead:
			Delve.delve_tap(R.lead.x + dx * STRIDE, R.lead.y + dy * STRIDE, false, false, true)
