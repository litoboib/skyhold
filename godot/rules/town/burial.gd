extends RefCounted
## Every death passes through here (js/burial.js): in a battle, defending the town, on a trip into the
## Mist and in the promotion rite. The fallen never return.
##   die(c, how)          someone dies in the town itself (the promotion rite)
##   fell_in_battle(r)    someone has fallen in a battle that is still going on: saved at once
##   bury(dead, how)      the burial itself, for the ends of battles and trips
##   bury_left()          as the game opens: whoever is known to have fallen but is alive in the
##                        saved town (a battle the app was closed in, a save that was refused)
## Whoever calls die() or bury() saves the town afterwards.

const D = preload("data.gd")
const J = preload("js.gd")
const Dice = preload("res://rules/core/dice.gd")
const St = preload("state.gd")
const Clock = preload("clock.gd")
const Hold = preload("hold.gd")
const Inv = preload("res://rules/core/inventory.gd")
const Notes = preload("deathnote.gd")
const Rel = preload("res://rules/core/relationships.gd")


# Who champion c was, for the memorial: what the town forgets once they are gone from it.
static func _remembered(c: Dictionary) -> Dictionary:
	var bonds := []
	for o in St.all_c():
		if o.name != c.name:
			bonds.append({"n": o.name, "v": Rel.rel_v(c.name, o.name)})
	J.sort_by(bonds, func(a, b): return b.v - a.v)
	var who := {}
	for k in ["id", "role", "star", "pers", "hero", "legend", "el", "model", "skin", "look", "memories"]:
		who[k] = c.get(k)
	who.partner = c.get("life", {}).get("partner")
	who.married = c.get("life", {}).get("married")
	var names := func(l: Array) -> Variant:
		return l.slice(0, 4).map(func(b): return b.n) if l.size() else null
	who.friends = names.call(bonds.filter(func(b): return b.v >= 30))
	var rivals := bonds.filter(func(b): return b.v <= -30)
	rivals.reverse()
	who.rivals = names.call(rivals)
	return J.lean(who)


## The dead leave the party, the reserve and the trip, their names join the fallen with who they were,
## and the town mourns them. Gives those who were still living: nobody is buried twice. how: the same
## for all of them, or a function of each; of someone who fell in a battle it is known since then
## (S.slain).
static func bury(dead: Array, how: Variant) -> Array:
	var S := St.S
	# (A battle hands over copies: the town's own champions are the ones to bury.)
	var now := dead.filter(func(c): return St.champion(c.name) != null)
	if now.is_empty():
		return now
	var names := now.map(func(c): return c.name)
	var graves := []
	for c in now:
		var own: Dictionary = St.champion(c.name)
		var fell := {"at": S.get("wt", 0.0)}
		fell.merge(how.call(c) if how is Callable else how, true)
		var known := false
		for s in S.get("slain", []):
			if s.n == c.name:
				known = true
				fell.merge(s, true)
				fell.erase("n")
				break
		Notes.note_death(own, fell, known)
		var grave := {"n": c.name, "r": c.get("cls", D.ROLE[c.role])}
		grave.merge(fell)
		grave.who = _remembered(own)
		graves.append(grave)
	S.fallen = S.get("fallen", []) + graves
	S.champs = S.champs.filter(func(c): return not names.has(c.name))
	S.bench = S.get("bench", []).filter(func(c): return not names.has(c.name))
	if S.has("trip"):
		S.trip.team = S.trip.team.filter(func(n): return not names.has(n))
	if S.has("slain"):
		S.slain = S.slain.filter(func(s): return not names.has(s.n))
		if S.slain.is_empty():
			S.erase("slain")
	for c in now:
		Hold.record_loss(c)
	return now


## What a champion wore and carried.
static func worn(c: Dictionary) -> Array:
	return (c.get("eq", {}).values() + c.get("inv", [])).filter(func(it): return it != null)


static func _heir(it: Dictionary, c: Dictionary) -> void:
	if it.has("saga"):
		it.saga.heir = c.name


## Who fell at home left their gear there: all of it goes to the stash.
static func gear_home(c: Dictionary) -> void:
	for it in worn(c):
		_heir(it, c)
		Inv.stash_add(it)


## Who fell far away: one time in four, some of their gear is found.
static func gear_found(c: Dictionary) -> Array:
	var all := worn(c)
	if all.is_empty() or Dice.rand() >= 0.25:
		return []
	Dice.shuffle(all)
	var got := all.slice(0, 1 + Dice.rnd(all.size()))
	for it in got:
		_heir(it, c)
		Inv.stash_add(it)
	return got


## Champion c dies in the town, whatever of. Their gear goes to the stash. Gives a line for each friend
## who mourns them. The caller saves.
static func die(c: Dictionary, how: Dictionary) -> Array:
	if bury([c], how).is_empty():
		return []
	gear_home(c)
	return Rel.grief_for(c.name, 1)


## How unit u of battle or trip r fell.
static func fell_how(r: Dictionary, u: Variant = null) -> Dictionary:
	var home: bool = r.get("mode", "") in ["defense", "street"]
	var mist: Variant = r.get("mist")
	var out := {"L": 1.0 if mist else r.LS}
	if home:
		out.town = 1.0
	out.by = (
		"defence" if home
		else "fight" if not mist
		else "hunger" if u != null and u.get("hunger", 100.0) <= 0
		else "trip")
	out.foe = u.get("foe") if u != null else null
	out.zone = mist.get("region") if mist else null
	out.with = r.units.filter(func(o): return not is_same(o, u)).map(func(o): return o.name)
	out.at = St.S.get("wt", 0.0)
	return J.lean(out)


## Whoever has just fallen in battle r, which is not over: the town is saved with their death in it
## (S.slain) before the fight goes on. The end of the battle buries them with everything else it
## brings; if the app is closed first, bury_left does. (A trip buries its dead itself: trip.gd.)
static func fell_in_battle(r: Dictionary) -> void:
	var now: Array = r.units.filter(
		func(u): return u.get("dead", false) and not u.get("told", false))
	if now.is_empty():
		return
	for u in now:
		u.told = true
		var how := fell_how(r, u)
		Notes.note_death(u.c, how)
		var slain := {"n": u.c.name}
		slain.merge(how)
		St.S.slain = St.S.get("slain", []) + [slain]
	St.save()


# ---------- as the game opens ----------

## Champion u of a battle or a trip was buried elsewhere: they lie down in it too.
static func lie_down(u: Dictionary) -> void:
	u.hp = 0.0
	u.dead = true
	u.buried = true
	u.told = true


## The town as it was loaded: whoever fell in a battle that was cut short, or is named in a death note,
## is buried, as at the end of the battle they fell in. The rest of that battle never happened. (What
## someone on a trip wore may still be found at its end.) Gives their names.
static func bury_left() -> Array:
	var S := St.S
	var who := []
	var hows := []
	for s in S.get("slain", []):
		var c: Variant = St.champion(s.n)
		if c != null and not J.has(who, c):
			var how: Dictionary = s.duplicate()
			how.erase("n")
			who.append(c)
			hows.append(how)
	for d in Notes.read_notes():
		var c: Variant = Notes.named(d)
		if c != null and not J.has(who, c):
			who.append(c)
			hows.append(d.how)
	var away: Array = S.get("trip", {}).get("team", []).duplicate()
	bury(who, func(c): return hows[J.index_of(who, c)])
	for i in who.size():
		var c: Dictionary = who[i]
		for r in [St.battle, St.trip]:
			if r != null:
				for u in r.units:
					if u.name == c.name and not u.get("dead", false):
						lie_down(u)
		# (Level 0 is the town itself.)
		if not hows[i].get("L", 0.0) or hows[i].get("by", "") in ["defence", "rite"]:
			gear_home(c)
		elif not away.has(c.name):
			gear_found(c)
	for c in who:
		Rel.grief_for(c.name, 1)
	if who.size():
		St.save()
	S.erase("slain")
	return who.map(func(c): return c.name)
