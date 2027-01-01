## Joins the battles to the town: the one file that knows both sides. St.load_town() calls join(), so that no
## screen can forget it. From then on a battle's news, deaths, jobs and pay are the town's (townlink.gd), and the town knows of
## the battle that is on and of the trip in its save.
##
## As the game opens: the town is loaded (rules/town/README.md), Burial.bury_left() of this folder,
## Trip.recover_mist(), Town.tidy(), St.finish_load().
extends RefCounted

const F := preload("res://rules/battle/fight.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const GuardPath := preload("res://rules/core/guardpath.gd")
const Link := preload("res://rules/battle/townlink.gd")
const TripSave := preload("res://rules/battle/tripsave.gd")
const Check := preload("res://rules/town/savecheck.gd")
const Clock := preload("res://rules/town/clock.gd")
const Defenses := preload("res://rules/town/defenses.gd")
const Hold := preload("res://rules/town/hold.gd")
const Homes := preload("res://rules/town/homes.gd")
const Lodge := preload("res://rules/town/lodge.gd")
const Money := preload("res://rules/town/money.gd")
const Notes := preload("res://rules/town/deathnote.gd")
const Opening := preload("res://rules/town/opening.gd")
const Posts := preload("res://rules/town/posts.gd")
const St := preload("res://rules/town/state.gd")
const Wild := preload("res://rules/town/wildgate.gd")

static var _joined := false


static func join() -> void:
	if _joined:
		return
	_joined = true
	Link.report_town = func(text: String, when: Variant = null) -> void: Hold.report_town(text, when)
	Link.record_loss = Hold.record_loss
	Link.legend_after = Hold.legend_after
	Link.note_death = Notes.note_death
	Link.note_hard = Notes.note_hard
	# (The town's number goes along: a note about this town, even one that names nobody, says it is Hardcore.)
	Link.left_notes = func() -> Array:
		return Notes.read_notes().map(func(d: Dictionary) -> Array: return [Notes.named(d), d.how, d.t])
	Link.free_reserve = Wild.free_reserve
	Link.is_out = Wild.is_out
	GuardPath.is_out = Wild.is_out
	Link.is_worker = Wild.is_worker
	Link.leave_jobs = Posts.leave_jobs
	Link.back_to_work = Posts.back_to_work
	Link.lodge_fix = Lodge.lodge_fix
	Link.def_fix = Defenses.def_fix
	Link.opening_gift = func() -> void: Opening.opening_gift()
	Link.opening_held = Opening.opening_held
	Link.opening_home = Opening.opening_home
	Link.town_gain = Money.town_gain
	Link.town_pay = Money.town_pay
	Link.trip_pay = Money.trip_pay
	Link.quarter_trip = Homes.quarter_trip
	Link.day_id = func() -> float: return Clock.day_id()
	TripSave.champion_ok = Check.champion
	St.trip_fits = TripSave.trip_fits
	St.mend_trip = TripSave.mend_trip
	Hooks.on("raid:open", func() -> void: St.battle = F.R)
	Hooks.on("raid:close", func() -> void: St.battle = null)
