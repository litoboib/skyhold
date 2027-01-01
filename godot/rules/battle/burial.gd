## Every death passes through here (js/burial.js). In a Hardcore town the fallen never return. This is also the one
## gate where a Normal town (mode.gd) differs: bury() sends whoever fell there to their bed instead (hurt.gd), and gives
## only those who are truly dead.
##   die(c, how)           someone dies in the town itself (the promotion rite)
##   fell_in_battle(r)     someone has fallen in a battle that is still going on: saved at once
##   bury(dead, how)       the burial itself, for the ends of battles and trips
##   bury_left()           as the game opens: who fell in a battle the app was closed in
## Whoever calls die() or bury() saves the town afterwards. (The death notes beside the save, js/deathnote.js, belong to
## whoever keeps the files: Link.note_death is told of each death, Link.left_notes gives what the notes say.)
extends RefCounted

const Text := preload("res://rules/core/text.gd")
const F := preload("res://rules/battle/fight.gd")
const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Inventory := preload("res://rules/core/inventory.gd")
const Rel := preload("res://rules/core/relationships.gd")
const Link := preload("res://rules/battle/townlink.gd")
const Trip := preload("res://rules/battle/trip.gd")
const Mode := preload("res://rules/battle/mode.gd")
const Hurt := preload("res://rules/battle/hurt.gd")


## Who champion c was, for the memorial: what the town forgets once they are gone from it.
static func _remembered(c: Dictionary) -> Dictionary:
	var friends := []
	var rivals := []
	for o: Dictionary in State.all_c():
		if o.name != c.name:
			var bond := {n = o.name, v = Rel.rel_v(c.name, o.name)}
			if bond.v >= 30:
				friends.append(bond)
			elif bond.v <= -30:
				rivals.append(bond)
	var got := {}
	for k: String in ["id", "role", "star", "pers", "hero", "legend", "el", "model", "skin", "look", "memories"]:
		if c.get(k) != null:
			got[k] = c[k]
	for k: String in ["partner", "married"]:
		if c.get("life") and c.life.get(k) != null:
			got[k] = c.life[k]
	var names := func(list: Array, more: Callable) -> Array:
		return Num.steady(list, more).slice(0, 4).map(func(b: Dictionary) -> String: return b.n)
	if friends:
		got.friends = names.call(friends, func(a: Dictionary, b: Dictionary) -> bool: return a.v > b.v)
	if rivals:
		# (The worst first; of equals the later one, as the turned-round list of today's game has them.)
		rivals.reverse()
		got.rivals = names.call(rivals, func(a: Dictionary, b: Dictionary) -> bool: return a.v < b.v)
	return got


## The dead leave the party, the reserve and the trip, their names join the fallen with who they were, and the town
## mourns them. Gives those who were still living and are now dead: nobody is buried twice, and in a Normal town nobody
## is: they wake at the inn, hurt. how: the same for all of them, or a function of each; of someone who fell in a battle
## it is known since then (S.slain).
static func bury(dead: Array, how: Variant) -> Array:
	var S := State.S
	# (A battle hands over copies: the town's own champions are the ones to bury.)
	var living := {}
	for c: Dictionary in State.all_c():
		living[c.name] = c
	var down := dead.filter(func(c: Dictionary) -> bool: return living.has(c.name))
	if not down:
		return down
	var names := down.map(func(c: Dictionary) -> String: return c.name)
	var hows := func(c: Dictionary) -> Dictionary: return how.call(c) if how is Callable else how
	var note := func(c: Dictionary) -> Variant:
		return F.first(S.get("slain", []), func(s: Dictionary) -> bool: return s.n == c.name)
	# (Of someone who fell in a battle it is known since then whether they live.)
	var lives := func(c: Dictionary) -> bool:
		var s: Variant = note.call(c)
		return (true if s.get("soft") else false) if s else Mode.is_normal()
	var hurt := down.filter(lives)
	var now := down.filter(func(c: Dictionary) -> bool: return not hurt.has(c))
	if hurt:
		Hurt.carry_home(hurt.map(func(c: Dictionary) -> Dictionary:
			var s: Variant = note.call(c)
			var at: Variant = s.get("at") if s else null
			return {c = living[c.name], at = at if at else hows.call(c).get("at")}))
	var graves := []
	for c: Dictionary in now:
		var own: Dictionary = living[c.name]
		var known: Variant = note.call(c)
		var fell := {at = S.get("wt")}
		fell.merge(hows.call(c), true)
		if known:
			var slain: Dictionary = known.duplicate()
			slain.erase("n")
			fell.merge(slain, true)
		Link.note_death.call(own, fell, known != null)
		var cls: Variant = c.get("cls")
		var grave := {n = c.name, r = cls if cls else Tables.of("champions").ROLE[c.role]}
		grave.merge(fell, true)
		grave.who = _remembered(own)
		graves.append(grave)
	if now:
		var gone := now.map(func(c: Dictionary) -> String: return c.name)
		var stays := func(c: Dictionary) -> bool: return not gone.has(c.name)
		S.fallen = S.get("fallen", []) + graves
		S.champs = S.champs.filter(stays)
		S.bench = S.get("bench", []).filter(stays)
	if S.get("trip"):
		S.trip.team = S.trip.team.filter(func(n: String) -> bool: return not names.has(n))
	if S.has("slain"):
		S.slain = S.slain.filter(func(s: Dictionary) -> bool: return not names.has(s.n))
		if not S.slain:
			S.erase("slain")
	for c: Dictionary in now:
		Link.record_loss.call(c)
	return now


## What a champion wore and carried.
static func worn(c: Dictionary) -> Array:
	var all: Array = c.eq.values() if c.get("eq") else []
	if c.get("inv"):
		all += c.inv
	return all.filter(func(it: Variant) -> bool: return it != null)


static func _heir(it: Dictionary, c: Dictionary) -> void:
	if it.get("saga"):
		it.saga.heir = c.name


## Who fell at home left their gear there: all of it goes to the stash.
static func gear_home(c: Dictionary) -> void:
	for it: Dictionary in worn(c):
		_heir(it, c)
		Inventory.stash_add(it)


## Who fell far away: one time in four, some of their gear is found.
static func gear_found(c: Dictionary) -> Array:
	var all := worn(c)
	if not all or Dice.rand() >= 0.25:
		return []
	Dice.shuffle(all)
	var got := all.slice(0, 1 + Dice.rnd(all.size()))
	for it: Dictionary in got:
		_heir(it, c)
	for it: Dictionary in got:
		Inventory.stash_add(it)
	return got


## What is found of the gear of these who fell far away, in words.
static func gear_found_line(fell: Array) -> String:
	var rec := []
	var had := false
	for d: Dictionary in fell:
		var n := worn(d).size()
		if not n:
			continue
		had = true
		var got := gear_found(d).size()
		if got:
			rec.append(Text.t(
				"raid.allGear" if got == n and n > 1 else "raid.someItems" if n > 1 else "raid.someItem",
				{got = got, name = d.name, n = n}
			))
	if rec:
		return Text.t("raid.recovered", {items = Text.joined(rec, Text.t("raid.and"))})
	return Text.t("raid.gearLost") if had else ""


## Champion c dies in the town, whatever of. Their gear goes to the stash. Gives a line for each friend who mourns them.
## In a Normal town they are hurt instead. The caller saves.
static func die(c: Dictionary, how: Dictionary) -> Array:
	if not bury([c], how):
		return []
	gear_home(c)
	return Rel.grief_for(c.name, 1)


## How champion u of battle or trip r fell.
static func fell_how(r: F.Battle, u: F.Body = null) -> Dictionary:
	var home := r.mode == "defense" or r.mode == "street"
	var how := {L = 1.0 if r.mist else r.LS, by = "defence", at = State.S.get("wt")}
	if home:
		how.town = 1.0
	elif not r.mist:
		how.by = "fight"
	else:
		how.by = "hunger" if u and u.hunger <= 0 else "trip"
	if u and u.foe:
		how.foe = u.foe
	if r.mist and r.mist.get("region"):
		how.zone = r.mist.region
	how.with = []
	for o in r.units:
		if o != u:
			how.with.append(o.name)
	return how


## Whoever has just fallen in battle r, which is not over: the town is saved with their death in it (S.slain) before the
## fight goes on. The end of the battle buries them with everything else it brings.
static func fell_in_battle(r: F.Battle) -> void:
	var any := false
	for u in r.units:
		if not u.dead or u.told:
			continue
		any = true
		u.told = true
		# (A death note is for the dead alone: whoever wakes hurt is only in the save.)
		var soft := Mode.is_normal()
		if not soft:
			Link.note_death.call(u.c, fell_how(r, u), false)
		var slain := {n = u.c.name}
		slain.merge(fell_how(r, u))
		if soft:
			slain.soft = 1.0
		State.S.slain = State.S.get("slain", []) + [slain]
	if any:
		State.save()


## Champion u of a battle or a trip was buried elsewhere: they lie down in it too.
static func lie_down(u: F.Body) -> void:
	u.hp = 0.0
	u.dead = true
	u.buried = true
	u.told = true


## Those known to have fallen are buried now, together, as at the end of the battle they fell in. The rest of that battle
## never happened. (What someone on a trip wore may still be found at its end.) list: [champion or null, how] of each.
## Gives their names.
static func bury_now(list: Array) -> Array:
	var hows := {}
	var dead := []
	for one: Array in list:
		if one[0] and not hows.has(one[0].name):
			hows[one[0].name] = one[1]
			dead.append(one[0])
	var away: Array = State.S.trip.team.duplicate() if State.S.get("trip") else []
	var all := dead
	dead = bury(all, func(c: Dictionary) -> Dictionary: return hows[c.name])
	for c: Dictionary in all:
		for r: F.Battle in [F.R, Trip.trip()]:
			if r:
				for u in r.units:
					if u.name == c.name and not u.dead:
						lie_down(u)
		if not dead.has(c):
			continue  # (hurt: what they wore is still theirs)
		# (Level 0 is the town itself.)
		var how: Dictionary = hows[c.name]
		if not how.get("L") or how.by == "defence" or how.by == "rite":
			gear_home(c)
		elif not away.has(c.name):
			gear_found(c)
	for c: Dictionary in dead:
		Rel.grief_for(c.name, 1)
	if all:
		State.save()
	return hows.keys()


# A note about this town is only ever written in a Hardcore one: a Normal copy of it is an older one.
static func _heed(notes: Array) -> Array:
	if Mode.is_normal() and notes.any(func(d: Array) -> bool: return d.size() > 2 and d[2] == State.S.get("id")):
		Mode.hardened()
		State.save()
	return notes


## The town as it was loaded: whoever fell in a battle that was cut short, or is named in a death note beside the save, is
## buried (or hurt, in a Normal town). Gives their names.
static func bury_left() -> Array:
	var notes := _heed(Link.left_notes.call())
	var dead := notes.map(func(d: Array) -> Variant: return d[0].name if d[0] else null)
	# (An older copy, from when the town was Normal, may only know that they were hurt.)
	State.S.slain = State.S.get("slain", []).filter(func(s: Dictionary) -> bool: return not (s.get("soft") and dead.has(s.n)))
	var list := []
	for s: Dictionary in State.S.slain:
		var how := s.duplicate()
		how.erase("n")
		list.append([F.first(State.all_c(), func(c: Dictionary) -> bool: return c.name == s.n), how])
	list.append_array(notes)
	var names := bury_now(list)
	State.S.erase("slain")
	return names
