extends RefCounted
## Work that waits (js/posts.js). Whoever leaves their work to go out on a trip or into a battle goes
## back to the same post by themselves once they are home. Until then the player may give it to
## someone else; then it is gone for them.

const St = preload("state.gd")
const Defenses = preload("defenses.gd")
const Hold = preload("hold.gd")
const Town = preload("town.gd")
const Wild = preload("wildgate.gd")
const Words = preload("res://rules/core/text.gd")


## The posts of one kind that wait for someone: "kitchen", "guard", or "plot" (building i).
static func waiting(at: String, i: Variant = null) -> Array:
	return St.S.get("posts", []).filter(
		func(p): return p.at == at and (at != "plot" or p.i == int(i)))


## Nobody comes back to this work: it was given to someone else.
static func drop_post(name: Variant) -> void:
	var kept: Array = St.S.get("posts", []).filter(func(p): return p.n != name)
	if kept.size():
		St.S.posts = kept
	else:
		St.S.erase("posts")


## Takes these champions off whatever work they have. Gives back their posts.
static func take_off(names: Array) -> Array:
	var posts := []
	var S := St.S
	if S.has("lodge"):
		for i in S.lodge.chefs.size():
			var n: Variant = S.lodge.chefs[i]
			if n != null and names.has(n):
				posts.append({"n": n, "at": "kitchen", "i": float(i)})
				S.lodge.chefs[i] = null
	if S.has("def"):
		for g in S.def.guards:
			if names.has(g.n):
				posts.append({"n": g.n, "at": "guard", "pat": g.get("pat", false)})
		S.def.guards = S.def.guards.filter(func(g): return not names.has(g.n))
	for i in S.plots.size():
		var p: Variant = S.plots[i]
		if p == null or not p.has("w"):
			continue
		for n in p.w:
			if names.has(n):
				posts.append({"n": n, "at": "plot", "i": float(i)})
		p.w = p.w.filter(func(n): return not names.has(n))
	return posts


## Takes away the guards there is no place for any more (a watchtower was wrecked). Their work waits, as with
## those who go out, and the town's news says so.
static func spare_guards() -> void:
	var n := int(Defenses.g_slots())
	var over: Array = St.S.def.guards.slice(n)
	if over.is_empty():
		return
	St.S.def.guards = St.S.def.guards.slice(0, n)
	St.S.posts = (
		St.S.get("posts", []).filter(func(p): return not over.any(func(g): return g.n == p.n))
		+ over.map(func(g): return {"n": g.n, "at": "guard", "pat": g.get("pat", false)}))
	Hold.report_town(Words.t("work.noPlace", {"names": ", ".join(over.map(func(g): return g.n))}))


## These champions go out on a trip or into a battle: their work waits for them, and the town's
## news says so.
static func leave_jobs(names: Array) -> void:
	var posts := take_off(names)
	if posts.is_empty():
		return
	St.S.posts = St.S.get("posts", []).filter(
		func(p): return not posts.any(func(x): return x.n == p.n)) + posts
	Hold.report_town(Words.t("work.left", {"names": ", ".join(posts.map(func(p): return p.n))}))


## Whoever is home goes back to the work that waits for them, if nobody else has it by now and they
## may work. Nobody does while a battle is on, but for those the caller knows to be home (a trip that
## ends meanwhile). A walk on the goblin road that the closed game broke off is still on.
static func back_to_work(home: Variant = null) -> void:
	var S := St.S
	if home == null:
		home = [] if St.busy or S.get("road") and S.road.get("run") else St.all_c().map(func(c): return c.name)
	for p in S.get("posts", []).duplicate():
		var chefs: Array = S.lodge.chefs if S.has("lodge") else []
		var plot: Variant = S.plots[p.i] if p.has("i") and p.i < S.plots.size() else null
		# Someone has died, or their place in the kitchen is taken: nothing waits any more.
		if (
			St.champion(p.n) == null
			or Wild.has_job(p.n)
			or (p.at == "kitchen" and p.has("i") and p.i < chefs.size() and chefs[p.i] != null)
		):
			drop_post(p.n)
			continue
		if Wild.is_out(p.n) or not home.has(p.n):
			continue
		# No guard place while the watchtower lies in ruins: theirs waits until it stands again.
		if p.at == "guard" and S.has("def") and S.def.guards.size() >= Defenses.g_slots():
			continue
		drop_post(p.n)
		if not Wild.job_eligible().any(func(c): return c.name == p.n):
			continue
		if p.at == "guard":
			if S.has("def"):
				S.def.guards.append({"n": p.n, "pat": p.get("pat", false)})
		elif p.at == "plot":
			if plot != null and plot.get("w", []).size() < Town.slots(plot):
				plot.w = plot.get("w", []) + [p.n]
		elif S.has("lodge") and p.has("i") and p.i < chefs.size():
			chefs[p.i] = p.n
			S.lodge.rooms = S.lodge.rooms.map(func(n): return null if n == p.n else n)
