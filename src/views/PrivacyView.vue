<script setup lang="ts">
import { computed } from 'vue'
import { locale, t, tSplit } from '@/i18n'
import { ACCOUNTS } from '@/composables/useAccount'

// What the site keeps about its readers: what stays in the browser and what others see of a visit, then, while there
// are accounts, what one keeps, where, who sees it and how to delete it. A row each, as the credits. Kept true by hand:
// a new service the site loads from, or anything more kept of an account, goes here, and `UPDATED` with it.
const UPDATED = '2026-12-22'
const updated = computed(() =>
  new Date(`${UPDATED}T00:00:00Z`).toLocaleDateString(locale.value, { dateStyle: 'long', timeZone: 'UTC' }),
)
const deleting = computed(() => tSplit('privacy.delete', 'settings'))
</script>

<template>
  <div class="panel privacy">
    <h1>{{ t('title.privacy') }}</h1>
    <p class="muted intro">{{ t('privacy.updated', { date: updated }) }}</p>

    <dl>
      <div>
        <dt>{{ t('privacy.browserTitle') }}</dt>
        <dd>
          <p>{{ t('privacy.browser') }}</p>
        </dd>
      </div>
      <div>
        <dt>{{ t('privacy.visitsTitle') }}</dt>
        <dd>
          <p><a href="https://umami.is/" rel="noopener">Umami</a> {{ t('privacy.umami') }}</p>
          <p><a href="https://pages.github.com/" rel="noopener">GitHub Pages</a> {{ t('privacy.github') }}</p>
          <p><a href="https://fonts.google.com/" rel="noopener">Google Fonts</a> {{ t('privacy.fonts') }}</p>
        </dd>
      </div>
      <template v-if="ACCOUNTS">
        <div>
          <dt>{{ t('privacy.accountTitle') }}</dt>
          <dd>
            <p>{{ t('privacy.identity') }}</p>
            <p>{{ t('privacy.synced') }}</p>
            <p>{{ t('privacy.purpose') }}</p>
          </dd>
        </div>
        <div>
          <dt>{{ t('privacy.whereTitle') }}</dt>
          <dd>
            <p><a href="https://supabase.com/" rel="noopener">Supabase</a>{{ t('privacy.where') }}</p>
          </dd>
        </div>
        <div>
          <dt>{{ t('privacy.whoTitle') }}</dt>
          <dd>
            <p>{{ t('privacy.who') }}</p>
            <p>{{ t('privacy.links') }}</p>
          </dd>
        </div>
        <div>
          <dt>{{ t('privacy.deleteTitle') }}</dt>
          <dd>
            <p>
              {{ deleting[0]
              }}<RouterLink :to="{ name: 'settings', hash: '#account' }">{{ t('title.settings') }}</RouterLink
              >{{ deleting[1] }}
            </p>
            <p>{{ t('privacy.backups') }}</p>
            <p>{{ t('privacy.deletedId') }}</p>
          </dd>
        </div>
      </template>
      <div>
        <dt>{{ t('privacy.contactTitle') }}</dt>
        <dd>
          <p>
            <a href="https://github.com/kpagcha/sproutvgc/issues" rel="noopener">{{ t('privacy.contact') }}</a>
            {{ t('privacy.contactNote') }}
          </p>
        </dd>
      </div>
    </dl>
  </div>
</template>

<style scoped>
.intro {
  margin: 4px 0 16px;
}
/* A row per subject: what it is at the left, a column of its own, what there is to say beside it; on a phone, one over
   the other. As the credits'. */
dl {
  margin: 0;
}
dl > div {
  display: grid;
  grid-template-columns: 14rem minmax(0, 1fr);
  gap: 4px 16px;
  padding: 10px 0;
  border-top: 1px solid var(--border);
}
dt {
  color: var(--muted);
}
dd {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 70ch;
  margin: 0;
}
dd p {
  margin: 0;
}
@media (max-width: 560px) {
  dl > div {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
