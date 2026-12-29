# The phone's screen: how large a point is, and the strips at its edges that a phone keeps for its
# notch, round corners and home bar (nothing to read or tap goes there).
const Art := preload("res://ui/art.gd")

const LEAST := Vector2(640, 360)  # every screen fits this: a denser phone's points are made smaller to hold it


## Makes the window count in points, as large as those of a web page. Returns whether it changed.
static func fit(window: Window) -> bool:
	var real := Vector2(window.size)
	if real.x < 1 or real.y < 1:
		return false
	# (The project stretches a window of fixed size; the screens count in the phone's own points instead.)
	window.content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	var dots := phone_dots()
	var long := maxf(real.x, real.y)
	var short := minf(real.x, real.y)
	dots = clampf(dots, 0.5, minf(long / LEAST.x, short / LEAST.y))
	Art.dots = dots
	if is_equal_approx(window.content_scale_factor, dots):
		return false
	window.content_scale_factor = dots
	return true


## How many dots a point has, when a check says so (0: as the device does).
static var given := 0.0


static func phone_dots() -> float:
	if given:
		return given
	if OS.has_feature("web"):
		return maxf(0.5, float(JavaScriptBridge.eval("window.devicePixelRatio || 1", true)))
	if OS.has_feature("mobile"):
		return DisplayServer.screen_get_dpi() / 160.0
	return maxf(1, DisplayServer.screen_get_scale())


## The strips to stay clear of, in points: [left, top, right, bottom].
static func edges(window: Window) -> Array:
	var k := window.content_scale_factor
	if OS.has_feature("web"):
		# (A page learns them from its style: a hidden element wears them as its padding.)
		var said: Variant = JavaScriptBridge.eval(
			"""(() => { let e = document.getElementById('skyhold-edges');
			if (!e) { e = document.createElement('div'); e.id = 'skyhold-edges';
			e.style.cssText = 'position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
			document.body.append(e); }
			const s = getComputedStyle(e);
			return [s.paddingLeft, s.paddingTop, s.paddingRight, s.paddingBottom].map(parseFloat).join(); })()""",
			true
		)
		var out: Array = []
		for v: String in str(said).split(","):
			out.append(float(v) * phone_dots() / k)
		return out if out.size() == 4 else [0, 0, 0, 0]
	if OS.has_feature("mobile"):
		var safe := DisplayServer.get_display_safe_area()
		var all := DisplayServer.screen_get_size()
		return [
			maxf(0, safe.position.x) / k,
			maxf(0, safe.position.y) / k,
			maxf(0, all.x - safe.end.x) / k,
			maxf(0, all.y - safe.end.y) / k,
		]
	return [0, 0, 0, 0]


## Skyhold is played sideways: a touch phone held upright is asked to turn.
static func upright(size: Vector2) -> bool:
	return size.y > size.x and size.x <= 600 and DisplayServer.is_touchscreen_available()
