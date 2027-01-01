# The Guardian's three swings, in the real game: a cut from the right, a punch with the shield, a blow from over the
# head. Each is the stretch of its clip that scenes/battle/tank_swings.gd names, at the swing's own pace; the body turns
# into it without a jump from one to the next; the shield arm goes out; they stay in it a moment, and walking on drops
# it; and it is over when they fall in mid swing. With the rules' own order where the rules have it (right, shield,
# over, and the first again after 2.5 s without a blow); until then the check names the swings itself.
#   xvfb-run -a -s "-screen 0 1000x760x24" godot --path godot -s ../tools/godot-check/scenes/swings.gd --resolution 933x704
#     --audio-driver Dummy --fixed-fps 60 -- size=933x704 [shots=<folder>]
extends "../ui/real/battles.gd"

const Hits := preload("res://rules/battle/raidhits.gd")
const Hooks := preload("res://rules/core/hooks.gd")
const ORDER := ["right", "shield", "over"]

var u: RefCounted
var foe: RefCounted
var view: BattleView
var named := false  # the rules name the swings themselves
var drawn := 0
var jump := 0.0  # the most the body turned from one picture to the next
var turned: Variant = null


func body() -> Fighter:
	return view.fighters.body(g.fights.mirror.of(u))


## The fight's own clock on by so long, every fourth picture drawn. (At most 20 s of pictures: it may have stopped.)
func fight_on(s: float) -> void:
	var to: float = g.F.R.t + s
	for i in 20 * 240:
		if g.F.R.t >= to - 1e-6:
			return
		await process_frame
		var f := body()
		if f and not f._down:
			var turn: float = f._body.get("turn", 0.0)
			if turned != null:
				jump = maxf(jump, absf(turn - turned) / maxf(1.0, root.get_process_delta_time() * 60))
			turned = turn
		drawn += 1
		if drawn % 4 == 0:
			RenderingServer.render_loop_enabled = true
			await RenderingServer.frame_post_draw
			RenderingServer.render_loop_enabled = false


## One plain blow of theirs at the goblin, as the rules strike it. Which swing it was, as the figure has it.
func strike(want: String) -> String:
	foe.hp = 1e6
	foe.dead = false
	u.face = atan2(foe.y - u.y, foe.x - u.x)
	if named:
		Hits.raid_strike(u, foe)
	else:
		Hooks.emit("fx", "lunge", u, foe, want)
		g.F.R.fx.append({k = "slash", x = foe.x, y = foe.y, a = u.face, t = 0.2, cut = want})
	await fight_on(0.02)
	return body()._cut


func still_of(name: String) -> void:
	if not asked.get("shots"):
		return
	RenderingServer.render_loop_enabled = true
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	RenderingServer.render_loop_enabled = false
	root.get_texture().get_image().save_png("%s/%s.png" % [asked.shots, name])


func play() -> void:
	Quality._set = "high"
	await ready_town(3, 12)
	# (The hero is somebody else: the Guardian may fall without the fight being lost.)
	for c: Dictionary in S().champs:
		c.hero = c.role != "tank" and not S().champs.any(func(d: Dictionary) -> bool: return d.get("hero") and d != c and d.role != "tank")
	g.Taps.act(g, "enter")
	await rest(0.5)
	var R: RefCounted = g.F.R
	view = g.fights.view
	u = R.units.filter(func(m: RefCounted) -> bool: return m.beh == "tank")[0]
	g.fights.RaidOrders.raid_select(u)
	var foes: Array = R.gobs.filter(func(o: RefCounted) -> bool: return not o.dead and not o.boss and not o.mini)
	foe = foes[0]
	for o: RefCounted in R.gobs:
		if o != foe:
			o.dead = true
			o.hp = 0.0
	for m: RefCounted in R.units:
		m.cd = 99.0
		m.max *= 50
		m.hp = m.max
		# (The others stand aside, so that the Guardian is seen.)
		if m != u:
			m.x = u.x - 90
			m.snared = 99.0
	foe.x = u.x + 34
	foe.y = u.y
	foe.max = 1e6
	foe.snared = 99.0
	foe.cd = 99.0
	foe.aggro = true
	R.noisy = true
	# (Whatever they struck as the fight began is long over: the next blow is the first of the three.)
	await fight_on(3.0)
	named = "blow" in u
	var f := body()
	var own: bool = f._figure.knows("shove")
	print("      the rules name the swings: %s; the figure has a shield move of its own: %s (its blow: %s)" % [named, own, f._figure.clip_of("attack")])
	var still: Vector3 = f._figure.hand_at("off").origin / f._figure.tall()

	# 1. The three, one after the other at a champion's pace, and the first again.
	var got := []
	for i in 4:
		var want: String = ORDER[i % 3]
		var cut := await strike(want)
		got.append(cut)
		await fight_on(0.23)
		var s: float = f._swing - f._busy
		var clip := f._figure.clip_of(f._now)
		var at: float = f._figure._player.current_animation_position
		var due := TankSwings.clip_at(clip, cut, s) if cut else -1.0
		ok("swing %d (%s): %s stands at %.2f s, as the swing has it (%.2f), %.2f s in" % [i + 1, cut, clip, at, due, s],
			cut == want and absf(at - due) < 0.02 and f._figure._player.current_animation == clip)
		var its := TankSwings.body(cut, s, f._now == "shove") if cut else {}
		var has := f._lean.basis.get_euler(EULER_ORDER_XYZ)
		ok("  the body is turned %.2f into it (%.2f)" % [has.y, its.get("turn", 9.0)], cut != "" and absf(angle_difference(has.y, its.turn)) < 0.03)
		if cut == "shield":
			var hand: Vector3 = f._figure.hand_at("off").origin / f._figure.tall()
			ok("  the shield arm is out: its hand %.2f ahead of where it hangs, %.2f up" % [hand.z - still.z, hand.y], hand.z - still.z > 0.2 and hand.y > 0.8)
			ok("  with the model's own shield move where it has one (%s)" % f._now, f._now == ("shove" if own else "attack"))
		await still_of("%d-%s" % [i + 1, cut])
		await fight_on(0.6)
		ok("  0.85 s on they are still in it", f._swings() and f._now != "idle")
	ok("one after the other: %s; the body never jumps (%.2f a picture at the most)" % [got, jump], got == ["right", "shield", "over", "right"] and jump < 0.3)

	# 2. Left alone, it is over after a moment.
	await fight_on(1.0)
	ok("1.85 s on it is over: they stand as always (%s, body %s)" % [f._now, f._body], not f._swings() and f._now == "idle" and f._body.is_empty())

	# 3. The rules' own: after 2.5 s without a blow the first comes again; sooner, the next.
	if named:
		await fight_on(1.0)
		var first := await strike("")
		await fight_on(1.2)
		var second := await strike("")
		await fight_on(2.6)
		var again := await strike("")
		ok("after a pause the first again: %s, then %s 1.2 s later, then %s 2.6 s later" % [first, second, again], [first, second, again] == ["right", "shield", "right"])
	else:
		print("      (the order and the pause are the rules': not in them yet, so not looked at)")

	# 4. Walking on drops it.
	await fight_on(1.5)
	await strike("right")
	await fight_on(0.3)
	u.stand = 0.0
	for i in 12:
		u.x -= 1.5
		await fight_on(1.0 / 60)
	# (Half a second into a swing that would last 1.25 s.)
	ok("walking on drops it (%s)" % f._now, not f._swings() and f._now in ["walk", "run", "idle"])
	await fight_on(0.5)

	# 5. They fall in mid swing.
	for cut: String in ORDER:
		u.dead = false
		u.hp = u.max
		await fight_on(2.8)
		foe.x = u.x + 34
		foe.y = u.y
		var was := ""
		for n in ORDER.find(cut) + 1:
			was = await strike(ORDER[n])
			await fight_on(0.1 if ORDER[n] == cut else 0.5)
		Hits.raid_hurt_unit(u, u.max * 10, foe)
		await fight_on(3.5)
		f = body()
		ok("fallen 0.1 s into %s: they lie down, nothing of the swing is left (down %s, body %s)" % [was, f._down, f._body],
			was == cut and u.dead and f._down and not f._swings() and f._body.is_empty() and not view.fx.still)
	await still_of("9-fallen")
