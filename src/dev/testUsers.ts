// Test users for Supabase run locally (the dev server's default): any name, made the first time it signs in, as from
// Discord or Google. Behind it an email and password user (the local stack allows them; the real project has email
// off), its metadata in the provider's own shape (Discord's display name in `custom_claims.global_name`, Google's
// `full_name` and `picture`), so the app reads it as it reads a real user's, `test_provider` saying which. The same name
// from the other provider is another user, as it would be for real. Its picture a Pokémon's sprite: the one it's named
// after, or one picked by its name. The users made are remembered in this browser, to sign in as again in a click.

import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { POKEMON, spriteUrl } from '@/data/pokemon'
import type { PokemonId } from '@/data/dex'
import type { Provider } from '@/composables/useAccount'

export interface TestUser {
  name: string
  provider: Provider
}

const PASSWORD = 'sproutvgc-test'
const KEY = 'sproutvgc.dev.testUsers'
const KEEP = 16

const slug = (name: string) =>
  name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'user'

const WITH_SPRITE = (Object.keys(POKEMON) as PokemonId[]).filter((id) => !POKEMON[id].noSprite)

/** The Pokémon a name starts with ("garchomp42"), or one picked by the name. */
function pictureOf(name: string): string {
  const s = slug(name).replace(/[^a-z]/g, '')
  const named = WITH_SPRITE.filter((id) => s.startsWith(id)).sort((a, b) => b.length - a.length)[0]
  let hash = 0
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0
  return location.origin + spriteUrl(named ?? WITH_SPRITE[hash % WITH_SPRITE.length]!)
}

/** A name not used yet: a Pokémon's, a number after it. */
export function randomName(): string {
  const id = WITH_SPRITE[Math.floor(Math.random() * WITH_SPRITE.length)]!
  return `${id}${Math.floor(Math.random() * 90 + 10)}`
}

/** As the provider fills a user's metadata in. */
function metadataOf({ name, provider }: TestUser) {
  const picture = pictureOf(name)
  return provider === 'discord'
    ? {
        full_name: slug(name),
        avatar_url: picture,
        custom_claims: { global_name: name.trim() },
        test_provider: provider,
      }
    : { full_name: name.trim(), name: name.trim(), avatar_url: picture, picture, test_provider: provider }
}

/** Signs in as the user, making it the first time. */
export function testSession(user: TestUser) {
  return async (sb: SupabaseClient): Promise<Session> => {
    const email = `${slug(user.name)}.${user.provider}@sproutvgc.local`
    const signedIn = await sb.auth.signInWithPassword({ email, password: PASSWORD })
    let session = signedIn.data.session
    if (signedIn.error?.code === 'invalid_credentials') {
      const made = await sb.auth.signUp({ email, password: PASSWORD, options: { data: metadataOf(user) } })
      if (made.error) throw made.error
      session = made.data.session
    } else if (signedIn.error) throw signedIn.error
    if (!session) throw new Error('No session')
    remember(user)
    return session
  }
}

export function rememberedUsers(): TestUser[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? (list as TestUser[]) : []
  } catch {
    return []
  }
}

function remember(user: TestUser) {
  const same = (u: TestUser) => slug(u.name) === slug(user.name) && u.provider === user.provider
  const list = [{ name: user.name.trim(), provider: user.provider }, ...rememberedUsers().filter((u) => !same(u))]
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, KEEP)))
  } catch {
    // Storage unavailable: not remembered.
  }
}
