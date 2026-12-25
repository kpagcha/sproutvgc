// What a Showdown entry does in a battle besides its damage, for the damage calculator's one on one (`src/lib/duel.ts`),
// which plays battles out by its own code: `npm run gen-data` lists what the regulation has that
// `src/lib/battleRules.ts` doesn't sort (`DUEL_HANDLED`, `DUEL_LEFT_OUT`, `DUEL_UNAFFECTED`).

/** The events by which something changes the HP, the stats, the items or the turns of the two in a battle. */
const EVENTS =
  /^on(Any|Ally|Source|Foe)?(DamagingHit|AfterMoveSecondary|AfterMoveSecondarySelf|AfterHit|Hit|TryHeal|Residual|Update|Eat|TryEatItem|EatItem|AfterBoost|AfterEachBoost|ChangeBoost|TryBoost|BeforeMove|ModifySecondaries|TryAddVolatile|Faint|AfterFaint|TakeItem|Start|ModifyMove|TryMove|AfterUseItem|EmergencyExit)$/
/** What such code does when it does change them: the same events also announce, or set what the calc reads. */
const CHANGES =
  /damage\(|heal\(|boost\(|boosts|flinch|useItem|eatItem|takeItem|setItem|clearItem|faint|trySetStatus|addVolatile|return (false|null|0)\b/

/** Whether an entry changes a battle by one of those, or how much of a hit is taken (Focus Sash, Disguise). */
export function changesBattle(entry: object): boolean {
  return Object.entries(entry).some(
    ([key, value]) =>
      typeof value === 'function' &&
      (/^on(Any|Ally|Source|Foe)?Damage$/.test(key) || (EVENTS.test(key) && CHANGES.test(String(value)))),
  )
}
