# Tools: battle simulator

`/tools/simulator`, `SimulatorView`: in the menus and the sitemap. The plan and its decisions:
`notes/archived/2026/12/battle-simulator.md`.

- **Before the battle** (`SimTeam`, one a side): a saved team or a paste (a set with no stat points, as team lists have none, takes
  its most used ones), or Pokémon added one by one, and those it brings, its first four until changed, in the order
  picked, the first two leading. Kept in localStorage (`sproutvgc.sim.v1`). Each team is six places, as the game's
  preview: a sprite with its order, item and moves, pressed to bring it or not, its pencil opening its set; an empty place adds one,
  the first to fill glowing. With both teams bringing four and no picker open, the page
  scrolls to Start, which flashes softly. Over the two, a link to the tournaments: a team there is opened in the team builder, so saved, or its paste copied.
- **The battle goes as the game's does.** The field on top (`SimField`: what's on all of it in a row across its foot, its room left under the panel while there's none, with the calculator's
  icons; over it each side under a band of its color with its name (`SimSideName`: You and Opponent, changed with a tap, kept in this browser, `sproutvgc.sim.names.v1`, and used wherever the page names a side: its team, the log, who won) and what lasts on it; its Pokémon by sprite, types, HP (the number and its percent on the bar, in light red at a quarter or
  less), item, then what's on it: status on a wash of the type it's known by, bad poison with what it takes next ("Bad poison 3/16") and sleep and freeze with the turns lost to it ("1 turn asleep"; `statusCountOf`, `statusText`), its ability once it's not the one it was brought with, and what it's under
  (`effectsOf`, in `engine.ts`: Substitute, Taunt, Encore, Perish Song's count…, and what's to land on its place, Wish or Future Sight), and its stat changes, green or red, with the stats a move gave it in place of its own, "Atk 152 → 121" (Power Split, Guard Split, Power Trick: `changedStats`)).
  All of that but the status (and Mega) folds away on every Pokémon out at once, with the arrow at its end, which counts it (`effects` in `useSimSettings`, unfolded at first). What lasts is its name
  and turns everywhere ("Tailwind 4"), in full in its tooltip and read out; on a side, what runs out comes before the hazards. An item used or taken is struck through (`SimItem`, which one only read out), and
  items are faint under Magic Room. The bench, its room kept unless the side brought only two, has its name and its HP's percent on a line, no bar, then status and item. Once scrolled past it's
  stuck to the top in short (`SimDock`: icons and HP, from 720px names too; a tap goes back up). Under it one thing at a time:
  - **The choices** (`SimChoices`): each of the reader's Pokémon, then each of the opponent's; its move, Mega Evolution or a
    switch, then who it's aimed at. Each move, and each target, says the damage expected there (`SimDamage`), and its chance to knock out, or that nothing comes of it and
    why ("No effect (Good as Gold)", "Substitute takes it", "No effect (Substitute)" for a status move, "Magic Bounce sends it back", "Already in effect" for one whose effect is on already, "Already Water type", "Already has Insomnia" or "Same ability" for one that gives a type or an ability it has (Soak, Trick-or-Treat, Worry Seed, Role Play…: `hasAlready`), only where that's why it fails, a status in the way by its name: `alreadySo`), status moves too. It's the simulator's own answer, not the damage calculator's: each move
    is made on a copy of the battle (`expectedOf`, in `engine.ts`; asked for everyone as the choices are, `expected`), hitting, with no crit, at its most and least damage, before anyone else acts. A move that can miss says its accuracy as it stands
    ("Acc. 75%", from the engine: `accuracyOn`, by Showdown's own events; Mega Evolved first when that's on), a target too where they differ; the knockout chance leaves it out. With none of its moves left to make, they stay, each with why it's ruled out, and Struggle after them. One with
    priority says it too ("Priority +1", `priorityOf`: Prankster and Grassy Glide counted). Out of its sight:
    what the turn itself decides (Counter, Avalanche, Encore on one still to move): of those (`BY_TURN`), only what's sure to stop them is said. Sucker Punch counts on its target attacking, and Payback on those slower moving after. The band is in the color of the side choosing, as the pickers', with an arrow back; under
    it, everyone's choice so far, each a way back to it. While a
    target's picked, the targets take the switches' place, each in a form of its own not to be taken for the other: a switch a slim line
    with its arrows, under a heading that says it ("Switch to"), a target a taller box on its side's color, its sprite larger, an ally on a line of its own. The moves stay over the targets, to take another (on phones the one picked alone; pressed, the rest come back).
    A move that isn't aimed says whom it's for: its damage on each, else a word ("Own side"), but for one on its user alone. Once all are made, Play. After Revival Blessing, those that have fainted are the ones to pick from (`revives`). Pokémon coming in for those that left go
    straight in; come back to with Undo or Go back, they're picked still, and Continue goes on. Undo takes the last step back with its choices kept, to change one.
  - **The turn played out** (`SimPlayback`, `usePlayback`): event by event in the order they happened, the field as it stood at
    each (`Session.frames`, the engine's view of the battle as each line of Showdown's log is written), the one acting outlined, the one hit
    shaking. The panel has a part of the turn at a time (`partOf`, `src/lib/sim/part.ts`): who acts and with what, on a band of its side's color, and what
    has come of it so far adding up under it, a row a Pokémon (HP before and after, how the hit landed, stat changes, a knockout).
    A tap goes on, Skip to the end. Then the next turn's choices. Watch again plays a turn of the log again. As either starts, the page scrolls to have the field and the panel in the middle of the screen (the field at its top when they don't both fit). A battle opened
    from a link, or an outcome changed, isn't played out.
- **Random or likeliest rolls** (`SimRollMode`, Random or Most likely, the Rolls panel's first part; the button that opens it says which, "Rolls: Random", `SimRollsName`): how the rolls that aren't set come out. A new battle's are random, or as last picked (`useSimSettings`), its leads
  coming in too; each turn then goes on as the one before (`random`, `SimulatorView`), an undone or gone back to one as it was played. Only the reader changes
  it: setting a roll leaves it as it is. At random, nothing's marked in the panel until it's set, a damage roll showing its range alone, "Random" where what it takes goes; the step a press would set rises under the mouse, what it takes said there meanwhile. What it takes is in percent and, where the view shows HP numbers, in HP after it (a knockout says KO there instead). When every roll takes the same (a sure knockout, a target held on at 1 HP: `Dealt.by`), a note under the scale says so ("Same on any roll (Focus Sash)"), its ends then Lowest and Highest; the roll can be set all the same. Random ones come from the battle's seed, the step, how
  many times it's been rolled again (`luck`) and the roll's key (`drawOf`, `engine.ts`), so a battle replays the same, a turn undone and played again
  keeps its luck, and changing a roll in the log leaves the others. **Roll again**, on the log's last turn when it had random rolls, is the same choices with other luck. Turn odds, the turn's
  order and the Rolls panel never tell what's to come.
- **How long an effect lasts** (sleep, confusion, a trap, Outrage), where it's rolled as it starts, is said in the turns it's felt on (`turnsOf`, `words.ts`), Showdown's
  count taking in the one it ends on: "1 turn 33.3%". Rest's own sleep has no roll.
- **Back to a turn:** each turn of the log but the last (Undo's) has Go back, by Watch again: asked first, saying how many later turns go, then
  the battle is at that turn's start with the choices and rolls it had, to change one (`goBack`, `useBattleSim`). A line over the choices says so, with
  Put turns back until the battle goes on; an Undo says it too ("Put turn 3 back"), several put back one at a time, the last first. What a change to an earlier turn drops is said in the same place.
- **A target the move isn't meant for** (`aimSlip`, `src/lib/sim/aim.ts`, its lists kept by hand: an attack or a hindrance on its own
  side, a help on the other) is dimmed, and asked about before it's picked, unless told not to: in the question itself or in Battle
  settings, the gear by the page's heading (`useSimSettings`, `sproutvgc.sim.settings.v1`).
- **Views** (`SimViews`, in Battle settings; `useSimShown`, `useSimSettings.ts`): how much the battle shows. Full, the default; Simple, calmer: no types, HP numbers, Speed (its place stays), accuracy, priority nor PP; Custom, a checkbox
  for each thing (`SHOWN`), listed on Custom alone, starting as the view it was picked from and kept while another is. **Hints**, on at first, is a switch apart from them; off, the turn is left to work out in any view: no damage, "No effect", accuracy, priority, Speed, its order, types, Review turn nor Turn odds; on Custom, those are
  grayed out meanwhile. In this browser alone, never in the link. Always there: names, HP bars and percent, status, items, what's on the field and the sides, why something's ruled out, the count of stat changes and effects, rolls set, errors, and the log whole. With no Review turn, everyone's choices stay as chips
  once all are made. Rolls without its numbers (`plain`) has a damage roll from Lowest to Highest, neither what it takes nor which knock out, the other outcomes without their chances, and the attacks by side and place, as the order they're made in would tell who's faster.
- **Keyboard shortcuts** (`useSimKeys`, `SimKeys`, a control of their own beside Battle settings with their switch, on at first, and the list of keys): `1` to `4` the moves (Struggle alone `1`), `5` `6` the switches, `M` Mega Evolve; then `1` `2` the opponents and `3` the ally (`1` `2` for a move on its user or the ally); `1` to `3` who comes in; `Backspace` the way back; `Enter` Play or Continue, then the next event as it plays out; `Esc` Skip. Each is on its button's start as an outlined keycap (`SimKey`), a place in the turn's order being a solid square; the moves have none while a target's picked, nor what's ruled out. The number of a move picked already opens its targets again, where a press unpicks it. None for Undo, Roll again, Rolls and Turn odds.
  The first one ever used in this browser asks whether to leave them on, the battle waiting; left on, it does what it was pressed for; closed without an answer, it's asked again next time. They do nothing while typing, with a dialog or a drawer open, held down or with Ctrl, Alt or Cmd, and Enter on a focused button is that button's. Phones and tablets have none of it (`hasKeyboard`).
- **Who's faster:** each one out has, on a row at the foot of its cell, level with the others', its Speed as it stands on the field (Showdown's own, `MonView.speed`; set to Mega Evolve, its
  Mega's, `megaSpeed`), green or red when changed, and its place, `=` when tied. It's by who'd move first with no priority, so the slowest is
  1st under Trick Room, its icon there.
- **The turn's order,** once everyone has a choice: the chips give way to the turn as a list (`SimPlan`), a row each in the order they act, with its move, whom it's on by name and
  what it does there by then (`doneInTurn`, in `engine.ts`): the turn played as chosen, the rest at its likeliest, so Protect, Follow Me (whom it was aimed at said), Helping Hand, Counter, a flinch and who has fainted or left count, its own damage as a range; and why when its place isn't its Speed's (priority, a tie, fainting first, only likely while rolls are random); a row pressed goes back to its choice. From Showdown's queue as the turn would most likely go (`orderOf`, in `engine.ts`).
- **Before the turn's played** (`SimReady`), its buttons grayed out under the choices until everyone has a move, then working from there too, with a choice come back to still open (`complete`, `SimChoices`), Review turn going on to the list without opening either; the panel each opens folds from it or from its own heading:
  - **Rolls:** two named parts, a rule and its exceptions: Every roll, how they come out (Random or Most likely, below), and Except those you set, with their count and Reset: the attacks in the order they're made, a hairline between, with a line for each Pokémon it hits (`SimRollGroup`), nothing to open. Its damage is a scale of the 16 rolls (`SimDamageRoll`), those that knock out in
    color, the one it has standing taller, yellow once set, with the HP it takes after it (`damages`, the turn played with each); dragged, tapped (where it stands too, to set the one it has) or by the arrow keys; Clear lets it go. A miss, a crit or an added effect has both
    outcomes joined, the likelier first and without its chance, a tap to set (yellow) and to let go. Rolls with more outcomes have theirs side by side (`SimRoll`, the log's too). An attack that hits several times has its first hit's, the rest under Later
    hits, by hit, worked out only once shown. Then what's on its own (a speed tie), and those that seldom matter (a Quick Claw) folded under Other rolls. They're read by playing the turn without keeping it (`answer`, in `engine.ts`), so they're the very ones it'll make.
  - **Turn odds:** the turn gone at 399 times, 19 at a time so the first numbers are soon in and Play never waits long, those shown changing every 57 (bars in their place until the first, a line along the heading's foot for how far it's got, the old ones faint once a roll changes), every roll but those set left to chance: a row for each Pokémon out, in the turn's order, with how often it has fainted by its end, a bar (an opponent's
    green, one of the reader's red) and its number, and a switch to plan on it fainting or surviving. Under them, once anything's picked, how often all of it happens together, the largest number there, its line there before too, saying to pick. One that leaves
    partway (Parting Shot) is followed by the first on its bench.
- **What decides the odds:** a result picked in Turn odds shows its deciding rolls (`reasonsOf`, `src/lib/sim/reasons.ts`: over the same goes, at most three, each split
  where it tells the most, how often it comes about either way; only where that's by more than chance), a side pressed setting the roll; and the likeliest way to it, the
  fewest outcomes to set for it to come about when it doesn't as they stand (`way`, `wayOf` in `engine.ts`), set all at once, to be played.
- **The log's lines:** each turn under a strip across the panel that folds it. A move has its type and whom it's on, by icon, and its priority if any, as it acted at; what it did to each
  is under it, its HP as a bar and in numbers ("100% → 58%", in HP when under a percent), how it landed and a KO beside it, green for an opponent's, red for one of the
  reader's (`LogLine.hp`, `linesOf`). One that faints with no hit to say it on has the same tag on a line of its own.
- **The log** (`SimStep`) is beside them from 900px (as tall as the window at most, then scrolling on its own with a scrollbar in the page's look and its edges fading where there's more, and only then keeping the wheel from the page), under them on phones, the latest turn first, filling in as it plays out. A line that
  hung on a roll opens onto its outcomes, under a line saying that another replays the battle from that turn, a pencil at its end rather than an arrow, as it's there to be changed (`placeRolls` in `log.ts` finds which: a hit, a crit and a damage roll go on what the
  move did to that target); those nothing came of (a paralysis that didn't stop it) share the
  turn's last line, Other rolls. An outcome the
  reader chose is said on the line in yellow, the likeliest's only once it's open. Kept while the site's open
  (`useBattleSim`).
- **When the simulator hangs or breaks** (`src/lib/sim/client.ts`): what's asked of it goes one at a time, what changes the battle before the questions waiting, each with a limit: 15 seconds, more for a long battle played again, 90 for its
  code to load, only those with the page shown counted. Past it, or when it breaks, that worker is ended, and the next thing asked starts another, given the battle up to the last step that worked. Only what failed is lost, and it
  isn't tried again on its own. A step says so over the choices, still there ("Your battle is as it was."); a command past 3 seconds, that it's taking longer than usual, under the buttons that were pressed; Turn odds, Rolls, the turn's order and a Pokémon's damage, each in its
  place with Try again (`SimFailed`). A link that can't be played gives way to the teams, or the battle there was, with Try again, and leaves the URL, so a reload doesn't go through it again; it stays there when only the simulator didn't
  load. The simulator's own words go to the console.
- **A set is picked or changed** in the team builder's picker (`SimSetDialog`: a drawer beside its place, from the left for the opponent's, a dialog on phones), a part
  at a time, the Pokémon first, or a whole set: pasted, from the reader's teams (`LoadSet`) or a common one. One there already
  opens on its card (`TeamSlot`, with no menu nor Mega), each part leading to its step. It needs a move at least: before the
  battle each pick is kept as it's made from its first move on, and closed before that, the place is as it was. During it,
  the battle is played again from its start with the same choices and outcomes, a move replaced standing in for the one it
  replaced (`withMoves`). Steps that no longer fit are dropped, with Undo to go back.
- **From the damage calculator:** Play it out, in the one on one's links, opens the page with the two as each team's first
  Pokémon, the battle to start as they stood there (HP, status, stat changes, weather, terrain, rooms, what's on their sides, the hazards there having taken theirs:
  `beginOf`). What's an ally's or one turn's (Helping Hand, Friend Guard, Fairy Aura) isn't carried over. A side can have one
  Pokémon: a fainted stand-in, never shown, takes the second place Showdown needs (`STAND_IN`).
- **The battle is in the URL** (`src/lib/sim/setup.ts`): `a`, `b` and `f` as the calculator writes its sides and field, with `!`
  between a side's Pokémon, `p`, the choices and the outcomes chosen, packed (with random rolls, each step's `luck` and the battle's seed; a link without them has the likeliest), and `na` and `nb`, the sides' names, if given (a link's shown in place of the
  reader's own, which stay as saved). `p` goes by places (`pack.ts`): a byte a
  choice, three an outcome, what fits no such shape as text; it starts with its version (`2.`), and the first links, JSON with none, are still read. GitHub Pages takes some 8,000 characters: 100 turns with 12 outcomes set in each come to about 5,000,
  the teams included. So it's shared with Copy link, starred
  (`SetupStar`), and played again on a reload; the last one is kept in this browser (`sproutvgc.sim.battle.v1`). A link
  can play out differently once Showdown is repinned.
- **While it loads,** the page is there at once (`SimulatorPage`, the route's own component, in the site's first code): its frame in gray bars, as tall as the page will be so nothing moves, while its code and
  names come in (`loadSimulator`, `src/lib/sim/start.ts`; the router waits for neither, unlike the other pages), and a message with a way to reload if they don't. The simulator's worker, a large download, starts as a
  battle's link is gone to (`simWorker`), and a second into picking teams otherwise. A damage number or Review turn still being worked out has a bar in its place, after a moment, a move's with
  the room its numbers will take (`standIns`, `SimChoices.vue`), and Review turn's as tall as its rows will be (`planAhead`).
- **Opened from a link or reloaded,** the battle's outline is there at once (`SimOutline`, `outlineOf`), in gray what isn't known until
  its turns are played again: at its first turn, the numbers alone; further on, who's out too. A link that can't be read gives way to
  the teams to pick, saying so.
- **A Pokémon in a line** is its icon and name on a wash of its side's color (`SimName`), "Opposing" only read out. `words.ts`
  marks where they go in a line (`mark`), `SimText` draws them. The log joins what belongs together (`lines.ts`): a stat
  change on several, an ability with what it did, a hit with how it landed. Turns before the last fold to their heading.
- **The two sides share their rows** (a subgrid), so the Pokémon out and the benches are level; stat changes as big share a tag
  (`boostTexts`: "+2 all stats").
- **The field keeps its height** as things come and go (a line for status and effects, one for stat changes; only more than fits a line adds one), so nothing under it moves as a turn plays out. A Mega keeps its name,
  with a tag.
- **The view stays put:** the panel under the field is where the reader's kept, scrolled to only when it's out of sight
  (`src/lib/reveal.ts`), the targets, odds and rolls only as far as they need. As it gets shorter the page keeps the height the view
  needs (`useHeldScroll`), the room at its foot. From 900px the log scrolls on its own.
- **The rarer states:** a fainted Pokémon keeps its place, gray, until another comes in. A move ruled out says by what (`why`: "Locked
  by Choice Scarf", "No PP left", "Can't be used now" when it's its own doing (`itself`), as Fake Out past its first turn), and one that can't switch what by, where the switches would be (`stuckBy`: "Trapped by Infestation", "Locked by Outrage"). Start says what's missing. The battle over (`SimOver`): who won, who's left standing, by sprite and HP, and Play again, asked first, as the battle there goes. It ends at 100 turns too (`TURN_LIMIT`, `engine.ts`; `winner` is `limit`), a link with more held to it.
  Set up from the calculator, only the field shows it (`given` events, left out of the log). Only a battle started here has its Pokémon
  seen coming in, not one opened from a link.
- **Nothing is random:** a roll comes out as it most likely would (damage a middle roll) until another outcome is chosen. Changing
  one plays its step again, and those after it with the same choices, dropping those that no longer fit.
- **A hit's damage calc,** to copy, under its outcomes when its line in the log is opened (`SimCalc`, the calculator's own `CalcDesc`): the calculator's line for the battle as it stood when the move
  was made (`calcLine.ts`, loaded then, the calculator being large). Its range is held against the simulator's own, the move made again at its least and its most (`struckAt`, `engine.ts`); where they differ (4% of hits: Beat Up,
  Payback, moves of several hits), the line has the simulator's numbers. One of several hits has them all added up. None for a move with no damage roll (Night Shade), one that lands turns later (Future Sight), or a hit a Disguise took.
- **Gender** is a roll of the leads' step, offered when a move or ability in the battle hangs on it. Speed ties are offered
  between moves, and between abilities as Pokémon come in.
- **The engine** (`src/lib/sim/`): `engine.ts` over Showdown's simulator, in a worker (`worker.ts`); `log.ts` reads its log into
  events; `words.ts` words them.
- **The simulator** (`vendor/showdown-sim/index.js`) is built by `npm run battle-sim` (`scripts/battleSim.ts`) from the commit
  `scripts/sources.json` pins and `VITE_REGULATION`. Run it after either changes. It stops if Showdown moved a line it
  patches to name a roll.
- **Checking it:** `npm run sim-check` (`scripts/sim-check/`) plays battles out and compares what the page says with what
  Showdown's simulator then does, in about a minute: `expected` (what's said of a move), `turn` (Review turn), `numbers`
  (accuracy, priority), `states` (turns left, what's ruled out), `replay` (a battle opened again is the same, rolls at their
  odds), `sweep` (every legal move, ability and item has its words) and `cases` (interactions one by one, with how each should
  come out: add to it when one is fixed). Run it after `npm run battle-sim` or a change to `src/lib/sim/`. The same battles each
  time unless given another `--seed`; a rare interaction the check itself doesn't know can turn up there, so read the example
  before taking it for a mistake of the page. It can't tell whether Showdown has the game right.
