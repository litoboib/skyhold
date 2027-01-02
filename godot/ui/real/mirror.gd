# The battle as the 3D view reads it (scenes/battle/): the rules keep it as objects (rules/battle/fight.gd), the
# view reads dictionaries with the names of today's game, and knows a fighter by its dictionary. So everybody has
# one here for as long as the battle lasts, brought up to date before each picture. What the view only reads
# through (the marks on the ground, the map) is handed over as it is.
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Gather := preload("res://rules/battle/gather.gd")
const RaidOrders := preload("res://rules/battle/raidorders.gd")
const RoadSide := preload("res://rules/battle/roadside.gd")

var r: F.Battle
var it := {}  ## the battle, for Battle.show_battle()
var _of := {}  # F.Body: its dictionary


func _init(battle: F.Battle) -> void:
	r = battle
	it = {map = r.map, mode = r.mode, mon = r.mon, fog = r.fog, ex = r.ex, clones = [], units = [], gobs = [], pv = null}
	for g: F.Body in r.gobs:
		_foe(g, of(g))
	fresh()


## The dictionary of a fighter; made when it is first asked for.
func of(b: F.Body) -> Dictionary:
	if not _of.has(b):
		# (kbA: which way they were last struck. The view asks for it, and with Animations off never writes it.)
		var d := {kbA = 0.0}
		_of[b] = d
		_all(b, d)
		if b.c:
			d.c = b.c
			_ours(b, d)
		else:
			_foe(b, d)
	return _of[b]


## A fighter's dictionary for a fighter, and everything else as it is.
func as_seen(v: Variant) -> Variant:
	return of(v) if v is F.Body else v


static func _known(n: float) -> Variant:
	return n if is_finite(n) else null


func _order(b: F.Body, d: Dictionary) -> void:
	var o: Variant = b.order
	if o == null:
		d.order = null
		return
	var now := {k = o.k}
	if o.get("g"):
		now.g = of(o.g)
	if o.has("x"):
		now.x = o.x
		now.y = o.y
	d.order = now


# What everybody has.
func _all(b: F.Body, d: Dictionary) -> void:
	d.x = b.x
	d.y = b.y
	d.hp = b.hp
	d.max = b.max
	d.dead = b.dead
	d.cast = b.cast
	d.hitT = b.hitT
	d.wob = b.wob
	d.snared = b.snared
	d.state = b.state
	d.dots = b.dots
	d.ails = b.ails


# A champion, a shadow, one of the risen or a guard.
func _ours(b: F.Body, d: Dictionary) -> void:
	d.beh = b.beh
	d.rw = b.rw if b.rw else null
	d.guard = b.posted or b.watch
	d.minion = b.minion
	d.sh = b.sh
	d.bubT = b.bubT
	d.hid = b.hid
	d.tag = b.tag
	d.tagT = b.tagT
	d.hots = b.hots
	d.leech = b.leech
	d.wind = b.wind
	d.grit = b.grit
	d.spin = b.spin
	d.stand = b.stand  # (until when their feet are planted for a blow)
	d.step = b.step  # (a tank's step with a swing, or null: they go on facing their blow)
	_order(b, d)


# A monster.
func _foe(b: F.Body, d: Dictionary) -> void:
	d.k = b.k
	d.family = b.family
	d.boss = b.boss
	d.mini = b.mini
	d.act = b.act
	d.charge = b.charge
	d.heads = _known(b.heads)
	d.rage = b.rage
	d.tgt = of(b.tgt) if b.tgt else null
	d.camp = b.camp
	d.aggro = b.aggro
	d.spawnAt = b.spawnAt
	d.breach = b.breach
	d.risen = b.risen
	d.rng = b.rng
	d.taunt = b.taunt
	d.slow = b.slow
	d.daze = b.daze
	d.fury = b.fury
	d.feeble = b.feeble
	d.windup = b.windup
	d.fuse = b.fuse
	d.aim = b.aim
	d.lay = b.lay
	d.guard = _known(b.guard)
	d.rangAt = _known(b.rangAt)
	# (On the goblin road: one asleep until it is woken, and one who walks to and fro; back: on the way back.)
	d.denSleeper = b.denSleeper
	d.patrol = b.patrol
	d.back = b.back
	# (On a side path of it, rules/battle/roadside.gd: its own name as it is to be read, and how it hides until it shows itself.)
	if b.named:
		d.named = RoadSide.gob_name(b)
	if b.role:
		d.hidden = "scarecrow" if RoadSide.stands_still(b) else "trees" if b.role == "drop" and F.R.t < b.spawnAt else ""


## Everything as it stands now.
func fresh() -> void:
	it.t = r.t
	it.speed = r.speed
	it.over = r.over
	it.rest = r.rest
	it.brief = r.brief
	it.dir = r.dir
	it.fog = r.fog
	it.mist = r.mist
	it.fx = r.fx.map(_mark)
	it.txt = r.txt
	it.laid = r.laid
	it.snares = r.snares
	it.buff = r.buff
	it.debuff = r.debuff
	it.units = r.units.map(_bring)
	it.clones = r.clones.map(_bring)
	it.lead = of(r.lead) if r.lead else null
	it.sel = of(r.sel) if r.sel else null
	it.reach = RaidOrders.raid_base_ring(r.sel) if r.sel else null
	it.gathered = Gather.close_on()
	var foes := []
	for g: F.Body in r.gobs:
		var d := of(g)
		# (Of those nobody sees it is enough to know where they are: in the Mist there are hundreds.)
		if g.aggro or _near(g):
			_all(g, d)
			_foe(g, d)
		else:
			d.x = g.x
			d.y = g.y
			d.dead = g.dead
			d.spawnAt = g.spawnAt
			d.aggro = false
		foes.append(d)
	# Those who fight on beyond the street's barricade are only seen: nobody can hurt them.
	for b: F.Body in r.beyond:
		var d := of(b)
		_all(b, d)
		if b.c:
			_ours(b, d)
			it.clones.append(d)
		else:
			_foe(b, d)
			d.aggro = false
			foes.append(d)
	it.gobs = foes


func _bring(b: F.Body) -> Dictionary:
	var d := of(b)
	_all(b, d)
	_ours(b, d)
	return d


# Whether the party sees where it stands.
func _near(g: F.Body) -> bool:
	if r.fog == null:
		return true
	var i := floori(g.y / 30) * r.fog.cols + floori(g.x / 30)
	return i >= 0 and i < r.fog.vis.size() and r.fog.vis[i] == 1


# A mark on somebody stands where they stand.
func _mark(f: Dictionary) -> Dictionary:
	if not f.get("on") is F.Body:
		return f
	var out := f.duplicate()
	out.on = of(f.on)
	return out
