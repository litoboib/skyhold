// How a player answers when a party in the Mist stops to ask ("They found something", js/finds.js),
// for the measuring tools (scripts/mistdanger.js). They go only by what the card shows. Each runs
// inside the game, sent as text, so it may use nothing from outside itself.

module.exports = {
  // Never a danger: the first answer that brings none, else they walk on.
  careful: v => v.answers.find(q => !q.off && !q.danger)?.k || 'leave',
  // Always the prize, whatever the danger: every blow at the vein, the night in the cold camp, the
  // cache under the sleeping pack (the likelier way to it). A strongbox is carried home.
  greedy: v => {
    const can = v.answers.filter(q => !q.off),
      bold = can.filter(q => q.danger).sort((a, b) => b.odds - a.odds);
    return (bold[0] || can[0])?.k || 'leave';
  },
};
