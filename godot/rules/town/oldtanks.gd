## The one time the tanks of a kept town were handed a shield (State._upgrade, 1 to 2; js/oldtanks.js). Shield Bash needs
## one since 31 December 2026, and the owner wanted whoever was there before to have what a new tank starts with.
extends RefCounted

const Tables := preload("res://rules/core/tables.gd")
const Text := preload("res://rules/core/text.gd")
const G := preload("res://rules/town/data.gd")


## Every tank in save s who has no shield gets the plainest: on the arm if that is free, else in the bag, and with no
## room there in the town's store.
static func hand_shields(s: Dictionary) -> void:
	var b: String = Tables.of("gear").WIELD.tank.startOff
	var B: Dictionary = Tables.BASES[b]
	var shield := func(it: Variant) -> bool: return it != null and it.k == B.k
	for c: Dictionary in s.champs + s.get("bench", []):
		if c.role != "tank":
			continue
		if c.get("eq") == null:
			c.eq = {}
		if c.get("inv") == null:
			c.inv = []
			c.inv.resize(10)
		if shield.call(c.eq.get("off")) or c.inv.any(shield):
			continue
		var it := {k = B.k, p = G.STARTER_P, n = Text.t("inv.starter", {item = B.n}), b = b}
		var main: Variant = c.eq.get("main")
		if not c.eq.get("off") and (not main or Tables.GEAR.get(main.k, {}).get("hands") != 2.0):
			c.eq.off = it
		elif c.inv.has(null):
			c.inv[c.inv.find(null)] = it
		else:
			if s.get("stash") == null:
				s.stash = []
			s.stash.append(it)
