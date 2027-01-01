## The town's mode, chosen when it is founded (js/mode.js; docs/proposals/MODES.md; the owner, 31 December 2026).
## Hardcore: the fallen never return. Normal: they wake at the inn, hurt for some days (hurt.gd). A fight is the same in
## both; only what follows a fall differs, at one gate: bury() in burial.gd.
##
## A Normal town may become Hardcore, never the other way. The change is written down the way a death is (note_hard in
## rules/town/deathnote.gd), so that no older copy of the town takes it back. A town with no mode, or one nobody knows,
## is Hardcore.
extends RefCounted

const Text := preload("res://rules/core/text.gd")
const State := preload("res://rules/core/state.gd")
const Clock := preload("res://rules/core/clock.gd")
const Link := preload("res://rules/battle/townlink.gd")

## What a Normal town does differently: each line is one decision. (The same table as NORMAL in js/mode.js:
## tools/godot-check/battle/modes.js compares the two.)
const NORMAL := {
	hurt = 3.0,  # days (of the world) in bed after a fall
	harden = true,  # a Normal town may become Hardcore
	bed = true,  # the hurt lie in the inn's sickroom for nothing, and need no bed of their own
	crowd = true,  # the hurt fill no bed for the portal: with its crystals it still brings someone
	tax = true,  # a tax bill waits until they are up again
	fear = false,  # a fall frightens the others and lowers their mood, as a death does
	credit = true,  # whoever fell shares in a win as those who stood; a lost fight leaves them as they were
	purse = true,  # and in the crystals of a trip that comes home, but not who went down from hunger
}


## Whether the fallen of this town come back.
static func is_normal() -> bool:
	return State.S.get("mode") == "normal"


## A line of wording that speaks of a fall: its ".normal" twin in a Normal town.
static func tm(key: String, parts := {}) -> String:
	return Text.t(key + ".normal" if is_normal() else key, parts)


## Whether a mode can still be chosen: nobody has lived in this town yet.
static func mode_open() -> bool:
	return not State.S.get("started") and not State.all_c() and not State.S.get("fallen")


## The mode of a town about to be founded; false once it is founded.
static func choose_mode(m: String) -> bool:
	if not mode_open():
		return false
	State.S.mode = "normal" if m == "normal" else "hardcore"
	State.save()
	return true


## The town is founded: whoever chose nothing has a Hardcore town. (The caller saves.)
static func settle_mode() -> void:
	State.S.mode = "normal" if is_normal() else "hardcore"
	if not State.S.get("begun"):
		State.S.begun = Clock.world_now()


## The choice is taken back, while nobody lives here yet.
static func unchoose_mode() -> void:
	if not mode_open():
		return
	State.S.erase("mode")
	State.save()


## How many days this town has stood; 0 for one from before that was written down.
static func town_days() -> float:
	var begun: Variant = State.S.get("begun")
	return maxf(0, floorf((Clock.world_now() - begun) / 864e5)) if begun else 0.0


## The towns so far that count for a mode's records, this one last: [{lv, days?}]. (Every town from before there were
## modes was Hardcore; one that began as Normal and changed counts for neither.)
static func towns(m: String) -> Array:
	var S := State.S
	var past: Array = S.get("towns", []).filter(func(x: Dictionary) -> bool:
		var mode: Variant = x.get("mode")
		return not x.get("changed") and (mode if mode else "hardcore") == m)
	if S.get("started") and not S.get("hardened") and is_normal() == (m == "normal"):
		var unlocked: Variant = S.get("unlocked")
		return past + [{lv = unlocked if unlocked else 1.0, days = town_days()}]
	return past


## Whether this town could become Hardcore, now or once nobody is out.
static func can_harden() -> bool:
	return true if NORMAL.harden and is_normal() and State.S.get("started") else false


## Why not at this moment, or "": never in the middle of a battle or a trip.
static func harden_why() -> String:
	var S := State.S
	var road: Variant = S.get("road")
	var out: bool = State.RUN.busy or S.get("trip") or (road and road.get("run")) or S.get("slain")
	return Text.t("mode.why.out") if out else ""


## This Normal town is Hardcore from now on, for good. False when it cannot be done.
static func harden() -> bool:
	if not can_harden() or harden_why():
		return false
	Link.note_hard.call()
	hardened()
	Link.report_town.call(Text.t("mode.news.hard"))
	State.save()
	return true


## It is Hardcore: chosen now, or found written down as the game opens (burial.gd).
static func hardened() -> void:
	State.S.mode = "hardcore"
	State.S.hardened = Clock.world_now()
