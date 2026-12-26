# A monster's card (js/moninfo.js): what it is, how much health is left, how well blows hit it.
#   foe: { title, sub, hp, max, rows: [ [name, value], ... ] }. A tap puts it away ("foe_close").
extends PanelContainer

const Iron := preload("res://ui/look/iron.gd")
const K := preload("res://ui/kit.gd")

signal tapped
var foe := {}
var bar: Control


func _init() -> void:
	# (It lies where the left thumb goes: a tap closes it, a slide on it is still the stick's.)
	set_meta("slides", true)
	mouse_filter = MOUSE_FILTER_PASS


## low: its lines stand two by two; crowd: with many defenders, lower and wider still.
func put(to: Dictionary, low: bool, crowd := false) -> void:
	if foe == to:
		return
	foe = to
	var fs := 12.0
	if low and crowd:
		fs = minf(12, get_viewport_rect().size.x * 0.02 / Iron.ts)
	K.clear(self)
	add_theme_stylebox_override("panel", Iron.look("pane", [10, 4 if low and crowd else 6]))
	bar = K.bar(to.hp / maxf(to.max, 1), Color("d0453a"), "", 6)
	var rows: Array = []
	for r: Array in to.rows:
		rows.append(K.row([K.words(r[0], {size = fs, wrap = false}), K.words(str(r[1]), {size = fs, wrap = false, right = true})], 6))
		rows[-1].get_child(1).size_flags_horizontal = SIZE_EXPAND_FILL
	var all := K.col([K.bold(to.title, {size = fs * 1.15, col = Iron.TITLE, wrap = false})], 0 if low and crowd else 2)
	if to.get("sub") and not (low and crowd):
		all.add_child(K.words(to.sub, {size = 11, col = Iron.MUTE}))
	all.add_child(bar)
	if low:
		# On a low screen its lines stand two by two, the long ones below by themselves.
		var g := GridContainer.new()
		g.columns = 3 if crowd else 2
		g.add_theme_constant_override("h_separation", 14)
		g.add_theme_constant_override("v_separation", 0)
		for r: Control in rows.slice(0, 6):
			g.add_child(r)
		all.add_child(g)
		rows = rows.slice(6)
	for r: Control in rows:
		all.add_child(r)
	add_child(all)
