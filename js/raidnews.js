// News on a battle's screen (r.msg, shown for r.msgT seconds). The news that the leader fell
// (r.fellMsg, js/delve.js) stays up its whole time: what comes meanwhile waits (r.msgNext, the last
// of it) and is shown after it, from raidStep (js/raidfight.js).

/** Whether the news that the leader fell is up in battle r. */
export const fellUp = r => r.msgT > 0 && r.msg === r.fellMsg;
/** Tells the player something in battle r: now, or once the leader's fall has been read. */
export function tell(r, text) {
  if (fellUp(r) && text !== r.fellMsg) return void (r.msgNext = text);
  Object.assign(r, { msg: text, msgT: 3, msgNext: '' });
}
