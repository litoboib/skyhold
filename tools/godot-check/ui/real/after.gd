# After a loss: whatever happened, there is a page that says so and a way on. Each way to lose is played out, each page after
# it told (and drawn, with shots=<dir>), and its first button pressed, until the town is there again; then up to four days go by.
#   -- size=640x360 [only=road,...] [text=0: the usual size of the words]
extends "audit.gd"

const Road := preload("res://rules/battle/road.gd")
const Hits := preload("res://rules/battle/raidhits.gd")
const Raid := preload("res://rules/battle/raid.gd")
const RaidDefense := preload("res://rules/battle/raiddefense.gd")
const Opening := preload("res://rules/town/opening.gd")
const Front := preload("res://ui/real/front.gd")
const Units := preload("res://rules/town/units.gd")
const Prefs2 := preload("res://ui/real/prefs.gd")
const CASES := "road,roadall,roadone,goblins,goblinsall,foot,defense,defenseall,first,firsthero,tax,jail,jailall"
var fit: GDScript = load("/home/user/skyhold/tools/godot-check/ui/demo/fit.gd")
var name_ := ""


func play() -> void:
	for k: String in str(asked.get("only", CASES)).split(","):
		name_ = k
		await fresh(k.ends_with("all") or k == "roadone")
		Prefs2.put("ts", 1.0 if asked.get("text", "1") == "0" else Prefs2.SIZES.max())
		g.stage.set_text_size(Prefs2.text_size())
		g.draw()
		await rest(0.2)
		print("== ", k)
		await call(k)
		await way_on()
		await later()


func hero() -> Dictionary:
	for c: Dictionary in g.St.all_c():
		if c.get("hero"):
			return c
	return {}


# Those of the party die, by the blow of a goblin.
func fall(spared := 0) -> void:
	await rest(0.3)
	var R: RefCounted = g.F.R
	var list: Array = R.units.slice(spared)
	for u: RefCounted in list:
		for i in 40:
			if u.dead or R.over:
				break
			u.sh = 0.0
			Hits.raid_hurt_unit(u, 9999.0, R.gobs[0])
			await process_frame
	ok("  they fall (%d of %d)" % [R.units.filter(func(u: RefCounted) -> bool: return u.dead).size(), R.units.size()], list.all(func(u: RefCounted) -> bool: return u.dead))
	await game(3.0)


func road() -> void:
	Road.on = true
	Road.road_set_out()
	await fall()


func roadall() -> void:
	await road()


func roadone() -> void:
	Road.on = true
	Road.road_set_out()
	await fall(1)


func goblins() -> void:
	Road.on = false
	g.St.save()
	Raid.fight(1.0)
	await fall()


func goblinsall() -> void:
	await goblins()


# The goblin town, come to by the road.
func foot() -> void:
	Road.on = true
	Road.road_set_out()
	await rest(0.3)
	var carry: Array = g.F.R.units.duplicate()
	g.St.busy = false
	Raid.raid_close()
	Raid.start_town(1.0, null, {roadTown = true, carry = carry})
	await fall()


func defense() -> void:
	S().breakQ = 1.0
	RaidDefense.maybe_defend()
	await fall()


func defenseall() -> void:
	await defense()


# A new town's first journey.
func first() -> void:
	Road.on = false
	S().opening = {step = "fight"}
	S().clearedAt = 0.0
	Raid.start_dungeon(1.0)
	await fall()


# The same, and the main character was with them.
func firsthero() -> void:
	S().champs[0].hero = true
	await first()


# Nobody has a crystal for the tax.
func tax() -> void:
	broke(g.St.all_c())
	await rest(0.2)


func broke(list: Array) -> void:
	for c: Dictionary in list:
		c.life = c.get("life", {})
		c.life.merge({coin = 0.0, trust = 0.0, training = 0.0, room = null}, true)
		c.tax = {at = Clock.world_now(), asked = Clock.world_now(), hours = 1000.0}
	S().res.crystals = 0.0


# The party has fallen, and who is left goes to jail.
func jail() -> void:
	await road()
	broke(g.St.all_c())


func jailall() -> void:
	broke(g.St.all_c())
	for i in 40:
		await hours(1)
		if g.stage.shown_over[0] == "notice":
			await press(words_of(buttons()[-1]))
	# (With all of them in jail somebody comes through the portal at once.)
	ok("  all three in jail, and somebody new", g.St.all_c().filter(func(c: Dictionary) -> bool: return c.get("jail") != null).size() == 3 and not Units.free_champions().is_empty())


## Page by page, until there is a town to walk in or a page that is the last.
func way_on() -> void:
	var was := ""
	for i in 9:
		await rest(0.4)
		var page: String = "%s/%s" % [g.stage.shown[0], g.stage.shown_over[0]]
		var all: Array = buttons().filter(func(b: BaseButton) -> bool: return not b.disabled)
		var names := all.map(func(b: BaseButton) -> String: return words_of(b).strip_edges().left(34))
		print("   [%s %s] “%s”" % [page, g.Ui.tab, words_of(g.stage.over if g.stage.over else g.stage.page).replace("\n", " ").left(420)])
		print("       can be tapped: ", names.slice(0, 14))
		await shot("%s %d" % [name_, i])
		for w: String in await fit.look(g.stage, g.stage):
			ok("%s: %s" % [page, w], false)
		if not g.stage.shown_over[0] and g.stage.shown[0] in ["street", "town", "fallen", "lobby"]:
			break
		ok("  a way on from %s" % page, not all.is_empty())
		if all.is_empty() or page + str(names) == was:
			ok("  and it leads on", false)
			break
		was = page + str(names)
		await press_at((all[0] if g.stage.shown[0] == "opening" and not g.stage.shown_over[0] else all[-1]).get_global_rect().get_center())
	print("   tip: ", C2.bare(Front.tip()), " | alive: ", g.St.all_c().map(func(c: Dictionary) -> String: return c.name + (" (jail)" if c.get("jail") else "")), " party ", S().champs.size())


const C2 := preload("res://ui/real/tell.gd")


## Four days on: how long until somebody can fight again?
func later() -> void:
	var some := -1
	for h in 96:
		if not Units.free_champions().is_empty():
			some = h
			break
		await hours(1)
		if g.stage.shown_over[0] and h % 6 == 0:
			await way_on()
	ok("%s: somebody is free %s" % [name_, "at once" if some == 0 else "after %d hours" % some if some > 0 else "NOT within four days"], some >= 0)
	await way_on()
