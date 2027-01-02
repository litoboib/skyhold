## The one time mana potions left a kept town (State._upgrade, 4 to 5; js/oldmana.js, the web's step 15 to 16). There is
## no mana since 1 January 2027, by the owner's word.
extends RefCounted

## What each kind cost at the Apothecary, in crystals. The town gets that for each one it still had, found ones too:
## "Yes, pay the usual price" (the owner, 2 January 2027).
const MANA_POTIONS := {tonicS = 150.0, tonic = 400.0, tonicL = 1000.0}


## Save s without mana potions: in the town's store, the stash and every bag. An order for some that is still at the
## Apothecary is stopped, and gives back what the unfinished ones cost, as Stop does. s.manaPaid: what to tell the
## player (ui/real/game.gd).
static func drop_mana(s: Dictionary) -> Dictionary:
	var worth := [0.0]
	# (Whoever fell in the battle the app was closed in takes their bag along: burial.)
	var fell: Array = s.get("slain", []).filter(func(d: Dictionary) -> bool: return not d.get("soft"))
	var gone := func(it: Variant) -> bool:
		if not it is Dictionary or not MANA_POTIONS.has(it.get("k")):
			return false
		worth[0] += MANA_POTIONS[it.k] * it.get("q", 1.0)
		return true
	var res: Dictionary = s.res
	for k: String in MANA_POTIONS:
		gone.call({k = k, q = floorf(res.get(k, 0.0))})
		res.erase(k)
	if s.get("stash"):
		s.stash = s.stash.filter(func(it: Variant) -> bool: return not gone.call(it))
	for c: Dictionary in s.get("champs", []) + s.get("bench", []):
		if c.get("inv"):
			var had: float = worth[0]
			for i: int in c.inv.size():
				if gone.call(c.inv[i]):
					c.inv[i] = null
			if fell.any(func(d: Dictionary) -> bool: return d.n == c.get("name")):
				worth[0] = had
	if worth[0]:
		s.manaPaid = s.get("manaPaid", 0.0) + worth[0]
	var crystals: float = worth[0]
	for p: Variant in s.get("plots", []):
		if not p is Dictionary or not p.get("brew") is Dictionary or not MANA_POTIONS.has(p.brew.k):
			continue
		var b: Dictionary = p.brew
		p.erase("brew")
		for r: String in b.paid:
			if r == "crystals":
				crystals += b.paid[r] * b.n
			else:
				res[r] = res.get(r, 0.0) + b.paid[r] * b.n
	if crystals:
		s.manaCrystals = s.get("manaCrystals", 0.0) + crystals
	return s


## The same for a trip that set out before: the potions for mana that they drank or that lie in a fallen one's bag. (What
## the party had of mana is not read from an older trip at all: a Body has no such fields.) `run`: the battle
## (rules/battle/fight.gd's Battle).
static func mana_gone(run: Object) -> void:
	for k: String in MANA_POTIONS:
		if run.used:
			run.used.erase(k)
	for u: Object in run.units:
		var inv: Array = u.c.get("inv") if u.c.get("inv") else []
		for i: int in inv.size():
			if inv[i] is Dictionary and MANA_POTIONS.has(inv[i].get("k")):
				inv[i] = null
