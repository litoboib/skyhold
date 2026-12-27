# What the screens show right now, as UI in js/dom.js: the open page, what is picked, and what the last
# tap did. None of it is saved. Places and lots are texts here ("lodge", "3"), as the rules want them.
extends RefCounted

const St := preload("res://rules/town/state.gd")
const Units := preload("res://rules/town/units.gd")

static var view := "lobby"
static var tab := "town"
static var sel := 1.0  # the dungeon level picked at the portal
static var usel := 0  # the picked champion's place in the list
static var usw := false  # picking who to swap with
static var ugrid := true  # everybody's cards, not the picked one's page
static var legends := false  # the list of legends is open
static var utab := "combat"
static var isel: Variant = null  # { src: "inv" | "st", i }
static var dbag := "bag"
static var stash_page := 0
static var potions := 1
static var potion := "potion"
static var brew := ""
static var brew_n := 1
static var msel := ""  # what is picked on the map
static var bk := ""  # the building looked at for the picked lot
static var sf := "all"
static var scf := ""  # the skin that waits for its second tap
static var syf := []
static var lsel := ""
static var hsel := -1
static var wk := ""
static var wsel := -1
static var esel := -1
static var erune := ""
static var dsel := -1
static var jail := false
static var tw_back := false
static var town := "walk"  # the streets, or the map
static var solid := true  # whether there are streets here at all (solid in game.gd): without them the Town is its map
# What the last tap did, said on its own page.
static var imsg := ""
static var swmsg := ""
static var smsg := ""
static var sym := ""
static var lmsg := ""
static var hmsg := ""
static var wmsg := ""
static var emsg := ""
static var dmsg := ""
static var promo_msg := ""
static var lobby_note := ""


## Whether the Town is the streets, and not its map (townView() in js/townwalk.js): chosen, where there are streets, with
## somebody to walk as who is not in jail.
static func walks() -> bool:
	return town == "walk" and solid and St.S.get("started", false) and not Units.free_champions().is_empty()


## A new game, or another town: nothing is picked.
static func reset() -> void:
	tab = "town"
	isel = null
	usel = 0
	stash_page = 0
	sel = 1.0
	msel = ""
	bk = ""
	usw = false
	ugrid = true
	wk = ""
	lsel = ""
	hsel = -1
	wsel = -1
	esel = -1
	dsel = -1
	jail = false
	tw_back = false
	syf = []
	brew = ""
	forget()


static func forget() -> void:
	promo_msg = ""
	sym = ""
	smsg = ""
	swmsg = ""
	scf = ""
