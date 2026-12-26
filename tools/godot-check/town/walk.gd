## Answers the questions about Stonebridge that walk.js asked today's game: -- <file of questions>
extends SceneTree

const Block := preload("res://rules/town/stonebridgeblock.gd")
const Ground := preload("res://rules/town/stonebridgeground.gd")
const Keepers := preload("res://rules/town/keepers.gd")
const Places := preload("res://rules/town/townplaces.gd")
const Play := preload("play.gd")
const Route := preload("res://rules/town/stonebridgeroute.gd")
const SB := preload("res://rules/town/stonebridge.gd")
const St := preload("res://rules/town/state.gd")
const Trim := preload("res://rules/town/stonebridgetrim.gd")
const Walk := preload("res://rules/town/stonebridgewalk.gd")

var spent := {}


func _init() -> void:
	var name := OS.get_cmdline_user_args()[0]
	var from := FileAccess.open("res://" + name + ".asked", FileAccess.READ)
	var to := FileAccess.open("res://" + name + ".said", FileAccess.WRITE)
	while not from.eof_reached():
		var line := from.get_line()
		if line == "":
			continue
		var q: Array = Play.plain(JSON.parse_string(line))
		var began := Time.get_ticks_usec()
		var said: Variant = answer(q[0], q[1])
		var took := Time.get_ticks_usec() - began
		var was: Array = spent.get(q[0], [0, 0, 0])
		spent[q[0]] = [was[0] + 1, was[1] + took, maxi(was[2], took)]
		to.store_line(JSON.stringify(said, "", false, true))
	to.close()
	for k: String in spent:
		print("time %s: %d times, %.3f ms each, %.1f ms at most" % [k, spent[k][0], spent[k][1] / 1000.0 / spent[k][0], spent[k][2] / 1000.0])
	quit()


func answer(what: String, a: Array) -> Variant:
	match what:
		"data":
			return {
				"ROWS": SB.ROWS, "CARTS": SB.CARTS, "KEEPERS": Keepers.KEEPERS, "BAKER": Keepers.BAKER, "SPOTS": Keepers.BAKER_SPOTS,
				"BANKS": Trim.BANKS, "SIGNPOSTS": Trim.SIGNPOSTS, "WASHING": Trim.WASHING, "GARDENS": Trim.GARDENS,
				"PROPS": Places.PROPS.keys().map(func(k: String) -> Dictionary: return {
					"k": k, "e": Places.PROPS[k].e, "says": ["dawn", "day", "dusk", "night"].map(func(p: String) -> String: return Places.prop_says(k, p))}),
				"STAIRS": Ground.STAIRS.map(func(s: Dictionary) -> Dictionary:
					var one: Dictionary = s.duplicate()
					one.erase("far")
					return one),
				"props": Places.props().map(func(p: Dictionary) -> Array: return [p.k, p.n, p.x, p.z]),
			}
		"grid":
			Block.warm()
			# (as run lengths)
			var out := []
			var was := -1
			for v in Block._grid:
				if v != was:
					out.append([v, 0])
					was = v
				out[-1][1] += 1
			return out
		"standing":
			Block.standing(a[0])
			return [Block.staked, Block.built.map(func(b: Dictionary) -> Array: return [b.x, b.z, b.turn, b.hw, b.hd])]
		"spot":
			return [
				Ground.edge_left(a[0], a[1]), Ground.height_at(a[0], a[1]), Ground.in_water(a[0], a[1]), Ground.in_town(a[0], a[1]),
				Block.blocked(a[0], a[1]), Walk.small_at(a[0], a[1])]
		"step":
			return [Block.can_step(a[0], a[1], a[2], a[3]), Block.clear(a[0], a[1], a[2], a[3])]
		"walk":
			return Walk.walk(a[0], a[1], a[2], a[3])
		"steer":
			# A whole walk by the stick, every step from where the last one ended here.
			var x: float = a[0]
			var z: float = a[1]
			var slip := {}
			var out := []
			for push: Array in a[2]:
				var p := Walk.steer(x, z, push[0], push[1], slip)
				x = p.x
				z = p.z
				slip = p.slip
				out.append([x, z, slip.get("to", []).size()])
			return out
		"route":
			return Route.route(a[0], a[1], a[2], a[3])
		"trim":
			return [Trim.bank_wide(Trim.BANKS[0].runs[0], a[0]), Trim.bank_high(a[1], a[2]), Trim.fire_lit(a[3], a[1], a[4], a[5])]
		"keepers":
			St.S.b = {"forge": a[1]}
			St.S.plots = a[0]
			var spots := Places.place_spots(a[0])
			return Places.places().map(func(q: Dictionary) -> Variant:
				var place := q.merged({"model": spots.get(q.key, {}).get("model")})
				var k := Keepers.keeper_of(place)
				if not k:
					return null
				return [Keepers.keeper_called(k), Keepers.keeper_spot(k), Keepers.keeper_words(k, "line", q), Keepers.keeper_words(k, "says", q)])
		"baker":
			return Keepers.baker_spot()
	return "?"
