# "They found something", asked in town (js/findsview.js): the card of battle/find.gd over the page.
# state: battle/find.gd's ask. Asks "answer" { k }, "aside".
extends "res://ui/pages/dialog.gd"

const Find := preload("res://ui/battle/find.gd")
var card: Find


func build() -> void:
	var dark := ColorRect.new()
	dark.color = Color(0.04, 0.06, 0.09, 0.78)
	whole(dark)
	card = Find.new()
	card.asked.connect(ask)
	add_child(card)
	card.put(state, false, false)
	settle.call_deferred()


func settle() -> void:
	if not is_instance_valid(card) or not is_inside_tree():
		return
	var wide := minf(size.x - 16, 620 * lerpf(1, Iron.ts, 0.6))
	card.size = Vector2(wide, 0)
	await get_tree().process_frame  # (words know how high they are once their width is set)
	if is_instance_valid(card):
		card.size = Vector2(wide, minf(size.y - 16, card.whole()))
		card.position = ((size - card.size) / 2).round()
