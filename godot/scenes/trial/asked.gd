## What a trial was asked for: words after -- on the command line, or after ? in the page's address (name=value).
class_name Asked


static func all() -> Dictionary:
	var words := Array(OS.get_cmdline_user_args())
	if OS.has_feature("web"):
		words.append_array(String(JavaScriptBridge.eval("location.search.slice(1)")).uri_decode().split("&"))
	var out := {}
	for a: String in words:
		var p := a.split("=")
		if p[0]:
			out[p[0]] = p[1] if p.size() == 2 else "1"
	return out


## Buttons for a thumb: each its word and what it does.
static func buttons(box: Container, all: Array) -> void:
	for what: Array in all:
		var b := Button.new()
		b.text = what[0]
		b.custom_minimum_size = Vector2(84, 44)
		b.focus_mode = Control.FOCUS_NONE
		b.pressed.connect(what[1])
		box.add_child(b)


## quality=low (medium, high, auto): draws as the settings' "Graphics quality" would have it. Several, one after the
## other (quality=low,high): changed while it runs, every fifth picture.
static func levels(asked: Dictionary, tree: SceneTree) -> void:
	if not asked.has("quality"):
		return
	Quality.adapts = asked.quality == "auto"
	for level: String in (asked.quality as String).split(","):
		Quality.set_level(level)
		print("quality ", level)
		for i in 5:
			await tree.process_frame
