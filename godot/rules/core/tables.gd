## The game's tables, read from the JSON that `npm run export-data -- <this project>/data` writes (js/ stays the one
## place where they are changed). Names and fields are those of js/: Tables.RAID.kiteAt is RAID.kiteAt in js/dungeons.js.
## Every number is a float. A key that is a number in js/ is a text here: PROMOTE["1"].
## A table without a line below: Tables.of("buildings").BLD
extends RefCounted

const DIR := "res://data/"
static var _files := {}


static func of(file: String) -> Dictionary:
	if not _files.has(file):
		var path := DIR + file + ".json"
		var got: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
		if not got is Dictionary:
			push_error("No table in " + path + " (npm run export-data writes them)")
			got = {}
		_files[file] = got
	return _files[file]


static var RAID: Dictionary = of("dungeons").RAID
static var TRIP: Dictionary = of("dungeons").TRIP
static var BREAK: Dictionary = of("dungeons").BREAK
static var DUNGEON: Dictionary = of("dungeons").DUNGEON
static var DELVE: Dictionary = of("dungeons").DELVE
static var FAMILY: Dictionary = of("monsters").FAMILY
static var MONSTER: Dictionary = of("monsters").MONSTER
static var AILMENTS: Dictionary = of("monsters").AILMENTS
static var FXCOL: Dictionary = of("monsters").FXCOL
static var DEPTHS: Array = of("monsters").DEPTHS
static var SKILLS: Dictionary = of("skills").SKILLS
static var DESC: Dictionary = of("skills").DESC
static var BANNER: String = of("skills").BANNER
static var SUPPORT: Dictionary = of("skills").SUPPORT
static var SUPPORT_USE: Dictionary = of("skills").SUPPORT_USE
static var SUPPORT_LEARN: Array = of("skills").SUPPORT_LEARN
static var HEAL_SKILLS: Dictionary = _named(of("skills").HEAL_SKILLS)
static var HEAL_LEARN: Array = of("skills").HEAL_LEARN
static var DPS_SKILLS: Dictionary = _named(of("skills").DPS_SKILLS)
static var DPS_LEARN: Array = of("skills").DPS_LEARN
static var TANK_SKILLS: Dictionary = of("skills").TANK_SKILLS
static var MAGE_SPELLS: Dictionary = of("skills").MAGE_SPELLS
static var MAGE_HEADSTART: float = of("skills").MAGE_HEADSTART
static var GEAR: Dictionary = of("gear").GEAR
static var GEAR_REGEN: Dictionary = of("gear").GEAR_REGEN
static var BASES: Dictionary = of("gear").BASES
static var ENCHANT: Dictionary = of("gear").ENCHANT
static var CONSUMABLE: Dictionary = of("gear").CONSUMABLE
static var POTION: Dictionary = of("gear").POTION
static var BAG: Dictionary = of("gear").BAG
static var GRADE: Dictionary = of("gear").GRADE
static var BASE: Dictionary = of("champions").BASE
static var ELS: Dictionary = of("champions").ELS
static var PARTY_MAX: int = int(of("champions").PARTY_MAX)
static var WORKS: Dictionary = of("works").WORKS


## Each row also knows its own key (id), as the rules use them.
static func _named(table: Dictionary) -> Dictionary:
	for id: String in table:
		table[id].id = id
	return table
