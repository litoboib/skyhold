## The ground a battle is fought on (js/raidmap.js): the goblin town's streets and camps, a deeper level's map, and where
## the packs of monsters stand. A town's defense has its own (raiddefense.gd); stone halls are built by delvemap.gd.
extends RefCounted

const Num := preload("res://rules/core/num.gd")
const Dice := preload("res://rules/core/dice.gd")
const Tables := preload("res://rules/core/tables.gd")
const Combat := preload("res://rules/battle/combat.gd")
const DelveMap := preload("res://rules/battle/delvemap.gd")
const TownWalls := preload("res://rules/battle/townwalls.gd")


static func _raid_map() -> Dictionary:
	var dice := Dice.Seeded.new(7331)
	var W: float = Tables.RAID.w
	var H: float = Tables.RAID.h
	var camps := []
	var road := [{x = W / 2, y = H + 40}]
	for k: Dictionary in Tables.RAID.camps:
		var camp := k.duplicate()
		camp.merge({i = camps.size(), freed = false, cheer = 0.0})
		camps.append(camp)
		road.append({x = k.x, y = k.y})
	var houses := []
	var fires := []
	var rubble := []
	var patches := []
	for k: Dictionary in camps:
		for j in 3 + floori(dice.roll() * 2):
			var side := 1 if j % 2 else -1
			var hx := clampf(k.x + side * (120 + dice.roll() * 110), 60, W - 60)
			var hy: float = k.y + (dice.roll() - 0.5) * 220
			var w := 70 + dice.roll() * 50
			var h := 55 + dice.roll() * 40
			houses.append(
				{x = hx, y = hy, w = w, h = h, rot = (dice.roll() - 0.5) * 0.3, camp = k.i, br = dice.roll()}
			)
			for f in 2:
				fires.append({
					x = hx + (dice.roll() - 0.5) * w * 0.7, y = hy + (dice.roll() - 0.5) * h * 0.7, camp = k.i,
					p = dice.roll() * 6,
				})
			for r in 10:
				rubble.append({
					x = hx + (dice.roll() - 0.5) * w * 1.6, y = hy + (dice.roll() - 0.5) * h * 1.6,
					s = 2 + dice.roll() * 4,
				})
	for i in 90:
		patches.append({x = dice.roll() * W, y = dice.roll() * H, r = 30 + dice.roll() * 70, d = dice.roll()})
	# Valuables the goblins hoarded in a few of the ruins.
	var chests := []
	for i in range(2, houses.size(), 5):
		var h: Dictionary = houses[i]
		chests.append({x = clampf(h.x, 40, W - 40), y = h.y + h.h / 2 + 16, open = false})
	return {
		camps = camps, road = road, houses = houses, fires = fires, rubble = rubble, patches = patches,
		chests = chests, w = W, h = H, theme = "town",
	}


## The map of dungeon level L, the same every time: the open town, or rooms, corridors, doors and side rooms.
static func level_map(L: float) -> Dictionary:
	if L == Tables.RAID.level:
		return TownWalls.town_walls(_raid_map())
	return DelveMap.delve_map(L, Combat.mon(L).count)


## How camp k's monsters split into packs: random sizes from RAID.packMin to RAID.packMax (the boss, or a mini boss, stands
## alone), so a room may hold a lone monster, a pair and a big group.
static func pack_sizes(k: Dictionary) -> Array:
	var RAID := Tables.RAID
	var sizes := []
	var left := int(k.n) - (1 if k.get("boss") or k.get("mini") else 0)
	while left > 0:
		var s := mini(left, int(RAID.packMin + floorf(Dice.rand() * (RAID.packMax - RAID.packMin + 1))))
		sizes.append(s)
		left -= s
	return sizes


## Where the packs of camp k stand: n spots spread over its room (or around the camp in the open town), at least
## RAID.packGap apart and clear of walls.
static func pack_spots(map: Dictionary, k: Dictionary, n: int) -> Array:
	var RAID := Tables.RAID
	var room: Variant = null
	for r: Dictionary in map.get("rooms", []):
		if r.get("camp") == k.i or (r.get("side") and r.x < k.x and k.x < r.x + r.w and r.y < k.y and k.y < r.y + r.h):
			room = r
			break
	var spots := []
	for tries in 200:
		if spots.size() >= n:
			break
		var p: Dictionary
		if room:
			p = {x = room.x + 50 + Dice.rand() * (room.w - 100), y = room.y + 50 + Dice.rand() * (room.h - 100)}
		else:
			var a := Dice.rand() * PI * 2
			p = {x = k.x + Num.cs(a) * (40 + Dice.rand() * RAID.packSpread)}
			p.y = k.y + Num.sn(a) * (40 + Dice.rand() * RAID.packSpread)
		# Late tries take any open spot, so a crowded room still fits everyone.
		if map.has("grid") and not TownWalls.open_at(map, p.x, p.y):
			continue
		var near := func(list: Array, r: float) -> bool:
			return list.any(func(q: Dictionary) -> bool: return Num.hyp(q.x - p.x, q.y - p.y) < r)
		if near.call(map.get("gates", []), RAID.aggroR + 80) or (tries < 150 and near.call(spots, RAID.packGap)):
			continue
		spots.append(p)
	return spots if spots else [{x = k.x, y = k.y}]
