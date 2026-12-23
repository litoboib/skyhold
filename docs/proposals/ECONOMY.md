# The open economy, the monthly tax and the jail

Status: **decided by the owner, 23 December 2026.** It replaces the amounts in NEXT_DECISIONS.md
(1a, 2a, 2b, 3a, 3b, 3d) and who buys a home (1d). Everything else there still holds.

## What the owner decided

- **Trade is open.** No limit on what the town sells. Each sale lowers that good's price a little,
  and the price recovers over the next days.
- **The tax is 1,000 crystals a month** (30 game days) **for each champion**, for now.

> **Changed by the owner later on 23 December 2026.** Jail no longer ends in synthesis, and nobody
> is lost over unpaid tax. After 30 days they are released and work off the debt: half of their
> wages goes to it, and no new tax falls due until it is cleared. Where this page still says
> "synthesized", this holds instead.

- **Who cannot pay goes to jail,** for up to one month. If the debt is still not paid by then, they
  are synthesized: gone for good, as when a champion is dissolved.
- **The daily tournament is on hold:** out of the game until the owner brings it back.
- **The main character buys homes.** The player chooses the house and who moves in, and the town's
  crystals pay. Nobody buys by themselves.

## The numbers that make it possible (estimates, to be measured and tuned)

A champion earned 120 a month. Owing 1,000, every one of them would be jailed at the first bill, so
what is earned and what things cost both go up.

| What                                       | Before          | Now                                                     |
| ------------------------------------------ | --------------- | ------------------------------------------------------- |
| A day's work                               | 4               | **60**                                                  |
| A night at the inn                         | 2               | **20**                                                  |
| Tax                                        | 7 every 7 days  | **1,000 every 30 days**                                 |
| Prices (buildings, promotions, repairs...) | gold price ÷ 5  | **gold price × 5** (25 times as much)                   |
| A first trip brings home                   | about 150       | **about 3,750**, a third for the party                  |
| Mist bosses, contracts, promises           |                 | **25 times as much**                                    |
| A win in the goblin town                   | about 10        | **60 for the first each day, then half each time**      |
| A new champion, for each living in town    | 30, at least 60 | **750, at least 1,500**                                 |
| The portal's own draw, fewer than 3 free   | 6 a day         | **150 a day**                                           |
| A home                                     | 60              | **1,500**, from the town                                |
| Gold in an old save                        | 10 gold = 1     | **2 gold = 5** (worth the same as before)               |
| Crystals in an old save                    |                 | **lost, with those in the portal** (owner, 23 December) |

**What a champion has at the end of a month:**

- With a job all month: 30 × (60 − 20) = 1,200. After the tax, **200 is left.**
- On a trip for 7 days, then a job for 23: 920 + about 417 from the trip. **About 337 is left.**
- With no work at all: nothing. They go to jail unless the town pays for them.

**What a town receives** in a round of 37 days, as before with half to the portal: a town of four
about 7,400, a town of ten with three trips about 24,800. That calls one or two champions a round,
as decided before.

**Trade.** One champion working all day for the market should earn the town about what a day's work
pays (60), once the price has settled. Buying must always cost more than selling brings, on the same
day and from one day to the next, so that nobody gets rich by buying and selling back. The price
falls with every sale and has no lower limit, so selling a hoard at once brings little.

**The goblin town (confirmed by the owner, 23 December).** It can be won again and again, 2 to 5 minutes
each time (measured). At 25 times today's pay, four wins would cover a champion's tax. So the first
win of a day pays 60 and each further win that day half of the one before.

## The tax, step by step

1. **The first bill** comes 30 days after a champion arrives (in an old save, 30 days after the
   upgrade). Every page that shows a champion's money shows what is saved and when it is due.
2. **On pace.** A champion puts aside a thirtieth of the tax for each day gone by. They sleep in the
   stable only when they are behind that pace, not because the whole 1,000 is not there yet.
3. **Seven days before,** whoever will not make it is marked. **One day before,** the game pauses and
   asks: find them work, or pay what is missing from the town's crystals.
4. **On the day** they pay all of it, or go to jail. What they have saved goes towards the debt.
   Someone out on a trip settles when they come home, with a day to do it.

## The jail, step by step

1. In jail a champion cannot work, fight, train, travel or be given gear. They pay nothing, eat
   nothing from the pantry, and their bed at the inn is free for someone else.
2. **The town can pay what is missing at any time,** and they walk free at once. Their next bill
   comes 30 days later.
3. **Seven days before the end** they are marked in the town news. **One day before,** the game
   pauses and asks a last time.
4. **After 30 days they are synthesized:** gone for good, with star essence for the town and their
   gear in the stash, exactly as when the player dissolves them. It is saved at once and nothing
   brings them back. This also holds for the main character.
5. A jailed champion still counts as living in town for the portal's price, but not among the three
   the portal watches for. If everyone is in jail, the portal calls someone.
6. The jail is a page at the Town Hall for now. It needs no new model.

No time passes while the game is closed, so nobody is jailed or lost while the player is away.

## Who builds what

- **agent/economy** (on top of agent/money): the new numbers, the open market, the save step, the
  tournament on hold.
- **agent/tax:** the bill, the pace, the warnings, the jail.
- **agent/inn:** 20 a night; the stable only for whoever is behind the pace.
- **agent/homes:** the page where the player buys a home for someone.

**Before any of it goes in:** a town that plays itself for 90 days (three bills and a whole jail
term) must lose nobody who had steady work.
