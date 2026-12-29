// The page's own words (`src/lib/sim/words.ts`, `lines.ts`), loaded as the app has them, through Vite.

import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import type { BattleView, LogEvent, Roll } from '../../src/lib/sim/types.ts'

export interface Words {
  effectName(id: string): string
  eventText(e: LogEvent, view: BattleView): string
  rollName(r: Roll, view: BattleView): string
  outcomeName(r: Roll, o: Roll['options'][number], view: BattleView): string
  linesOf(events: readonly LogEvent[], view: BattleView, upTo: number, apart: ReadonlySet<number>): { text: string }[]
}

export async function loadWords(): Promise<Words> {
  // All that Vue and the i18n look for as they load.
  Object.assign(globalThis, { document: { documentElement: {}, createElement: () => ({}) } })
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const vite = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
    resolve: { alias: { '@': `${root}src` } },
  })
  try {
    const names = (await vite.ssrLoadModule('/src/i18n/refName.ts')) as { loadDexNames(locale: string): Promise<void> }
    await names.loadDexNames('en')
    const words = await vite.ssrLoadModule('/src/lib/sim/words.ts')
    const lines = await vite.ssrLoadModule('/src/lib/sim/lines.ts')
    return { ...words, ...lines } as unknown as Words
  } finally {
    await vite.close()
  }
}
