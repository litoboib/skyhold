# A hunt for what a move leaves behind, in the real game: a Guardian uses each of their skills, and a moment later
# either they fall, or the last goblin does and the fight is won. Three seconds on, nothing of the move may be left:
# the fight does not stand still, nobody is of one colour, no trail, no blow still on its way, no effect still drawn.
#   xvfb-run -a -s "-screen 0 1000x760x24" godot --path godot -s ../tools/godot-check/scenes/hunt.gd --resolution 933x704
#     --audio-driver Dummy --fixed-fps 60 -- size=933x704 [shots=<folder>]
extends "../ui/real/battles.gd"

const Skills := preload("res://rules/battle/raidskills.gd")
const Hits := preload("res://rules/battle/raidhits.gd")
const Casts := preload("res://rules/battle/raidcasts.gd")
const AFTER := [0.0, 0.06, 0.2]  # how long after the skill the blow that ends it comes


class Ear:
	extends Logger
	var heard := {}

	func _log_error(function: String, file: String, line: int, code: String, why: String, _editor: bool, type: int, _traces: Array[ScriptBacktrace]) -> void:
		if type != ERROR_TYPE_WARNING:
			var what := "%s (%s:%d %s)" % [why if why else code, file.get_file(), line, function]
			heard[what] = heard.get(what, 0) + 1


var ear := Ear.new()
var shots := 0
var drawn := 0


## So many pictures of the game, every fourth of them drawn (drawing is what takes the time here).
func pictures(n: int) -> void:
	for i in n:
		await process_frame
		drawn += 1
		if drawn % 4 == 0:
			RenderingServer.render_loop_enabled = true
			await RenderingServer.frame_post_draw
			RenderingServer.render_loop_enabled = false


## The fight's own clock on by so long (at most 20 s of pictures: it may have stopped).
func fight_on(s: float) -> void:
	var to: float = g.F.R.t + s
	for i in 20 * 240:
		if g.F.R.t >= to:
			return
		await pictures(1)


## What is left of moves and effects now.
func left(view: BattleView, who: Array, over := false) -> Dictionary:
	var out := {}
	if view.fx.still:
		out.still = true
	if view.camera.cull_mask != Paint.MAIN:
		out.mask = view.camera.cull_mask
	if Engine.time_scale != 1.0:
		out.time_scale = Engine.time_scale
	# (Slashes, sparks and blows on their way belong to ordinary blows too, which go on while goblins stand: they
	# count once the fight is over.)
	var fight_only := ["coming", "told", "slashes", "sparks", "glints", "blows"]
	for pair: Array in [["trail", view.sweep._now], ["inked", view.sweep._inked], ["coming", view.fx._coming], ["told", view.fx._told], ["slashes", view.fx.marks], ["sparks", view.fx.parts], ["glints", view.fx.glints], ["slams", view.fx.slams], ["blows", view.effects._blows]]:
		if not pair[1].is_empty() and (over or not pair[0] in fight_only):
			out[pair[0]] = pair[1].size()
	var bits := {}
	for b: Object in view.effects.alive:
		# (What is worn or laid lasts as long as its cause; a dead goblin's dust and its crystal are not the move's.)
		# Another champion's lasting skill (a shadow clone) is theirs.
		if b.life < 1e5 and not b.of.begins_with("g:") and not b.of.begins_with("a:") and (over or not b.of.begins_with("d:")):
			bits[b.of] = bits.get(b.of, 0) + 1
	if bits:
		out.effects = bits
	for o: RefCounted in who:
		var f: Fighter = view.fighters.body(g.fights.mirror.of(o))
		if not f:
			continue
		for p: ShaderMaterial in ([f._beast.paint] if f._beast else f._figure._paints):
			if p.get_shader_parameter("over") == Vector4(0, 0, 0, 1):
				out["one colour"] = out.get("one colour", 0) + 1
	return out


func play() -> void:
	OS.add_logger(ear)
	Quality._set = "high"
	await ready_town(3, 12)
	# (The hero is somebody else: the Guardian may fall without the fight being lost.)
	for c: Dictionary in S().champs:
		c.hero = c.role != "tank" and not S().champs.any(func(d: Dictionary) -> bool: return d.get("hero") and d != c and d.role != "tank")
	g.Taps.act(g, "enter")
	await rest(0.5)
	var R: RefCounted = g.F.R
	var view: BattleView = g.fights.view
	var u: RefCounted = R.units.filter(func(m: RefCounted) -> bool: return m.beh == "tank")[0]
	g.fights.RaidOrders.raid_select(u)
	var foes: Array = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead and not o.boss and not o.mini)
	var spare: Array = foes.slice(5)
	foes = foes.slice(0, 5)
	# (Only these five are in the fight: what another goblin does is not the move's.)
	for o: RefCounted in R.gobs:
		if not o in foes:
			o.dead = true
			o.hp = 0.0
	for m: RefCounted in R.units:
		m.cd = 99.0
		m.max *= 50
		m.hp = m.max
	var around := func() -> void:
		for i in foes.size():
			foes[i].x = u.x + cos((i - 2) * 0.6) * (40 + 8 * (i % 2))
			foes[i].y = u.y + sin((i - 2) * 0.6) * (40 + 8 * (i % 2))
			foes[i].max = 1e6
			foes[i].hp = 1e6
			foes[i].snared = 99.0
			foes[i].cd = 99.0
			foes[i].aggro = true
	around.call()
	R.noisy = true
	await fight_on(4.0)
	var calm := left(view, R.units + foes)
	ok("before anything: nothing is left over %s" % [calm], calm.is_empty())
	var skills := {
		"sweep": func() -> bool: return Skills.raid_sweep(u, 0.0),
		"taunt": func() -> bool: return Skills.raid_taunt(u, foes, true),
		"bash": func() -> bool: return Casts.raid_bash(u, true),
		"wall": func() -> bool: return Skills.raid_wall(u, true),
	}
	# 1. A blow lands on the Guardian that would fell them, so long after the skill: they are made whole again, and
	#    the fight goes on. (Falling itself comes last.)
	for id: String in skills:
		for wait: float in AFTER:
			around.call()
			u.ccd = 0.0
			u.scd = 0.0
			u.kcd = 0.0
			u.wcd = 0.0
			u.mp = u.mmax
			u.hp = u.max
			var did: bool = skills[id].call()
			if not did:
				print("      (%s is not to be had here: %s)" % [id, R.msg])
				break
			await fight_on(wait)
			# The goblins struck are all but dead: the next picture may find them falling in mid blow.
			for o: RefCounted in foes:
				o.hp = minf(o.hp, 1.0)
			Hits.raid_hurt_gob(foes[1], 50.0, u, "")
			await fight_on(3.0)
			var now := left(view, R.units + foes)
			ok("%s, and a goblin it struck dies %.2f s later: nothing left after 3 s %s" % [id, wait, now], now.is_empty())
			foes[1].dead = false
			foes[1].hp = 1e6
			if asked.shots:
				shots += 1
				root.get_texture().get_image().save_png("%s/%02d-%s.png" % [asked.shots, shots, id])
	# 2. The Guardian falls so long after each skill.
	var fell := 0
	for id: String in skills:
		u.dead = false
		u.hp = u.max
		u.ccd = 0.0
		u.scd = 0.0
		u.kcd = 0.0
		u.wcd = 0.0
		u.mp = u.mmax
		await fight_on(0.6)
		around.call()
		if not skills[id].call():
			continue
		await fight_on(0.1)
		Hits.raid_hurt_unit(u, u.max * 10, foes[2])
		fell += int(u.dead)
		await fight_on(3.5)
		var now := left(view, R.units + foes)
		var f: Fighter = view.fighters.body(g.fights.mirror.of(u))
		ok("%s, and the Guardian falls a tenth of a second later: nothing left after 3.5 s %s" % [id, now], now.is_empty())
		ok("  and they lie down (fallen %s)" % [f._down if f else "no body"], u.dead and (f == null or f._down))
	ok("the Guardian fell each time (%d)" % fell, fell >= 1)
	# 3. The sweep that wins the fight.
	u.dead = false
	u.hp = u.max
	u.ccd = 0.0
	await fight_on(0.6)
	for o: RefCounted in R.gobs:
		if not o in foes:
			o.dead = true
			o.hp = 0.0
	around.call()
	for o: RefCounted in foes:
		o.hp = 1.0
	Skills.raid_sweep(u, 0.0)
	await pictures(240)
	var end := left(view, R.units, true)
	ok("the sweep that fells the last five: all of them dead %s" % [foes.map(func(o: RefCounted) -> bool: return o.dead)], foes.all(func(o: RefCounted) -> bool: return o.dead))
	ok("  four seconds on nothing is left %s" % [end], end.is_empty())
	if asked.shots:
		root.get_texture().get_image().save_png("%s/99-won.png" % asked.shots)
	ok("no error: %s" % ear.heard, ear.heard.is_empty())
