import { symbols, type Context } from '@deepseek-ai/cordis'
import {
  Config,
  DEFAULT_LIST_PROJECTION_KEYS,
  mountSettings,
  readListProjectionKeys,
  type LazySessionListConfig,
} from './config.js'
import type { SessionControllerLike, SessionListResult } from './host.js'

export { Config, DEFAULT_LIST_PROJECTION_KEYS, readListProjectionKeys }
export type { LazySessionListConfig }

export const name = 'dsh-lazy-session-list'
export const inject = ['sessionController']

/** Keep list indexes at the list boundary, after native authorization. */
export function apply(ctx: Context, config: LazySessionListConfig = { listProjectionKeys: [...DEFAULT_LIST_PROJECTION_KEYS] }): void {
  mountSettings(ctx)
  const controller = (ctx.sessionController as unknown as Record<symbol, SessionControllerLike>)[symbols.original] ?? ctx.sessionController

  ctx.effect(() => {
    const descriptor = Object.getOwnPropertyDescriptor(controller, 'list')
    const original = controller.list
    let active = true

    async function list(this: SessionControllerLike, ...args: unknown[]): Promise<SessionListResult> {
      // Cordis supplies the caller's invocation through this receiver. Binding the
      // original to the plugin or raw instance would lose per-session access checks.
      const result = await Reflect.apply(original, this, args) as SessionListResult
      if (!active) return result
      // Read the live volatile allowlist per call so UI settings take effect immediately.
      const retainedKeys = new Set(readListProjectionKeys(config))
      return {
        ...result,
        items: result.items.map(item => {
          const projections = item.projections
          if (projections === undefined) return item
          const keys = Object.keys(projections.values)
          if (keys.every(key => retainedKeys.has(key))) return item
          const values = { ...projections.values }
          for (const key of keys) if (!retainedKeys.has(key)) delete values[key]
          // Omit entire keys so a full baseline at the same seq can still seed them.
          return { ...item, projections: { ...projections, values } }
        }),
      }
    }

    Object.defineProperty(controller, 'list', { configurable: true, writable: true, value: list })
    return () => {
      // A later wrapper may retain this function, or restore it after disposal.
      // Disable it first, including calls already awaiting the native list.
      active = false
      if (Object.getOwnPropertyDescriptor(controller, 'list')?.value !== list) return
      if (descriptor === undefined) Reflect.deleteProperty(controller, 'list')
      else Object.defineProperty(controller, 'list', descriptor)
    }
  }, 'dsh-lazy-session-list: defer non-index projections')
}
