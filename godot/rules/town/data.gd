extends RefCounted
## The game's tables the town reads, by the names they have in js/ (core/tables.gd reads them). Every
## number is a float, and a key that is a number in js/ is a text here.

const Tables = preload("res://rules/core/tables.gd")

static var _champions := Tables.of("champions")
static var BASE = _champions.BASE
static var STAR = _champions.STAR
static var MULT = _champions.MULT
static var MAX_LV = _champions.MAX_LV
static var LV_BONUS = _champions.LV_BONUS
static var SUMMON_ODDS = _champions.SUMMON_ODDS
static var SYL1 = _champions.SYL1
static var SYL2 = _champions.SYL2
static var CLASSES = _champions.CLASSES
static var CLS = _champions.CLS
static var MODELS = _champions.MODELS
static var ELS = _champions.ELS
static var ROLE = _champions.ROLE
static var SKINS = _champions.SKINS
static var LEG = _champions.LEG
static var SUMMON = _champions.SUMMON
static var RETRAIN = _champions.RETRAIN
static var PARTY_MAX = _champions.PARTY_MAX
static var HERO = _champions.HERO
static var PROMOTE = _champions.PROMOTE
static var PROMO_SHARE = _champions.PROMO_SHARE

static var _gear := Tables.of("gear")
static var GEAR = _gear.GEAR
static var GEAR_REGEN = _gear.GEAR_REGEN
static var BASES = _gear.BASES
static var ARMOR_WT = _gear.ARMOR_WT
static var WIELD = _gear.WIELD
static var WIELD_DEFAULT = _gear.WIELD_DEFAULT
static var STARTER_P = _gear.STARTER_P
static var STARTER_CLOTHES = _gear.STARTER_CLOTHES
static var QUALITY = _gear.QUALITY
static var GRADE = _gear.GRADE
static var ENCHANT = _gear.ENCHANT
static var POTION = _gear.POTION
static var BREW = _gear.BREW
static var CONSUMABLE = _gear.CONSUMABLE
static var BAG = _gear.BAG

static var _skills := Tables.of("skills")
static var SKILLS = _skills.SKILLS
static var SUPPORT_LEARN = _skills.SUPPORT_LEARN
static var HEAL_SKILLS = _skills.HEAL_SKILLS
static var HEAL_LEARN = _skills.HEAL_LEARN
static var DPS_SKILLS = _skills.DPS_SKILLS
static var DPS_LEARN = _skills.DPS_LEARN
static var TANK_SKILLS = _skills.TANK_SKILLS
static var MAGE_SPELLS = _skills.MAGE_SPELLS
static var MAGE_HEADSTART = _skills.MAGE_HEADSTART

static var _buildings := Tables.of("buildings")
static var BLD = _buildings.BLD
static var TOWER = _buildings.TOWER
static var MEALS = _buildings.MEALS

static var _jobs := Tables.of("jobtables")
static var JOB = _jobs.JOB
static var JSK = _jobs.JSK

static var WORKS = Tables.of("works").WORKS

static var _rooms := Tables.of("roomtables")
static var ROOMS = _rooms.ROOMS
static var FURNITURE = _rooms.FURNITURE
static var FURN_TILE = _rooms.FURN_TILE

static var _ingredients := Tables.of("ingredients")
static var INGREDIENTS = _ingredients.INGREDIENTS
static var ING_RATE = _ingredients.ING_RATE

static var _life := Tables.of("life")
static var WANDER = _life.WANDER
static var LEISURE = _life.LEISURE
static var WISH = _life.WISH
static var WX = _life.WX
static var WXS = _life.WXS
static var PERS = _life.PERS
static var CLASH = _life.CLASH
static var ROOMTALK = _life.ROOMTALK
static var RESI = _life.RESI
static var RESN = _life.RESN

static var _economy := Tables.of("economy")
static var PAY = _economy.PAY
static var COST = _economy.COST
static var TOURNAMENT = _economy.TOURNAMENT
static var MARKET = _economy.MARKET

static var _dungeons := Tables.of("dungeons")
static var RAID = _dungeons.RAID
static var TRIP = _dungeons.TRIP
static var BREAK = _dungeons.BREAK
static var DUNGEON = _dungeons.DUNGEON

static var _monsters := Tables.of("monsters")
static var DEPTHS = _monsters.DEPTHS

static var OPENING = Tables.of("openingdata").OPENING
static var FINDS = Tables.of("findkinds").FINDS
static var HOWFAR = Tables.of("findkinds").HOWFAR
static var TEXT = Tables.of("text").TEXT
static var PLACES = Tables.of("stonebridgeplaces").PLACES
static var SOLIDS = Tables.of("stonebridgesolids").SOLIDS
