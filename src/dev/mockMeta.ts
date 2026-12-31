// Dev only: the meta's scenarios mocked up, to see on the dev server what the generated data doesn't have yet. Loaded by
// main.ts before the app mounts, when `VITE_MOCK_REGULATION` is set (`just dev-mock <mode>`, which also sets
// `VITE_REGULATION` to a new regulation, M-D, for every mode but `aggregates`). Not translated; never in a build.
//
// Modes:
// - `aggregates`: each regulation's months added up and each family's (`smogon-mc-all-1760`, `smogon-m-all-1760`), as
//   gen-data makes them from Smogon's raw weights; here from the months' own shares, so close but not exact (what a
//   month's lists cut off is lost).
// - `gap`: a new regulation (VITE_REGULATION, M-D) with no data yet, and what's new to it and gone (`MOCK_NEWS`, taken
//   from what M-C has, so their pages exist): the stand-ins, the "New in M-D" panels and the newcomers' pages.
// - `first`: its first month, M-C's latest month's data as M-D's December, the newcomers in it with no rank before.
// - `tagged`: its second month too (M-C's two months as M-D's December and January).
// Every mode has the aggregates.

import {
  GENERATED_SNAPSHOTS,
  loadMeta,
  mockSnapshots,
  type MetaData,
  type MetaSnapshot,
  type PokemonMeta,
  type Share,
} from '@/data/meta'
import { availableIds, type PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { isGone, setNews, type RegulationNews } from '@/data/regulationNews'

type Mode = 'aggregates' | 'gap' | 'first' | 'tagged'

/** What's new to the mocked regulation and gone since M-C: entries M-C has, so the dex has their pages. */
const MOCK_NEWS = (regulation: string): RegulationNews => ({
  regulation,
  previous: 'M-C',
  new: {
    // The last two with too few sets at the tournaments for their pages' data, and none.
    pokemon: ['archaludon', 'kommoo', 'sinistcha', 'armarouge', 'primarina', 'absol', 'absolmega'],
    moves: ['electroshot', 'clangoroussoul', 'matchagotcha', 'armorcannon'],
    abilities: ['stamina', 'hospitality'],
    items: ['expertbelt', 'wiseglasses'],
  },
  gone: {
    pokemon: ['politoed', 'torkoal', 'aerodactylmega'],
    moves: ['perishsong'],
    abilities: ['moody'],
    items: ['shellbell'],
  },
  names: {
    en: {
      pokemon: { politoed: 'Politoed', torkoal: 'Torkoal', aerodactylmega: 'Aerodactyl (Mega)' },
      moves: { perishsong: 'Perish Song' },
      abilities: { moody: 'Moody' },
      items: { shellbell: 'Shell Bell' },
    },
  },
})

const slug = (r: string) => r.toLowerCase().replace(/[^a-z0-9]/g, '')
const family = (r: string) => r.replace(/-[A-Z]$/i, '')

export async function install(mode: string) {
  const m = mode as Mode
  if (!['aggregates', 'gap', 'first', 'tagged'].includes(m)) {
    console.warn(`VITE_MOCK_REGULATION: no mode "${mode}" (aggregates, gap, first or tagged)`)
    return
  }
  const smogon = GENERATED_SNAPSHOTS.filter((s) => s.kind === 'showdown' && s.period === 'month')
  const months: MetaSnapshot[] = [...smogon]
  const data: Record<string, () => Promise<MetaData>> = {}
  const rosters: Record<string, PokemonId[]> = {}
  const list: MetaSnapshot[] = []

  if (m !== 'aggregates') {
    const before = smogon.filter((s) => s.regulation !== REGULATION)
    if (before.some((s) => s.regulation === REGULATION) || REGULATION === 'M-C')
      console.warn('VITE_MOCK_REGULATION: set VITE_REGULATION to a new regulation (M-D) too')
    setNews(MOCK_NEWS(REGULATION))
    // The regulation before, now a past one, on the dex's roster.
    rosters['M-C'] = availableIds('pokemon').filter((id) => !MOCK_NEWS(REGULATION).new.pokemon!.includes(id))
    if (m !== 'gap') {
      const mc = smogon.filter((s) => s.regulation === 'M-C')
      const monthsOf = [...new Set(mc.map((s) => s.from))].sort()
      // M-D's months, from M-C's: the latest alone (first), or both (tagged).
      const plan =
        m === 'first'
          ? [{ from: monthsOf.at(-1)!, as: '2026-12' }]
          : [
              { from: monthsOf.at(-2)!, as: '2026-12' },
              { from: monthsOf.at(-1)!, as: '2027-01' },
            ]
      plan.forEach(({ from, as }, i) => {
        for (const s of mc.filter((x) => x.from === from)) {
          const [y, mo] = as.split('-').map(Number) as [number, number]
          const id = `smogon-${slug(REGULATION)}-${as}-${s.cutoff}`
          const prevId = i ? `smogon-${slug(REGULATION)}-${plan[i - 1]!.as}-${s.cutoff}` : s.previous
          const snap: MetaSnapshot = {
            ...s,
            id,
            regulation: REGULATION,
            from: `${as}-01`,
            to: `${as}-${new Date(Date.UTC(y, mo, 0)).getUTCDate()}`,
            previous: prevId,
            history: undefined,
          }
          list.push(snap)
          months.push(snap)
          data[id] = async () => {
            const d = await loadMeta(s)
            const news = MOCK_NEWS(REGULATION)
            return Object.fromEntries(
              Object.entries(d)
                .filter(([p]) => !isGone('pokemon', p))
                .map(([p, x]) => [
                  p,
                  i === 0 && news.new.pokemon!.includes(p as PokemonId) ? { ...x!, prev: undefined } : x!,
                ]),
            ) as MetaData
          }
        }
      })
    }
  }

  // Each regulation's months added up, and each family's.
  const byReg = new Map<string, MetaSnapshot[]>()
  for (const s of months) byReg.set(s.regulation, [...(byReg.get(s.regulation) ?? []), s])
  const regsByFamily = new Map<string, string[]>()
  for (const [r, l] of [...byReg].sort((a, b) => a[1][0]!.from.localeCompare(b[1][0]!.from)))
    if (l.length) regsByFamily.set(family(r), [...(regsByFamily.get(family(r)) ?? []), r])
  const cutoffs = [...new Set(months.map((s) => s.cutoff))]
  for (const cutoff of cutoffs) {
    for (const [f, regs] of regsByFamily) {
      let previous: string | undefined
      for (const r of regs) {
        const own = byReg.get(r)!.filter((s) => s.cutoff === cutoff)
        if (!own.length) continue
        const id = `smogon-${slug(r)}-all-${cutoff}`
        if (GENERATED_SNAPSHOTS.some((s) => s.id === id)) continue
        const snap = aggregate(id, own, { regulation: r, period: 'regulation', previous })
        list.push(snap)
        const before = previous
        data[id] = () => merged(own, before ? () => loadMetaById(before, list) : undefined)
        previous = id
      }
      if (regs.length < 2) continue
      const own = regs.flatMap((r) => byReg.get(r)!.filter((s) => s.cutoff === cutoff))
      const id = `smogon-${slug(f)}-all-${cutoff}`
      if (GENERATED_SNAPSHOTS.some((s) => s.id === id)) continue
      list.push(aggregate(id, own, { regulation: f, period: 'family', regulations: regs }))
      const legal = Object.fromEntries(regs.map((r) => [r, new Set(rosterOf(r, rosters))]))
      data[id] = async () => {
        const d = await merged(own)
        for (const [p, x] of Object.entries(d)) {
          const where = regs.filter((r) => legal[r]!.has(p as PokemonId))
          if (where.length < regs.length) x!.legalIn = where
        }
        return d
      }
      rosters[f] = [...new Set(regs.flatMap((r) => [...legal[r]!]))]
    }
  }
  mockSnapshots(list, data, rosters)
  console.info(`Mocked the meta: ${mode} (${list.length} snapshots)`)
}

/** A regulation's legal Pokémon, for a family's: the current one's the dex's, a past one's its roster. */
function rosterOf(r: string, rosters: Record<string, PokemonId[]>): readonly PokemonId[] {
  if (r === REGULATION) return availableIds('pokemon')
  return rosters[r] ?? ROSTERS[r] ?? availableIds('pokemon')
}
const ROSTER_FILE = import.meta.glob<Record<string, PokemonId[]>>('../data/generated/meta/rosters.json', {
  eager: true,
  import: 'default',
})
const ROSTERS: Record<string, PokemonId[]> = Object.values(ROSTER_FILE)[0] ?? {}

function loadMetaById(id: string, list: readonly MetaSnapshot[]): Promise<MetaData> {
  const s = [...GENERATED_SNAPSHOTS, ...list].find((x) => x.id === id)
  if (!s) throw new Error(`mock: no snapshot ${id}`)
  return loadMeta(s)
}

function aggregate(
  id: string,
  own: MetaSnapshot[],
  p: { regulation: string; period: 'regulation' | 'family'; previous?: string; regulations?: string[] },
): MetaSnapshot {
  const first = own[0]!
  const last = own.reduce((a, s) => (s.to > a.to ? s : a))
  return {
    ...first,
    id,
    regulation: p.regulation,
    regulations: p.regulations,
    period: p.period,
    from: own.map((s) => s.from).sort()[0]!,
    to: own
      .map((s) => s.to)
      .sort()
      .at(-1)!,
    battles: own.reduce((a, s) => a + (s.battles ?? 0), 0),
    previous: p.previous,
    // The months' history, as gen-data gives it.
    history: last.history ?? first.history,
  }
}

/** Months' data added up from their shares: each Pokémon's weight its usage times the month's battles. */
async function merged(own: MetaSnapshot[], previous?: () => Promise<MetaData>): Promise<MetaData> {
  const datas = await Promise.all(own.map((s) => loadMeta(s).then((d) => ({ d, b: s.battles ?? 1 }))))
  const battles = datas.reduce((a, x) => a + x.b, 0)
  type Acc = { w: number; brought: number; bw: number; lists: Record<string, Map<string, number>>; pooled: number[][] }
  const acc = new Map<string, Acc>()
  const LISTS = ['moves', 'items', 'abilities', 'teammates', 'natures'] as const
  for (const { d, b } of datas)
    for (const [p, m] of Object.entries(d)) {
      const w = (m!.usage ?? 0) * b
      let a = acc.get(p)
      if (!a)
        acc.set(
          p,
          (a = {
            w: 0,
            brought: 0,
            bw: 0,
            lists: {},
            pooled: [
              [0, 0, 0, 0, 0, 0],
              [0, 0, 0, 0, 0, 0],
            ],
          }),
        )
      a.w += w
      if (m!.brought) {
        a.brought += m!.brought * w
        a.bw += w
      }
      for (const l of LISTS) add(a, l, (m![l] ?? []) as Share<string>[], w, (e) => e.id)
      add(a, 'spreads', m!.spreads ?? [], w, (e) => `${e.nature}:${e.points.join('/')}`)
      add(a, 'speeds', m!.speeds ?? [], w, (e) => `${e.points}:${e.nature}`)
      m!.pooled?.points.forEach((x, i) => (a!.pooled[0]![i]! += x * w))
      m!.pooled?.mult.forEach((x, i) => (a!.pooled[1]![i]! += x * w))
    }
  const shares = <T>(map: Map<string, number> | undefined, w: number, make: (key: string, share: number) => T) =>
    [...(map ?? [])].sort((x, y) => y[1] - x[1]).map(([k, x]) => make(k, Math.round((x / w) * 1e4) / 1e4))
  const before = previous ? await previous() : undefined
  const ranked = [...acc].filter(([, a]) => a.w > 0).sort((x, y) => y[1].w - x[1].w)
  const out: MetaData = {}
  ranked.forEach(([p, a], i) => {
    const m: PokemonMeta = {
      rank: i + 1,
      usage: Math.round((a.w / battles) * 1e4) / 1e4,
      brought: a.bw ? a.brought / a.bw : undefined,
      ...Object.fromEntries(LISTS.map((l) => [l, shares(a.lists[l], a.w, (id, share) => ({ id, share }))])),
      spreads: shares(a.lists.spreads, a.w, (k, share) => {
        const [nature, points] = k.split(':') as [string, string]
        return {
          nature,
          points: points.split('/').map(Number) as [number, number, number, number, number, number],
          share,
        }
      }).slice(0, 6),
      speeds: shares(a.lists.speeds, a.w, (k, share) => {
        const [points, nature] = k.split(':') as [string, string]
        return { points: Number(points), nature, share }
      }),
      pooled: { points: a.pooled[0]!.map((x) => x / a.w), mult: a.pooled[1]!.map((x) => x / a.w) },
    }
    const p0 = before?.[p as PokemonId]
    if (p0) m.prev = { rank: p0.rank, usage: p0.usage }
    out[p as PokemonId] = m
  })
  return out
}

function add<T>(
  a: { lists: Record<string, Map<string, number>> },
  l: string,
  list: T[],
  w: number,
  key: (e: T) => string,
) {
  const map = (a.lists[l] ??= new Map())
  for (const e of list) {
    const share = (e as { share?: number }).share ?? 0
    map.set(key(e), (map.get(key(e)) ?? 0) + share * w)
  }
}
