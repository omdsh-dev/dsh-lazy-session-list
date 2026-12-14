/**
 * Self-contained host, volatile config, and package contract tests for
 * dsh-lazy-session-list (does not require the full host peer closure).
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Context, Service, symbols } from '@deepseek-ai/cordis'
import * as plugin from '../lib/index.js'

const DEFAULT_KEYS = ['title', 'sessionListMetadata', 'subagentCatalog', 'agentPreset']

function row(sessionId, kind = 'cached') {
  return {
    sessionId,
    updatedAt: 123,
    blank: false,
    projections: {
      kind,
      asOfSeq: 7,
      values: {
        title: sessionId,
        sessionListMetadata: { blank: false, lastPromptAt: 123 },
        subagentCatalog: [],
        agentPreset: 'eng-ptc',
        customIndex: { badge: 'ok' },
        heavyPayload: { entries: [{ seq: 1, text: 'large' }] },
      },
    },
  }
}

class MockSessionController extends Service {
  constructor(ctx, rows) {
    super(ctx, 'sessionController')
    this.rows = rows
  }
  async list(_request, signal) {
    signal?.throwIfAborted()
    let allowed
    try { allowed = this.ctx.invocation?.allowed } catch { allowed = undefined }
    return {
      items: allowed === undefined
        ? this.rows
        : this.rows.filter(item => allowed.includes(item.sessionId)),
    }
  }
}

class MockSettings extends Service {
  constructor(ctx) {
    super(ctx, 'settings')
    this.calls = []
    this.disposed = 0
  }
  configure(options, fiber) {
    this.calls.push({ options, fiber })
    return () => { this.disposed += 1 }
  }
}

async function setupHost(t, rows = [row('one'), row('two', 'sequenced')]) {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await ctx.plugin(MockSessionController, rows).await()
  await ctx.plugin(MockSettings).await()
  return ctx
}

test('DSH 0.3.0-rc.1 manifest contract and client export', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.name, 'dsh-lazy-session-list')
  assert.equal(pkg.engines.dsh, '>=0.3.0-rc.1 <0.4.0')
  assert.equal(pkg.peerDependencies['@deepseek-ai/cordis'], '~4.2.0')
  assert.equal(pkg.peerDependencies['@deepseek-ai/dsh-api-session-controller'], '>=0.3.0-rc.1 <0.4.0')
  assert.equal(pkg.peerDependencies.react, '^19.3.1')
  assert.equal(pkg.dependencies['@deepseek-ai/schemastery'], '~3.20.0')
  assert.equal(pkg.exports['./client'], './lib/client.js')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.deepEqual(pkg.dsh.client.inject, [
    '@deepseek-ai/dsh-client-locale',
    '@deepseek-ai/dsh-client-ui-settings',
  ])
})

test('default allowlist retains 4 native keys and registers custom settings page', async (t) => {
  const rows = [row('one'), row('two', 'sequenced')]
  const before = structuredClone(rows)
  const ctx = await setupHost(t, rows)
  const fiber = ctx.plugin(plugin)
  await fiber.await()

  assert.equal(ctx.settings.calls.length, 1)
  assert.deepEqual(ctx.settings.calls[0].options, { auto: false })

  const result = await ctx.sessionController.list({})
  assert.equal(result.items.length, 2)
  for (const item of result.items) {
    assert.deepEqual(Object.keys(item.projections.values), DEFAULT_KEYS)
    assert.equal(Object.hasOwn(item.projections.values, 'heavyPayload'), false)
    assert.equal(Object.hasOwn(item.projections.values, 'customIndex'), false)
  }
  assert.deepEqual(rows, before, 'must not mutate host rows')

  await fiber.dispose()
  assert.equal(ctx.settings.disposed, 1)
  const afterDispose = await ctx.sessionController.list({})
  assert.equal(Object.hasOwn(afterDispose.items[0].projections.values, 'heavyPayload'), true)
})

test('volatile listProjectionKeys updates apply immediately on the next list call without remounting', async (t) => {
  const ctx = await setupHost(t)
  const VOLATILE_WRITE = Symbol.for('cosmokit.volatile.write')
  let live = [...DEFAULT_KEYS]
  const ref = {
    get: () => live,
    [VOLATILE_WRITE]: (next) => { live = next },
  }

  // Mount with a Cordis-style volatile reference (as Loader creates for `.volatile()` fields).
  const fiber = ctx.plugin({
    name: plugin.name,
    inject: plugin.inject,
    apply: (inner) => plugin.apply(inner, { listProjectionKeys: ref }),
  })
  await fiber.await()

  const first = await ctx.sessionController.list({})
  assert.deepEqual(Object.keys(first.items[0].projections.values), DEFAULT_KEYS)

  // Hot-update volatile value: add customIndex and drop agentPreset.
  live = ['title', 'sessionListMetadata', 'subagentCatalog', 'customIndex']
  const second = await ctx.sessionController.list({})
  assert.deepEqual(Object.keys(second.items[0].projections.values), [
    'title',
    'sessionListMetadata',
    'subagentCatalog',
    'customIndex',
  ])

  // Hot-update to empty allowlist omits all projection keys.
  live = []
  const third = await ctx.sessionController.list({})
  assert.deepEqual(Object.keys(third.items[0].projections.values), [])
})

test('preserves per-invocation access policy and restores controller descriptor on unload', async (t) => {
  const ctx = await setupHost(t)
  const raw = ctx.sessionController[symbols.original]
  const beforeDesc = Object.getOwnPropertyDescriptor(raw, 'list')
  const fiber = ctx.plugin(plugin)
  await fiber.await()

  const limited = ctx.extend({ invocation: { allowed: ['one'] } }).get('sessionController')
  const full = ctx.extend({ invocation: { allowed: ['one', 'two'] } }).get('sessionController')
  const [a, b] = await Promise.all([limited.list({}), full.list({})])
  assert.deepEqual(a.items.map(i => i.sessionId), ['one'])
  assert.deepEqual(b.items.map(i => i.sessionId), ['one', 'two'])

  await fiber.dispose()
  assert.deepEqual(Object.getOwnPropertyDescriptor(raw, 'list'), beforeDesc)
})

test('rejects invalid listProjectionKeys config before wrapping', async (t) => {
  const ctx = await setupHost(t)
  const raw = ctx.sessionController[symbols.original]
  const original = raw.list
  const fiber = ctx.plugin(plugin, { listProjectionKeys: [123] })
  await assert.rejects(fiber.await(), /invalid config/)
  assert.equal(raw.list, original)
})
