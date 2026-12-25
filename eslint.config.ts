import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'

/** The files that may know of the dex's Not legal entries: the dex's views and the Not legal components. */
const DEX_ONLY = [
  'src/components/outside/**',
  ...['Pokedex', 'Moves', 'Abilities', 'Items', 'Pokemon', 'Move', 'Ability', 'Item'].map(
    (v) => `src/views/${v}View.vue`,
  ),
]

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{ts,mts,tsx,vue}'],
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**', 'vendor/showdown-sim/index.js']),

  pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  // The dex's Not legal entries (`src/data/outside.ts`) are for the dex alone: nothing else may know they exist, so
  // only the dex's views and the Not legal components import them, and only `outside.ts` reads their files.
  {
    name: 'app/outside-dex-only',
    files: ['src/**/*.{ts,mts,tsx,vue}'],
    ignores: ['src/data/outside.ts', ...DEX_ONLY],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/data/outside', '**/data/outside.ts', '**/components/outside/*', '**/generated/outside/*'],
              message: "The dex's Not legal entries are for the dex's views alone (src/data/outside.ts).",
            },
          ],
        },
      ],
      // Nor loaded on demand.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'ImportExpression[source.value=/\\/(data|components|generated)\\/outside\\b/]',
          message: "The dex's Not legal entries are for the dex's views alone (src/data/outside.ts).",
        },
      ],
    },
  },
  {
    name: 'app/outside-files',
    files: DEX_ONLY,
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/generated/outside/*'],
              message: 'Read the Not legal entries through src/data/outside.ts.',
            },
          ],
        },
      ],
    },
  },

  // Formatting is Prettier's job; turn off any ESLint rules that overlap with it.
  skipFormatting,
)
