/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REGULATION: string
  readonly VITE_META_SETS?: string
  // Only set on the dev server (.env.development).
  readonly VITE_PROFILE?: string
  // Dev only: the meta mocked up (`src/dev/mockMeta.ts`, `just dev-mock <mode>`).
  readonly VITE_MOCK_REGULATION?: string
}
