extends RefCounted
## The Explorers' Guild's notice board (js/contracts.js): the jobs on it and what they pay. Doing one
## out in the Mist is the battle side's.

const D = preload("data.gd")
const Dice = preload("res://rules/core/dice.gd")
const Words = preload("res://rules/core/text.gd")

const POOL := ["hunt", "relic", "trade", "defend"]


## The three jobs on the board for a region ("woods" or "frost"): { kind, title, brief, reward }.
static func board(s: Dictionary, region: String) -> Array:
	var i: int = int(s.get("noticeRoll", 0.0) + (2 if region == "frost" else 0)) % 4
	var titles := "job.ice." if region == "frost" else "job.wood."
	return ["rescue", POOL[i], POOL[(i + 1) % 4]].map(func(kind): return {
		"kind": kind,
		"title": Words.t(titles + kind),
		"brief": Words.t("job.brief." + kind),
		"reward": D.TRIP.jobs[kind] + D.TRIP.scout * minf(s.get("scoutsSaved", 0.0), 2),
	})


## The party sets out with a job of one region's board. Gives the offer (the battle side finds its place
## out there), or null. The board changes on departure only: opening it again never rolls it anew.
static func take_job(s: Dictionary, kind: String, region: String) -> Variant:
	var offers := board(s, region).filter(func(q): return q.kind == kind)
	s.noticeRoll = fmod(s.get("noticeRoll", 0.0) + 1 + Dice.rnd(3), 4)
	return offers[0] if offers.size() else null


## The trip is over: the job c ({ title, reward, done, action? }, or null) is paid into what the party
## brings (m.crystals). Gives the line for their report.
static func settle_contract(s: Dictionary, m: Dictionary, win: bool) -> String:
	var c: Variant = m.get("contract")
	if c == null:
		return ""
	if not win or not c.get("done", false):
		return Words.t("job.failed", {"title": c.title})
	m.crystals += c.reward
	s.contractsDone = s.get("contractsDone", 0.0) + 1
	var action: String = c.get("action", "")
	if action == "escort":
		s.scoutsSaved = s.get("scoutsSaved", 0.0) + 1
	if action == "recover":
		s.mistRelics = s.get("mistRelics", 0.0) + 1
	return (
		Words.t("job.paid", {"title": c.title, "n": c.reward})
		+ " "
		+ Words.t("job.end." + (action if action else "hunt"), {"n": D.TRIP.scout}))
