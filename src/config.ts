/** Formal row Config, volatile live reader, and settings page registration. */
import type { Context } from '@deepseek-ai/cordis'
import Schema from '@deepseek-ai/schemastery'
import type {} from './host.js'

/** Native DSH projection keys retained in session/list by default. */
export const DEFAULT_LIST_PROJECTION_KEYS = Object.freeze([
  'title',
  'sessionListMetadata',
  'subagentCatalog',
  'agentPreset',
] as const)

/** Formal row schema; listProjectionKeys hot-updates without reloading the profile. */
export const Config = Schema.object({
  listProjectionKeys: Schema.array(Schema.string())
    .default([...DEFAULT_LIST_PROJECTION_KEYS])
    .description('Complete allowlist of projection keys retained in session/list; all other keys load per session.')
    .volatile(),
})

/** Row config after schema resolution. */
export interface LazySessionListConfig {
  listProjectionKeys: readonly string[] | { get(): readonly string[] }
}

/** Shared cosmokit volatile-reference symbol (identical across package copies). */
const VOLATILE_WRITE = Symbol.for('cosmokit.volatile.write')

function unwrapVolatile(value: unknown): unknown {
  if (
    typeof value === 'object'
    && value !== null
    && typeof (value as { get?: unknown }).get === 'function'
    && (VOLATILE_WRITE in value || !Array.isArray(value))
  ) {
    return (value as { get(): unknown }).get()
  }
  return value
}

/**
 * Read the current live allowlist from either a plain object or a Cordis
 * volatile config reference. Falls back to the native defaults if missing.
 */
export function readListProjectionKeys(config: unknown): readonly string[] {
  const source = config !== null && typeof config === 'object'
    ? (config as Record<string, unknown>).listProjectionKeys
    : undefined
  const raw = unwrapVolatile(source)
  if (!Array.isArray(raw)) return DEFAULT_LIST_PROJECTION_KEYS
  return raw.filter((item): item is string => typeof item === 'string')
}

/** Use the custom browser settings page instead of an auto-generated form. */
export function mountSettings(ctx: Context): void {
  ctx.inject(['settings'], (inner) => {
    const dispose = inner.settings.configure({ auto: false }, ctx.fiber)
    if (typeof dispose === 'function') {
      inner.effect(() => dispose, 'dsh-lazy-session-list: settings page')
    }
  })
}
