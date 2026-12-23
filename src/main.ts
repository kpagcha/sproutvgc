import './styles/main.css'
import './styles/retro.css'

import { createApp } from 'vue'
import App from './App.vue'
import { router } from './router'
import { vTip } from './directives/tip'
import { retryFailedStylesheets } from './lib/cssRetry'
import { vWait } from './lib/imageWait'
import { preloadSheets } from './lib/sprites'
import { initAccount } from './composables/useAccount'

retryFailedStylesheets()
preloadSheets()

const app = createApp(App)
// Dev-only profiler, switched on with VITE_PROFILE (see .env.development).
app.config.performance = import.meta.env.DEV && import.meta.env.VITE_PROFILE === 'true'
const start = () => {
  // Signed in on this device, or back from signing in: the session picked up (`VITE_ACCOUNTS` only).
  initAccount(router)
  app.use(router).directive('tip', vTip).directive('wait', vWait).mount('#app')
}
// Dev only: the meta's scenarios mocked up (`src/dev/mockMeta.ts`, `just dev-mock <mode>`), set before the app mounts.
if (import.meta.env.DEV && import.meta.env.VITE_MOCK_REGULATION)
  void import('./dev/mockMeta').then((m) => m.install(import.meta.env.VITE_MOCK_REGULATION!)).finally(start)
else start()
