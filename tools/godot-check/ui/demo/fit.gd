# What is wrong with the screen as it stands: a button under something else or too low for a thumb, a
# word cut or broken, words smaller than can be read, things past the screen's edge, words over words.
# A page that scrolls is looked at from its top to its end.
#   meta "back": a picture words may lie on.   meta "double": the same words drawn twice.
#   meta "tap": takes a touch, though no Button.   meta "small": a sign, not words (may be under 11 points)
#   meta "map": a sheet that is dragged about under the panels
#   meta "over": may lie over other words on purpose (a badge on a picture).

const THUMB := 40.0
const READ := 11
const Fingers := preload("res://ui/touch/fingers.gd")


static func look(root: Control, stage: Control) -> Array:
	var wrong := {}
	var top: Control = stage.over if stage.over else stage.page
	var scrolls := top.find_children("*", "ScrollContainer", true, false).filter(func(s: ScrollContainer) -> bool: return s.is_visible_in_tree())
	judge(root, top, wrong)
	for i in scrolls.size():
		# (The page may be drawn anew meanwhile.)
		if not is_instance_valid(scrolls[i]):
			continue
		var s: ScrollContainer = scrolls[i]
		var from := Vector2i(s.scroll_horizontal, s.scroll_vertical)
		var bar := s.get_v_scroll_bar()
		var side := s.get_h_scroll_bar()
		var down := s.vertical_scroll_mode != ScrollContainer.SCROLL_MODE_DISABLED
		var whole := bar.max_value if down else side.max_value
		var part := s.size.y if down else s.size.x
		var at := 0.0
		while at < whole - part and part > 20:
			at += part * 0.6
			if down:
				s.scroll_vertical = int(at)
			else:
				s.scroll_horizontal = int(at)
			await root.get_tree().process_frame
			await root.get_tree().process_frame
			if not is_instance_valid(s) or not is_instance_valid(top):
				return wrong.keys()
			judge(root, top, wrong)
		s.scroll_horizontal = from.x
		s.scroll_vertical = from.y
		await root.get_tree().process_frame
	return wrong.keys()


static func named(c: Node) -> String:
	var said := ""
	if c is Button or c is Label:
		said = c.text
	elif c is RichTextLabel:
		said = c.get_parsed_text()
	if said.is_empty() and c is Control:
		said = c.tooltip_text
	if said.is_empty():
		for k in c.find_children("*", "Label", true, false):
			said += k.text + " "
	return "%s “%s”" % [c.get_class() if not said else "", said.strip_edges().left(48).replace("\n", " / ")]


# What is seen of c: its place on the screen, less what a scrolling page cuts off.
static func seen(c: Control) -> Rect2:
	var r := c.get_global_rect()
	var p := c.get_parent()
	while p is Control:
		if p is ScrollContainer or p.clip_contents:
			r = r.intersection(p.get_global_rect())
		if c.top_level:
			break
		p = p.get_parent()
	return r


static func judge(root: Control, top: Control, wrong: Dictionary) -> void:
	var screen := root.get_viewport_rect()
	var words: Array = []
	for c: Control in all(top):
		var full := c.get_global_rect()
		var r := seen(c)
		if r.size.x < 1 or r.size.y < 1:
			continue
		var whole := r.is_equal_approx(full) or (absf(r.size.x - full.size.x) < 1 and absf(r.size.y - full.size.y) < 1)
		var tap: bool = (c is BaseButton and c.mouse_filter != Control.MOUSE_FILTER_IGNORE) or c is LineEdit or c.has_meta("tap")
		if tap:
			if full.size.x < THUMB - 0.5 or full.size.y < THUMB - 0.5:
				wrong["too small to tap (%d x %d): %s" % [full.size.x, full.size.y, named(c)]] = 1
			if whole and not on_map(c):
				for p: Vector2 in [Vector2(0.5, 0.5), Vector2(0.25, 0.3), Vector2(0.75, 0.3), Vector2(0.25, 0.7), Vector2(0.75, 0.7)] if c.has_method("touches") else [Vector2(0.5, 0.5), Vector2(0.2, 0.25), Vector2(0.8, 0.25), Vector2(0.2, 0.75), Vector2(0.8, 0.75)]:
					var at := full.position + full.size * p
					var hit := under(top, at)
					if hit and hit != c and not c.is_ancestor_of(hit):
						wrong["covered: %s by %s" % [named(c), named(hit)]] = 1
						break
			if not in_scroll(c) and not screen.grow(1).encloses(full):
				wrong["past the screen's edge: " + named(c)] = 1
		var text := ""
		if c is Label:
			text = c.text
		elif c is Button:
			text = c.text
		elif c is RichTextLabel:
			text = c.get_parsed_text()
		if text.strip_edges().is_empty() or c.has_meta("double"):
			continue
		if text.match("*.*") and RegEx.create_from_string("^[a-z][a-zA-Z0-9]*(\\.[a-zA-Z0-9]+)+$").search(text):
			wrong["a key, not words: " + text] = 1
		if text.contains("{") and text.contains("}"):
			wrong["not filled in: " + text] = 1
		var fs: int = c.get_theme_font_size("normal_font_size" if c is RichTextLabel else "font_size")
		if fs < READ and not c.has_meta("small"):
			wrong["too small to read (%d): %s" % [fs, named(c)]] = 1
		var f: Font = c.get_theme_font("normal_font" if c is RichTextLabel else "font")
		for i in text.length():
			var u := text.unicode_at(i)
			if u > 32 and u != 0xFE0F and u != 0x200D and not f.has_char(u):
				wrong["no letter for %s (U+%X) in %s" % [text[i], u, named(c)]] = 1
		cut(c, text, f, fs, wrong)
		if not in_scroll(c) and not screen.grow(1).encloses(full) and not c is Button:
			wrong["words past the screen's edge: " + named(c)] = 1
		var frame := framed(c)
		if frame and c is Label and (inked(c, f, fs).position.x < frame.get_global_rect().position.x - 1 or inked(c, f, fs).end.x > frame.get_global_rect().end.x + 1):
			wrong["cut by its frame: " + named(c)] = 1
		if whole and c is Label and not c.has_meta("over"):
			words.append([c, inked(c, f, fs)])
	# Words over words (a dialog over its page is judged alone).
	for i in words.size():
		for j in range(i + 1, words.size()):
			var both: Rect2 = words[i][1].intersection(words[j][1])
			if both.size.x > 2 and both.size.y > 3 and not hidden_by(top, words[i][0], words[j][0], both.get_center()):
				wrong["words over words: %s and %s" % [named(words[i][0]), named(words[j][0])]] = 1


# Whether something solid lies between the two (a panel over a page).
static func hidden_by(top: Control, a: Control, b: Control, at: Vector2) -> bool:
	var h := under(top, at, true)
	return h != null and not (h.is_ancestor_of(a) and h.is_ancestor_of(b)) and h != a and h != b and (h.is_ancestor_of(a) or h.is_ancestor_of(b))


static func cut(c: Control, text: String, f: Font, fs: int, wrong: Dictionary) -> void:
	var room := c.size.x
	if c is Button:
		var box: StyleBox = c.get_theme_stylebox("normal")
		room -= box.get_minimum_size().x
	var wraps: bool = c.autowrap_mode != TextServer.AUTOWRAP_OFF
	if c is Label or c is Button:
		if not wraps and not (c is Label and c.text_overrun_behavior != TextServer.OVERRUN_NO_TRIMMING):
			for line in text.split("\n"):
				var wide := f.get_string_size(line, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x
				if wide > room + 1.5 and not c.clip_text:
					wrong["wider than its place (%d in %d): %s" % [wide, room, named(c)]] = 1
				if wide > room + 1.5 and c.clip_text:
					wrong["cut off: " + named(c)] = 1
	if wraps:
		for word in text.replace("\n", " ").split(" ", false):
			if f.get_string_size(word, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x > room + 1.5:
				wrong["breaks in a word (%s, room %d): %s" % [word, room, named(c)]] = 1
				break
	if c is Label:
		var high: float = c.get_line_count() * c.get_line_height()
		if high > c.size.y + 3 or (c.get_visible_line_count() < c.get_line_count()):
			wrong["lines cut off: " + named(c)] = 1
	if c is Button and wraps:
		var high := f.get_multiline_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, room, fs).y
		if high > c.size.y + 3:
			wrong["lines cut off: " + named(c)] = 1


# Where a label's letters are, not its whole box.
static func inked(l: Label, f: Font, fs: int) -> Rect2:
	var r := l.get_global_rect()
	var wide := 0.0
	var wraps := l.autowrap_mode != TextServer.AUTOWRAP_OFF
	if wraps and l.get_line_count() > 1:
		wide = r.size.x
	else:
		for line in l.text.split("\n"):
			wide = maxf(wide, f.get_string_size(line, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x)
	wide = minf(wide, r.size.x)
	var high := minf(r.size.y, l.get_line_count() * l.get_line_height() * 0.8)
	var x := r.position.x
	if l.horizontal_alignment == HORIZONTAL_ALIGNMENT_CENTER:
		x += (r.size.x - wide) / 2
	elif l.horizontal_alignment == HORIZONTAL_ALIGNMENT_RIGHT:
		x += r.size.x - wide
	return Rect2(x, r.get_center().y - high / 2, wide, high)


static func in_scroll(c: Control) -> bool:
	var p := c.get_parent()
	while p is Control:
		if p is ScrollContainer or p.has_meta("moves") or p.clip_contents:
			return true
		p = p.get_parent()
	return false


## What cuts c off at its edges without being a page that scrolls.
static func framed(c: Control) -> Control:
	var p := c.get_parent()
	while p is Control and not p is ScrollContainer:
		if p.clip_contents:
			return p
		p = p.get_parent()
	return null


## On a map that is dragged about: what is under something now is pulled out from under it.
static func on_map(c: Control) -> bool:
	var p := c.get_parent()
	while p is Control:
		if p.has_meta("map"):
			return true
		p = p.get_parent()
	return false


static func all(c: Control) -> Array:
	var out: Array = []
	if not c.visible or c.modulate.a < 0.05 or c.has_meta("unseen"):
		return out
	out.append(c)
	for k in c.get_children():
		if k is Control:
			out.append_array(all(k))
	return out


## Who would get a touch there. solid: who would be seen there, touch or not (panels).
static func under(c: Control, at: Vector2, solid := false) -> Control:
	if not c.visible or c.has_meta("unseen"):
		return null
	var here: bool = c.touches(at) if c.has_method("touches") and not c is Fingers else c.get_global_rect().has_point(at)
	if (c.clip_contents or c is ScrollContainer) and not here:
		return null
	var kids := c.get_children()
	kids.reverse()
	var high: Array = kids.filter(func(k: Node) -> bool: return k is Control and k.z_index > 0)
	var rest: Array = kids.filter(func(k: Node) -> bool: return k is Control and k.z_index <= 0)
	for k: Control in high + rest:
		var got := under(k, at, solid)
		if got:
			return got
	if not here:
		return null
	if solid:
		return c if c is PanelContainer or c is Panel or c is ColorRect else null
	if c.mouse_filter == Control.MOUSE_FILTER_IGNORE:
		return null
	# (Boxes that only lay others out let a touch through unless they are drawn.)
	return c if c is BaseButton or c is PanelContainer or c is Panel or c is ColorRect or c is LineEdit or c.has_meta("tap") else null
