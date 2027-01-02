## The battle in progress and what it is made of (R in js/raid.js, there an object with no fixed shape). This file
## needs nothing of the others, so every rule can hold it.
##   const F := preload("res://rules/battle/fight.gd")          var R := F.R          for u: F.Body in R.units: ...
## The names are those of js/. A spot is a Dictionary {x, y}; a number that is not known yet is NAN or -INF.
extends RefCounted

## What the elements look like.
const RELEM := {fire = "#ff7b22", water = "#4fb3ff", earth = "#b08a5a", wind = "#bfe8d0", lightning = "#ffe14d"}

## The battle in progress, or null.
static var R: Battle = null


## A champion, a monster, a shadow or one of the risen. Which of these fields mean something depends on which it is.
class Body:
	extends RefCounted
	# everyone
	var c := {}  # the champion of the save (also of the shadows and the dead who serve them); {}: a monster
	var name := ""
	var x := 0.0
	var y := 0.0
	var face := 0.0  # the way they look (radians)
	var hp := 0.0
	var max := 0.0
	var atk := 0.0
	var def := 0.0
	var spd := 0.0
	var cd := 0.0  # seconds until the next blow
	var dead := false
	var hitT := 0.0  # just hit: for the flash
	var pth: Variant = null  # the way round corners under way: {tx, ty, t, pts}
	var pin := 0.0
	var mire := 0.0
	var mirePace := 1.0
	var snared := 0.0
	var dots := []  # what bleeds: {id, amt, left, next, from}
	var ails := []  # ailments: {id, amt, left, next, from}
	var cast: Variant = null  # a healer's {tgt, amt, left, n, full}; a shaman's {from, end}

	# champions (and shadows)
	var beh := ""  # tank, melee, ranged, healer
	var clone := false
	var minion := false  # one of a necromancer's dead
	var watch := false  # the guard of the opening's street (guard there)
	var life := 0.0
	var sh := 0.0  # Vigor's shield
	var bub := 0.0  # Shield Bubble
	var bubT := 0.0
	var rune := {}  # {spd, crit, els}
	var rw := {}  # the bow or crossbow; {}: none
	var scd := 0.0  # seconds until the next skill
	var sup := 0.0
	var tag := ""  # the word over their head
	var tagT := 0.0
	var retreat := false
	var wentHome := false  # carried home from a trip, alive (wear.gd)
	var hcd := {}  # seconds until each skill
	var hgcd := 0.0
	var bagCd := 0.0
	var wcd := 0.0
	var ccd := 0.0
	var bcd := 0.0
	var kcd := 0.0
	var rcd := 0.0
	var wall := 0.0
	var hid := 0.0
	var calm := 0.0
	var ambush := 0.0
	var manual := false
	var order: Variant = null  # {k: attack | move | hold, g, x, y, idle, placed, gather, bash}
	var hots := []
	var leech: Variant = null
	var wind: Variant = null
	var regenIn := NAN
	var grit := 0.0
	var gritBy := 0.0
	var spin: Variant = null
	var rush: Variant = null
	var dash: Variant = null  # {x, y, end}
	var aimAt: Variant = null  # the spot the player aims at while a skill is cast
	var held := 0.0
	var evadeUntil := 0.0
	var readyStep := 0.0
	var steady := 0.0
	var stand := 0.0  # until when their feet are planted for a blow
	var blow: Variant = null  # a tank's last swing: {i, at} (tankswings.gd)
	var step: Variant = null  # and the step it takes them: {a, left}
	var saved := false
	var hits := 0.0
	var foe := ""  # what felled them
	var diedAt := -1
	var told := false  # their fall is written in the save
	var buried := false
	var posted := false  # a guard of the town, at a dungeon break (guard there)
	var state := ""
	var kites := 0.0
	# where they stand and walk
	var slot := {side = 0.0, depth = 0.0}
	var stance := ""
	var home: Variant = null
	var post: Variant = null
	var from: Variant = null
	var tether: Variant = null
	var led := false  # walked about by the player in this fight
	var fights: Body = null
	var hunt: Body = null  ## the shooter they go after off their leash (delve.gd)
	var foughtAt := -9.0
	var notice := 0.0
	var pressed := false
	var round := false
	var moving := false
	var way := NAN
	var flank: Variant = null
	var wary: Variant = null
	var out: Variant = null
	var go := 0.0
	var side := NAN
	var heads := NAN
	var knows := NAN
	var cut := 0.0
	var drop := false
	var shared: Variant = null
	var starts := 0
	var missed := 0.0
	var restAt: Variant = null
	var react := 0.0
	var amble := ""
	var best := INF
	var vain := 0.0
	var strolled := -9.0
	var tried: Variant = null
	# of a Guardian's path (pathfight.gd)
	var brace: Variant = null  # Stand Fast: {n, at, primed}
	var debt := []  # Borrowed Time: wounds still to land, the oldest first: {amt, left, from: {k} or null}
	var bells := 0  # Soul Reservoir
	var bar := 0.0  # a barrier: what it still holds
	var barBy := ""  # ... the skill it is of
	var barT := 0.0  # ... and for how long
	var barBurst: Variant = null  # ... and what it does when a blow breaks it: {u, pow, r} (pathspells.gd)
	var chains: Variant = null  # a Hellbinder's pact: {left, on, echoes} (chains.gd)
	var lit: Variant = null  # a Storm Thief's name: {g, left, at, pow, every, hit} (stormname.gd)
	var shots := 0  # plain shots made, towards the one that goes through all (pathspells.gd)
	# of a healer's path
	var march: Variant = null  # Pilgrim's March: {left, faster, slows} (pathheals.gd)
	var bud: Variant = null  # a Briarsage's sleeping bud: {u, left} (buds.gd)
	var bloom: Variant = null  # ... and open: {u, amt, ticks, next}
	var growth := 0  # plain shots landed towards the next bud
	var drew: Variant = null  # a Red Doctor's: the health one cast or shot has taken so far (reddoctor.gd)
	var vein: Variant = null  # on a monster, an open vein: {u, left, K, paid}
	var crumbs: Variant = null  # on a monster: hits towards crumbling, by champion (crumble.gd)
	var fort: Variant = null  # Iron Fortress and its like: {id, left, takes, ally, r}
	var firm: Variant = null  # an ultimate's own protection: {id, left, takes}
	var refuse: Variant = null  # Refuse Death: {id, left}
	var pact: Variant = null  # Death Grip: {id, left, share, room, r}
	var blows := 0  # towards every third attack
	var reprise := 0.0  # Reprisal's seconds
	var wins := 0  # towards Red Reckoning
	var reckon := false
	# in the Mist
	var hunger := 100.0
	var unfed := false

	# monsters
	var k := ""  # its kind (Tables.MONSTER)
	var family := ""  # in the Mist, where two meet; else R.mon
	var boss := false
	var mini := false  # a boss too, a smaller one (troll.gd)
	var captain := false
	var camp := 0
	var pack := -1
	var wing := 0
	var hx := 0.0
	var hy := 0.0
	var agi := 0.0
	var mcd := 0.0
	var rng := 0.0
	var spawnAt := 0.0
	var aggro := false
	var tgt: Body = null
	var taunt := 0.0
	var threat := {}  # who has angered it, how much: {Body: float}
	var slow := 0.0
	var wob := 0.0
	var windup: Variant = null  # the red circle: {target, x, y, radius, from, end}
	var warned := false
	var lastHit: Variant = null
	var comboAt := 0.0
	var gash: Body = null
	var shove: Variant = null
	var daze := 0.0
	var fury := 0.0
	var feeble := 0.0
	var feebleBy := 0.0
	var chantAt := NAN
	var fuse: Variant = null
	var guard := NAN  # where its shield points
	var rangAt := -INF
	var lay: Variant = null
	var layAt := 0.0
	var lurk := 0.0
	var aim: Variant = null  # the line it aims along
	var aimNext := NAN  # when it aims next (aimAt there)
	var next := {}  # when the troll may do each of his moves again
	var act := ""  # the move he is at: slam, sack, charge
	var thrown := false
	var charge: Variant = null  # his run: {hit, left}
	var sweepAt := NAN  # when the warchief may sweep again (warchief.gd)
	var horns := 0  # how often he has lifted his horn
	var rage := false
	var called := false  # by that horn
	var gateT := 0.0
	var breach := false
	var patrol: Variant = null  # on the road: walks from its place to this spot and back, until it wakes
	var back := false  # ... and is on the way back
	var denSleeper := false  # sleeps until its lookout, or a blow, wakes it
	# what a Guardian's path has done to it (pathfight.gd)
	var drag := 0.0  # walks slower for so long
	var dragPace := 1.0
	var cowed := 0.0  # does less to all but cowedBy
	var cowedBy: Body = null
	var cowedTo := 1.0
	var marked := 0.0  # Blood Strike
	var markedBy: Body = null
	var markedFor := 0.0
	# on a side path of the road (roadside.gd)
	var named := ""  # its own name: sackfingers, bramble
	var role := ""  # scarecrow, lookout, drop
	var ready := false  # on its guard: notices the party from further off
	var unready := false  # off its guard: needs a moment once it notices
	var sprung := false  # the scarecrow has moved
	var flee := false  # running to its friends
	var fled := false  # ... which it does once
	var horned := false  # the lookout has lifted his horn
	var risen := false
	var crystals := 0.0
	var returning := false
	var hunting := false
	var elite := ""  # what a job calls it, if it is one (js/contracts.js)
	var asleep := false
	var downAt := NAN
	var more := {}  # what only one place knows of it (a find in the Mist, the opening's street)

	## Lets go of everybody it knows (Godot frees a thing only when nothing points at it).
	func clear() -> void:
		order = null
		cast = null
		rush = null
		dash = null
		flank = null
		out = null
		wary = null
		fights = null
		hunt = null
		tgt = null
		threat = {}
		cowedBy = null
		markedBy = null
		lastHit = null
		gash = null
		windup = null
		aim = null
		bud = null
		bloom = null
		vein = null
		barBurst = null
		charge = null
		dots = []
		ails = []
		hots = []
		more = {}
		spin = null
		leech = null
		wind = null
		shove = null
		lay = null
		shared = null
		fuse = null
		gash = null


class Battle:
	extends RefCounted
	var mode := ""  # raid (the goblin town), dungeon, defense, street
	var plan: Variant = null  # {formation, priority}
	var info: Variant = null
	var LS := 1.0  # the dungeon level
	var bn := false
	var mon := ""  # the family that holds it
	var mcd := 1.0
	var map := {}
	var units: Array[Body] = []
	var gobs: Array[Body] = []
	var clones: Array[Body] = []
	var fx := []  # what is to be seen for a moment: {k, x, y, t, ...}
	var txt := []  # the numbers and words that rise: {x, y, s, col, big, t}
	var t := 0.0  # seconds since it began
	var speed := 1.0
	var buff := {}
	var debuff := {}
	var laid := []
	var zones := []
	var snares := []
	var landing := []
	var mute := 0.0
	var used := {}
	var casts := {}
	var sel: Body = null
	var saves := []
	var over := false
	var won := false
	var endT := 0.0
	var msg := ""
	var msgT := 0.0
	var msgNext := ""
	var fellMsg: Variant = null
	var lesson: Variant = null
	var telling: Variant = null
	var killed := 0
	var healed := 0.0
	var regained := 0.0
	var missed := 0
	var broken := 0
	var result := ""
	var brief := ""
	var packing := false
	var breached := 0
	var hot := {}  # what a screen keeps of a battle
	var street: Variant = null  # how far the opening's street is (openingstreet.gd)
	var road: Variant = null  # the road to the goblin town (road.gd): {i, seed, layout, chance}
	var side: Variant = null  # what has happened on its side path (roadside.gd): {line, arch, horn}
	var strikes := []  # strikes of a path's spells still to come (pathspells.gd)
	var tolls := []  # Last Toll's second strikes to come (pathfight.gd): {u, x, y, r, at, pow}
	var candles := []  # circles where friends take less (pathheals.gd): {x, y, r, takes, left}
	var peals := []  # heals of everybody still to come: {u, left, next, K, id, cast}
	var hearts := []  # the Glass Heart's beats to come (reddoctor.gd): {u, left, next, P}
	var roadTown := false  # the goblin town, come to on foot
	var savedAt := 0.0  # when such a battle was last put into the save
	var loot := []  # what lies on the ground of it, only to be seen: {x, y, at, n or gear}
	var beyond := []  # who fights on beyond its barricade
	# exploring
	var ex := false
	var auto := false
	var lead: Body = null
	var dest: Variant = null
	var came: Variant = null
	var pace := 0.0
	var dir := {x = 0.0, y = -1.0}
	var fog: Fog = null
	var chests := []
	var haul := 0.0
	var gear := []  # what the fallen left, the party's once the battle is won (raidhits.gd, _own_loot)
	var trail: Variant = null
	var formed := 0
	var fightWas := false
	## False: no monster is awake, as the step found it, and none has woken since (whoever wakes one says so here). Then nobody
	## need look through them all.
	var noisy := true
	var reached := -1
	var rest := false
	var close := false
	var closing := false
	var closeAt := 0.0
	var closeRest := 0.0
	var fire: Variant = null
	var swing: Variant = null
	var mist: Variant = null  # what is a trip's own (js/mist.js)
	# What all they wear and carry weighs, kept while a step lasts (pack.gd). -1: no step is on; NAN: not weighed yet, or
	# something was taken, used or found since.
	var carried := -1.0
	# the walkable ground, out of map (ground() keeps the two together)
	var grid := PackedByteArray()
	var dcell := PackedInt32Array()
	var cell := 30.0  # how wide a cell of it is
	var cols := 0
	var rows := 0
	var walled := false
	var w := 0.0
	var h := 0.0
	var halls := false  # rooms and corridors, not open land
	var stop := PackedByteArray()  # 1: a wall or a closed door
	var shut := PackedInt32Array()  # how many cells are walls or closed doors above and left of each corner (count_shut)

	func ground(m: Dictionary) -> void:
		map = m
		w = m.w
		h = m.h
		walled = m.has("grid")
		halls = m.has("rooms")
		if walled:
			grid = m.grid
			dcell = m.dcell
			cell = m.get("walkCell", 30.0)
			cols = m.cols
			rows = m.rows
			count_shut()

	## Adds up the walls and the closed doors, so that any stretch of the ground is known to be free of them at once
	## (delvewalk.gd). To be done again whenever a door opens.
	func count_shut() -> void:
		if not walled:
			return
		var wide := cols + 1
		stop.resize(cols * rows)
		shut.resize(wide * (rows + 1))
		shut.fill(0)
		for r in rows:
			var line := 0
			for c in cols:
				var i := r * cols + c
				stop[i] = int(not grid[i] or (dcell[i] >= 0 and not map.doors[dcell[i]].open))
				line += stop[i]
				shut[(r + 1) * wide + c + 1] = shut[r * wide + c + 1] + line

	## Whether any monster is awake.
	func awake() -> bool:
		if not noisy:
			return false
		for g in gobs:
			if g.aggro and not g.dead:
				return true
		return false

	## The battle is over and nobody looks at it any more. Without this its bodies, who know each other, stay in memory.
	func clear() -> void:
		for list: Array in [units, gobs, clones, beyond]:
			for o: Body in list:
				o.clear()
		lead = null
		sel = null
		laid = []
		zones = []
		landing = []
		snares = []
		hot = {}
		street = null
		tolls = []
		beyond = []
		mist = null


## What the party sees (vis) and has seen (seen), a byte for each cell of the ground.
class Fog:
	extends RefCounted
	var cols := 0
	var rows := 0
	var seen := PackedByteArray()
	var vis := PackedByteArray()
	var t := 0.0


## How far a is from b: bodies or spots.
static func rdist(a: Variant, b: Variant) -> float:
	var dx: float = a.x - b.x
	var dy: float = a.y - b.y
	return sqrt(dx * dx + dy * dy)


static func spot(x: float, y: float) -> Dictionary:
	return {x = x, y = y}


## Runs fn with battle r as the battle in progress, then puts back whatever was.
static func with_battle(r: Battle, fn: Callable) -> void:
	var was := R
	R = r
	fn.call()
	R = was


## The first of a list with the smallest key(one) (JavaScript's sort by key, then [0]), or null.
static func least(list: Array, key: Callable) -> Variant:
	var got: Variant = null
	var low := INF
	for one: Variant in list:
		var v: float = key.call(one)
		if v < low or got == null:
			got = one
			low = v
	return got


## The first of a list for which ok(one) holds, or null.
static func first(list: Array, ok: Callable) -> Variant:
	for one: Variant in list:
		if ok.call(one):
			return one
	return null
