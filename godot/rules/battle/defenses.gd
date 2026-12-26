## Who defends the town and what those who get through do to it (the part of js/defenses.js a battle needs).
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const State := preload("res://rules/core/state.gd")
const Text := preload("res://rules/core/text.gd")
const Units := preload("res://rules/core/units.gd")
const Link := preload("res://rules/battle/townlink.gd")


static func guard_of(name: String) -> Variant:
	var def: Variant = State.S.get("def")
	if def:
		for g: Dictionary in def.guards:
			if g.n == name:
				return g
	return null


static func is_guard(name: String) -> bool:
	return guard_of(name) != null


## Guards fight harder in dungeon break battles: a share added to their health and attack.
static func g_bonus(c: Dictionary, g: Dictionary) -> float:
	return (Tables.BREAK.guard + 0.01 * (Units.j_lv(c, "guard") - 1)) * (0.5 if g.get("pat") else 1.0)


static func dmul() -> float:
	var W := Tables.WORKS
	return maxf(0.4, (1 - W.wall * State.S.def.wall) * (1 - W.watch * State.S.b.get("watch", 0.0)))


## Champions who defend the town: the party, and the reserve except chefs, workers and explorers. (The work of a chef or
## worker of the party waits while they fight.)
static func defenders() -> Array:
	var S := State.S
	var chefs: Array = S.lodge.chefs if S.get("lodge") else []
	return State.all_c().filter(
		func(c: Dictionary) -> bool:
			if Link.is_out.call(c.name):
				return false
			for one: Dictionary in S.champs:
				if is_same(one, c):
					return true
			return not (Link.is_worker.call(c.name) or chefs.has(c.name))
	)


## What the invaders who got through do: kill residents and damage buildings. f: share of the invaders that reached the
## gate. Returns a sentence for the report.
static func break_damage(f: float) -> String:
	if f <= 0:
		return ""
	var S := State.S
	var lost := minf(S.pop - 1, ceilf(S.pop * Tables.BREAK.residents * f))
	S.pop = maxf(1, S.pop - lost)
	var hit := {}
	var ruin := 0
	var tg := []
	for p: Variant in S.plots:
		if p and p.hp > 0:
			tg.append({o = p, n = Tables.of("buildings").BLD[p.k].n})
	if S.lodge.hp > 0:
		tg.append({o = S.lodge, n = Text.t("in.lodge")})
	for j in int(maxf(1, Num.jsround(Tables.BREAK.hits * f))):
		if not tg:
			break
		var i := Dice.rnd(tg.size())
		var b: Dictionary = tg[i]
		var d := Num.jsround((40 + 8 * S.unlocked) * (0.7 + Dice.rand() * 0.6) * dmul())
		var rd := minf(b.o.hp, d)
		b.o.hp -= rd
		hit[b.n] = hit.get(b.n, 0.0) + rd
		if b.o.hp <= 0:
			ruin += 1
			tg.remove_at(i)
	var parts := []
	for k: String in hit:
		parts.append(Text.t("def.took", {name = k, n = hit[k]}))
	if ruin:
		parts.append(Text.t("def.wreckedMany" if ruin > 1 else "def.wreckedOne", {n = ruin}))
	var key := "def.killedNone" if not lost else "def.killedOne" if lost == 1 else "def.killedMany"
	return Text.t(key, {n = lost}) + (". " + Text.joined(parts) if parts else "") + "."
