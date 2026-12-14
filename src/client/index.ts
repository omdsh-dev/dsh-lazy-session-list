/**
 * Browser half of dsh-lazy-session-list: registers the Plugins-page row
 * configuration UI and bilingual zh/en copy.
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots/client'
import { SettingsEntry, SettingsPage, NATIVE_KEYS } from './settings.tsx'
import { settingsEn, settingsZh, type SettingsKey } from './settings-locales.ts'

interface SlotsServiceLike {
  inject(name: string, callback: () => (() => void) | void): () => void
  register(meta: Record<string, unknown>, component: unknown): (() => void) | void
}

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    'lazy-session-list-settings': SettingsKey
  }
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    slots: SlotsServiceLike
  }
}

const SETTINGS_NS = 'lazy-session-list-settings'
const ROW_CONFIG_KEYS = Object.freeze([
  'dsh-lazy-session-list#dsh-lazy-session-list',
])

export const inject = ['slots', 'locale']

export function apply(ctx: ClientContext): void {
  ctx.effect(
    () => ctx.locale.register(SETTINGS_NS, { zh: settingsZh, en: settingsEn }),
    'dsh-lazy-session-list: settings dictionaries',
  )
  ctx.effect(() => ctx.slots.inject('plugins.row.config', () => {
    const disposers: Array<() => void> = []
    for (const key of ROW_CONFIG_KEYS) {
      try {
        const dispose = ctx.slots.register({
          name: 'plugins.row.config',
          key,
          locale: SETTINGS_NS,
        } as any, SettingsEntry as any)
        if (typeof dispose === 'function') disposers.push(dispose)
      } catch {
        // Ignore rejected aliases so the client stays resilient.
      }
    }
    return () => { for (const dispose of disposers) dispose() }
  }), 'dsh-lazy-session-list: row config page')
}

export { NATIVE_KEYS, SettingsEntry, SettingsPage, settingsEn, settingsZh }
