# The two modes by touch (docs/proposals/MODES.md): a new town first asks how it should live, with two cards that fit
# and a Found button that waits for one; the choice can be changed until somebody lives there. In a Normal town whoever
# falls lies hurt at the inn (their card, their page, the Sickroom and the fairy say so) and nobody is buried; the
# Journal's Heroes page gives the way to Hardcore, with a question first, and then the black pennant shows on the start
# page and in the Journal. A Hardcore town (and one that never chose) buries its fallen and says nothing of beds.
# Start over, in Settings, gives the town up after a question, and the new one asks its mode again.
#   -- size=640x360 [shots=<folder>] [only=choice,normal,hardcore,again]
extends "audit.gd"

const Mode := preload("res://rules/battle/mode.gd")
const Hurt := preload("res://rules/battle/hurt.gd")
const Journal := preload("res://ui/real/journal.gd")
const Front := preload("res://ui/real/front.gd")
const Start := preload("res://ui/real/start.gd")
const TEXTS := [1.0, 1.3]

var fit: GDScript = load("/home/user/skyhold/tools/godot-check/ui/demo/fit.gd")


func play() -> void:
	for k: String in str(asked.get("only", "choice,normal,hardcore,again")).split(","):
		await anew(k != "choice")
		await call(k)


# Each begins with a game of its own: a town with three champions, or nothing yet.
func anew(town: bool) -> void:
	g.F.R = null
	g.St.busy = false
	g.queue_free()
	await process_frame
	Trip._run = null
	Trip._late = {}
	Start.mode = ""
	for f in DirAccess.get_files_at(Device.folder):
		DirAccess.remove_absolute(Device.folder + "/" + f)
	await open()
	g.fights.Road.on = false  # (a plain battle at the gate, in the packed game too)
	if town:
		await ready_town(3)


func says() -> String:
	return words_of(g.stage.over if g.stage.over else g.stage.page)


func has_mark(on: Control) -> bool:
	var m: Node = on.find_child("HardMark", true, false) if on else null
	return m != null and m.is_visible_in_tree()


# At the usual and the largest text: no word cut, no button small or covered.
func fits(called: String) -> void:
	for ts: float in TEXTS:
		g.stage.set_text_size(ts)
		await rest(0.3)
		var wrong: Array = await fit.look(g.stage, g.stage)
		ok("  %s, text %.1f: no word cut, no button small or covered %s" % [called, ts, wrong.slice(0, 4)], wrong.is_empty())
		await shot("%s %.1f" % [called, ts])
	g.stage.set_text_size(1.0)
	await rest(0.2)


func look() -> String:
	return str(g.stage.shown[1].get("look", "")) if g.stage.shown[0] == "opening" else ""


func mode_card(m: String) -> BaseButton:
	return g.stage.page.find_child("Mode_" + m, true, false)


# ---------- 1. the choice, before anybody lives there ----------

func choice() -> void:
	ok("the start page of a new game has no pennant", not has_mark(g.stage.page))
	await press(T.t("tab.town"), false) if find(T.t("tab.town")) else await press("Town")
	var st: Dictionary = g.stage.shown[1]
	ok("a new town first asks how it should live", look() == "mode" and T.t("mode.title") in says() and T.t("mode.pick") in says())
	ok("two cards, neither lit, and the button waits", st.modes.size() == 2 and not st.modes.any(func(q: Dictionary) -> bool: return q.on) and find(T.t("open.next")) != null and find(T.t("open.next")).disabled)
	ok("no town has a mode yet", not S().get("mode"))
	await fits("the choice")
	var room := Rect2(Vector2.ZERO, g.stage.page.size)
	ok("both cards are whole on the screen, side by side", mode_card("normal") != null and mode_card("hardcore") != null and room.encloses(mode_card("normal").get_global_rect()) and room.encloses(mode_card("hardcore").get_global_rect()) and mode_card("normal").get_global_rect().end.x <= mode_card("hardcore").get_global_rect().position.x)
	ok("the Hardcore card has its pennant, the Normal one none", mode_card("hardcore").find_child("Pennant", true, false) != null and mode_card("normal").find_child("Pennant", true, false) == null)
	for m: String in ["normal", "hardcore"]:
		for i in 4:
			ok("  %s says “%s”" % [m, T.t("mode.%s.%d" % [m, i], Start.bed()).left(40)], g.Taps.C.bare(T.t("mode.%s.%d" % [m, i], Start.bed())).replace("\u00a0", " ") in words_of(mode_card(m)).replace("\u00a0", " "))
	await press(T.t("mode.normal"))
	ok("Normal is lit: the button founds a Normal town", g.stage.shown[1].modes[0].on and not g.stage.shown[1].modes[1].on and find(T.t("mode.go.normal")) != null and not find(T.t("mode.go.normal")).disabled and T.t("mode.same") in says())
	ok("a tap on a card chooses nothing yet", not S().get("mode"))
	await fits("Normal picked")
	await press(T.t("mode.hardcore"))
	ok("Hardcore is lit instead", g.stage.shown[1].modes[1].on and not g.stage.shown[1].modes[0].on and find(T.t("mode.go.hardcore")) != null)
	await fits("Hardcore picked")
	await press(T.t("mode.normal"))
	await press(T.t("mode.go.normal"))
	ok("the town is Normal, and its story begins", S().get("mode") == "normal" and look() == "bells")
	for i in 12:
		if g.stage.shown[1].get("remode") or g.stage.shown[0] != "opening":
			break
		var acts: Array = g.stage.shown[1].get("acts", []).filter(func(a: Dictionary) -> bool: return not a.get("off"))
		if acts.is_empty():
			break
		await press(acts[0].t)
	ok("by the five who may come stands the mode, to change it", look() == "cast" and find(T.t("mode.change")) != null and T.t("mode.normal") in words_of(find(T.t("mode.change"))))
	await fits("the five, with Change mode")
	await press(T.t("mode.change"))
	ok("Change mode: the question again, and no mode", look() == "mode" and not S().get("mode") and not g.stage.shown[1].modes.any(func(q: Dictionary) -> bool: return q.on))
	await press(T.t("mode.hardcore"))
	await press(T.t("mode.go.hardcore"))
	ok("now the town is Hardcore", S().get("mode") == "hardcore")
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	ok("and still is when the game is opened again", S().get("mode") == "hardcore")
	ok("nobody lives there yet: no pennant", not has_mark(g.stage.page))
	if g.stage.shown[0] == "lobby":
		await press(T.t("tab.town"), false) if find(T.t("tab.town")) else await press("Town")
	for i in 12:
		if g.stage.shown[1].get("remode") or g.stage.shown[0] != "opening":
			break
		var acts: Array = g.stage.shown[1].get("acts", []).filter(func(a: Dictionary) -> bool: return not a.get("off"))
		if acts.is_empty():
			break
		await press(acts[0].t)
	var b := find(T.t("mode.change"))
	ok("Hardcore stands by the five, with its pennant", b != null and T.t("mode.hardcore") in words_of(b) and b.find_child("Pennant", true, false) != null)
	await fits("the five, Hardcore")
	# (✕ leaves to the start page from the question too.)
	await press(T.t("mode.change"))
	await press("✕", false)
	ok("✕ on the question leaves to the start page", g.stage.shown[0] == "lobby")


# ---------- 2. a Normal town ----------

func journal(tab := "Heroes") -> void:
	Journal.tab = tab
	g.over = "journal"
	g._show_over()
	await rest(0.3)


func lobby() -> void:
	g.over = ""
	g.Ui.view = "lobby"
	g.draw()
	await rest(0.3)


func fall(called: String) -> RefCounted:
	g.Taps.act(g, "enter")
	await rest(0.2)
	var R: RefCounted = g.F.R
	for u: RefCounted in R.units:
		u.hp = 1.0
	for o: RefCounted in R.gobs:  # (so that it is surely lost)
		o.atk *= 20
	await fight(called, 200.0)
	await shut()
	return R


func normal() -> void:
	S().mode = "normal"
	S().begun = Clock.world_now()
	g.St.save()
	await lobby()
	ok("a Normal town: no pennant on the start page", not has_mark(g.stage.page))
	await into_town()
	await journal()
	ok("the Journal has no pennant", not has_mark(g.stage.over))
	ok("its Heroes page: “%s”, what that means, and the way to Hardcore" % T.t("mode.here.normal"), T.t("mode.here.normal") in says() and "3 days" in says() and find(T.t("mode.harden")) != null and not find(T.t("mode.harden")).disabled)
	ok("the town's day, level and fallen stand there", T.t("mode.level", {n = 1.0}) in says() and T.t("mode.fallen", {n = 0.0}) in says())
	await fits("the Journal of a Normal town")
	g.over = ""
	g.draw()
	ok("the summoning chamber's words speak of the hurt filling beds", T.t("bld.chamber.hurt") in g.Taps.C.bare(g.Work.chamber().d))
	# The party falls.
	var before := names(S().champs)
	var R: RefCounted = await fall("the lost battle of a Normal town")
	var all := names(g.St.all_c())
	ok("nobody is gone: " + ", ".join(before), before.all(func(n: String) -> bool: return n in all))
	ok("nobody has a grave", S().get("fallen", []).is_empty())
	ok("they lie hurt, out of the party", before.all(func(n: String) -> bool: return Hurt.is_hurt(g.St.champion(n)) and Hurt.in_bed(n)) and S().champs.is_empty())
	ok("the battle's last words say so: “%s”" % str(R.result).left(70), "alive" in str(R.result) and not T.t("raid.fallen", {names = ""}).left(8) in str(R.result))
	await shot("after the fall")
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	ok("and still do when the game is opened again", before.all(func(n: String) -> bool: return Hurt.is_hurt(g.St.champion(n))))
	await into_town()
	var tip := Front.tip()
	ok("the fairy: “%s”" % tip.left(80), tip == Front.hurt_tip() and tip != "" and not "tip." in tip)
	# Their cards and their own page.
	g.Ui.tab = "units"
	g.Ui.ugrid = true
	g.draw()
	await rest(0.3)
	ok("their cards say Hurt and for how long", says().count("Hurt") >= before.size())
	await fits("the champions, hurt")
	var at := 0
	for i in g.St.all_c().size():
		if g.St.all_c()[i].name == before[0]:
			at = i
	g.Ui.ugrid = false
	g.Ui.usel = at
	g.draw()
	await rest(0.3)
	ok("%s's own page says Hurt" % before[0], "Hurt" in says())
	await fits("a hurt champion's page")
	# The inn.
	g.Ui.tab = "lodge"
	g.draw()
	await rest(0.3)
	ok("the inn has a Sickroom with them in it", T.t("hurt.sickroom") in says() and before.all(func(n: String) -> bool: return n in says()) and T.t("hurt.sickroomNote").left(30) in says())
	await fits("the inn's Sickroom")
	# No way to Hardcore in the middle of a fight; none needed to wait for the hurt.
	await journal()
	ok("the hurt do not stand in the way of Hardcore", find(T.t("mode.harden")) != null and not find(T.t("mode.harden")).disabled)
	# Three days on they are up.
	g.over = ""
	g.Ui.tab = "town"
	g.draw()
	await hours(Mode.NORMAL.hurt * 24 + 2)
	ok("three days on they are well again", before.all(func(n: String) -> bool: return not Hurt.is_hurt(g.St.champion(n))))
	g.Ui.tab = "units"
	g.Ui.ugrid = true
	g.draw()
	await rest(0.3)
	ok("and no card says Hurt", not "Hurt" in says())
	# The way to Hardcore.
	await into_town()
	await shut()
	await journal()
	await press(T.t("mode.harden"))
	ok("a question first: “%s”" % T.t("mode.ask"), g.stage.shown_over[0] == "ask" and T.t("mode.ask") in says() and g.Taps.C.bare(T.t("mode.askWhy")).left(40) in says())
	await fits("the question before Hardcore")
	await rest(0.6)
	await press(T.t("mode.askNo"))
	ok("No: the town stays Normal", S().mode == "normal" and not S().get("hardened"))
	await journal()
	await press(T.t("mode.harden"))
	await rest(0.6)
	await press(T.t("mode.askYes"))
	await rest(0.3)
	ok("Yes: the town is Hardcore, for good", S().mode == "hardcore" and S().get("hardened") and not Mode.can_harden())
	await journal()
	ok("the Journal has its pennant, says it gave Normal up, and offers no way back", has_mark(g.stage.over) and T.t("mode.here.hardcore") in says() and T.t("mode.about.hardened").left(30) in says() and find(T.t("mode.harden")) == null)
	await fits("the Journal of a town made Hardcore")
	await journal("Gazette")
	ok("the town's news tells of it", T.t("mode.news.hard").left(30) in says())
	await lobby()
	ok("the start page has its pennant", has_mark(g.stage.page))
	await fits("the start page of a Hardcore town")
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	ok("it is Hardcore when the game is opened again", S().mode == "hardcore" and has_mark(g.stage.page))
	# And now a fall is for good.
	await into_town()
	if S().champs.is_empty():
		S().champs = [S().bench.pop_front()]
	var party := names(S().champs)
	await fall("the lost battle after Hardcore")
	ok("whoever falls now is gone: " + ", ".join(party), party.all(func(n: String) -> bool: return not n in names(g.St.all_c())) and S().get("fallen", []).size() == party.size())


# ---------- 4. start over ----------

func settings() -> void:
	g.over = "settings"
	g._show_over()
	await rest(0.3)


func again() -> void:
	S().mode = "hardcore"
	g.St.save()
	var old := names(g.St.all_c())
	await settings()
	ok("Settings has Start over", find(T.t("set.reset")) != null and not find(T.t("set.reset")).disabled)
	await fits("Settings with Start over")
	await settings()
	await press(T.t("set.reset"))
	ok("it asks first: “%s”" % T.t("ask.reset"), g.stage.shown_over[0] == "ask" and T.t("ask.reset") in says())
	await fits("the question before starting over")
	await rest(0.6)
	await press(T.t("ask.resetNo"))
	ok("No: the town is kept", names(g.St.all_c()) == old and S().get("mode") == "hardcore")
	await settings()
	await press(T.t("set.reset"))
	await rest(0.6)
	await press(T.t("ask.resetYes"))
	await rest(0.3)
	ok("Yes: the town is gone, and nothing of it is left", g.St.all_c().is_empty() and not S().get("started") and not S().get("mode"))
	if g.stage.shown[0] == "lobby":
		ok("the start page of the new game has no pennant", not has_mark(g.stage.page))
		await press(T.t("tab.town"), false) if find(T.t("tab.town")) else await press("Town")
	ok("the new town asks how it should live", look() == "mode" and not g.stage.shown[1].modes.any(func(q: Dictionary) -> bool: return q.on))
	await press(T.t("mode.normal"))
	await press(T.t("mode.go.normal"))
	ok("and can be Normal, where the one before was Hardcore", S().get("mode") == "normal")
	g._notification(Node.NOTIFICATION_APPLICATION_PAUSED)
	await reopen()
	ok("the old town does not come back when the game is opened again", g.St.all_c().is_empty() and S().get("mode") == "normal")
	# (While a fight is on there is no starting over.)
	await anew(true)
	g.Taps.act(g, "enter")
	await rest(0.3)
	await settings()
	ok("in a fight Settings has no Start over", g.stage.shown_over[0] != "settings" or find(T.t("set.reset")) == null)
	g.over = ""
	g.F.R = null
	g.St.busy = false


# ---------- 3. a Hardcore town, and one that never chose ----------

func hardcore() -> void:
	for chose: bool in [false, true]:
		if chose:
			await anew(true)
			S().mode = "hardcore"
			S().begun = Clock.world_now()
			g.St.save()
		var called := "a Hardcore town" if chose else "a town from before the modes"
		await lobby()
		ok("%s: the pennant on the start page" % called, has_mark(g.stage.page))
		await into_town()
		await journal()
		ok("  the Journal has it, says “%s”, and offers nothing to change" % T.t("mode.here.hardcore"), has_mark(g.stage.over) and T.t("mode.here.hardcore") in says() and T.t("mode.about.hardcore") in says() and find(T.t("mode.harden")) == null)
		if chose:
			await fits("the Journal of a Hardcore town")
		g.over = ""
		g.draw()
		var before := names(S().champs)
		var R: RefCounted = await fall("the lost battle of " + called)
		ok("  the fallen are gone for good: " + ", ".join(before), before.all(func(n: String) -> bool: return not n in names(g.St.all_c())))
		ok("  each has a grave, and nobody is hurt", S().get("fallen", []).size() == before.size() and not g.St.all_c().any(Hurt.is_hurt))
		ok("  the battle's last words speak of no bed", not "alive" in str(R.result) and not "inn" in str(R.result))
		g.Ui.tab = "lodge"
		g.draw()
		await rest(0.3)
		ok("  the inn has no Sickroom", not T.t("hurt.sickroom") in says())
		g.Ui.tab = "units"
		g.Ui.ugrid = true
		g.draw()
		await rest(0.3)
		ok("  no card says Hurt", not "Hurt" in says())
