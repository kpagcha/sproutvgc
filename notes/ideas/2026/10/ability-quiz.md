# Ability quiz: ideas

Written 2026-10-03. Deferred until the Pokémon
category (proper names, sprites) and more data exist. See also [dex data](../../../reference/dex-data.md).

## Question kinds (most useful first)

1. **Pokémon → which abilities can it have?** (tick all that apply). "Incineroar: which of these can it have?",
   6–8 options: its real abilities plus plausible decoys (abilities of Pokémon of the same type or role, so they
   aren't obvious). The question you face at team preview in VGC. Comes from `abilities.holders.json` read in
   reverse. Megas fit well, since each has one fixed ability ("What does Mega Gengar get?"). Waits on the Pokémon
   category: names are provisional ("Raichu (Alola)") and, at team preview, you recognise a Pokémon by its sprite,
   so the card should show one.
2. **Description → ability** (pick one of 4). Our curated description with the name hidden. Every available ability
   has one (`src/i18n/en/abilities.ts`), but only in English: Spanish needs translated descriptions first. Decoys
   must be similar abilities (Water Absorb, Storm Drain, Dry Skin together). Hide or exclude descriptions that give
   the answer away (mentioning their own ability, or a telling `{type:...}` marker). The reverse (name → pick the
   description) is weaker: keywords give it away.
3. **Ability-modified matchups** (pick the multiplier, like the type quiz). "Water into Storm Drain Gastrodon",
   "Fire into Flash Fire Heatran", "Ground into Levitate Hydreigon", "Fire into Thick Fat Mamoswine". Reuses the
   type quiz's "pick the multiplier" card and `typeinfo.ts`; ties both quizzes together. Absorbing/redirecting
   should read as "0× (+ Sp. Atk)" or similar, not just 0×. Needs nothing new, but shows Pokémon, so it's nicer
   with sprites too.
4. **Interaction scenarios** (later, if at all). Doubles-specific: "Intimidate into Competitive: what happens?",
   "Does Mold Breaker ignore Levitate?", "Does Lightning Rod pull an ally's Discharge?". Most valuable for
   competitive play, but each is hand-written and checked; needs moves, conditions (paused) and a curated
   interactions dataset.

Skip: questions about when an ability activates (switch-in, contact, end of turn). No structured data for it, so
they'd be hand-maintained.

## Implementation notes

- Route `/abilities/quiz`, following `/types/quiz`, rather than a general multi-category quiz designed up front.
- Reuse `srs.ts` with its own deck key (e.g. `sproutvgc.quiz.abilities.v1`), so ability progress doesn't mix with the
  type deck.
- Card IDs from Showdown IDs plus the question kind (`holders:incineroar`, `desc:levitate`), so better names or
  sprites later only change how a card looks, and saved progress stays valid.
- Questions only from what the current regulation has (`available()`), so they follow `VITE_REGULATION`.
- Suggested first batch once unblocked: 1 and 3 (most useful for VGC; 3 reuses the type quiz's card UI), then 2
  once descriptions are translated.
