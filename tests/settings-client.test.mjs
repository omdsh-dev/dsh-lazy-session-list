/**
 * Client closure and UI settings page tests for dsh-lazy-session-list.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import vm from 'node:vm'
import React from 'react'
import * as jsxRuntime from 'react/jsx-runtime'
import TestRenderer, { act } from 'react-test-renderer'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

function loadClientBundle() {
  const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
  let loaded = null
  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(entry) { loaded = entry },
      },
    },
    console,
  }
  vm.runInNewContext(source, sandbox, { filename: 'lib/client.js' })
  assert.ok(loaded, 'client bundle must call window.__ModuleLoader__.load')
  assert.equal(loaded.id, 'dsh-lazy-session-list')
  const mod = loaded.factory((spec) => {
    if (spec === 'react') return React
    if (spec === 'react/jsx-runtime') return jsxRuntime
    throw new Error(`unexpected client require: ${spec}`)
  })
  return mod
}

function makeForm(overrides = {}) {
  const calls = []
  return {
    calls,
    state: {
      status: 'ready',
      writable: true,
      revision: 1,
      value: {
        listProjectionKeys: ['title', 'sessionListMetadata', 'subagentCatalog', 'agentPreset'],
      },
      ...overrides,
    },
    async mutate(ops, revision) {
      calls.push({ ops, revision })
      return true
    },
  }
}

test('client closure registers locale dictionaries and plugins.row.config slot', () => {
  const mod = loadClientBundle()
  assert.deepEqual([...mod.inject], ['slots', 'locale'])
  const locales = []
  const registered = []
  const cleanups = []
  const ctx = {
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') cleanups.push(dispose)
    },
    locale: {
      register(ns, dicts) {
        locales.push({ ns, dicts })
        return () => {}
      },
    },
    slots: {
      inject(_name, fn) { return fn() },
      register(meta, component) {
        registered.push({ meta, component })
        return () => {}
      },
    },
  }
  mod.apply(ctx)
  assert.equal(locales.length, 1)
  assert.equal(locales[0].ns, 'lazy-session-list-settings')
  assert.ok(locales[0].dicts.zh.title)
  assert.ok(locales[0].dicts.en.title)
  assert.equal(registered.length, 1)
  assert.equal(registered[0].meta.name, 'plugins.row.config')
  assert.equal(registered[0].meta.key, 'dsh-lazy-session-list#dsh-lazy-session-list')
  assert.equal(registered[0].component, mod.SettingsEntry)
})

test('SettingsEntry renders summary view and loading/unavailable states', () => {
  const { SettingsEntry, settingsZh } = loadClientBundle()
  const t = (key) => settingsZh[key]

  let renderer
  act(() => {
    renderer = TestRenderer.create(React.createElement(SettingsEntry, { view: 'summary', t }))
  })
  assert.equal(renderer.toJSON().children.join(''), settingsZh.summary)

  act(() => {
    renderer.update(React.createElement(SettingsEntry, { form: { state: { status: 'loading' } }, t }))
  })
  assert.ok(JSON.stringify(renderer.toJSON()).includes(settingsZh.loading))

  act(() => {
    renderer.update(React.createElement(SettingsEntry, { form: { state: { status: 'error' } }, t }))
  })
  assert.ok(JSON.stringify(renderer.toJSON()).includes(settingsZh.unavailable))
})

test('toggling native keys, adding/removing custom keys, resetting defaults, and saving', async () => {
  const { SettingsPage, settingsZh } = loadClientBundle()
  const t = (key) => settingsZh[key]
  const form = makeForm()

  let renderer
  act(() => {
    renderer = TestRenderer.create(React.createElement(SettingsPage, { form, t }))
  })

  // Initially clean: 4 native switches on, reset-defaults disabled, no footer.
  const switches = renderer.root.findAllByProps({ role: 'switch' })
  assert.equal(switches.length, 4)
  for (const sw of switches) assert.equal(sw.props['aria-checked'], true)
  const resetBtn = renderer.root.findByProps({ id: 'lazy-session-list-reset-defaults' })
  assert.equal(resetBtn.props.disabled, true)
  assert.equal(renderer.root.findAllByProps({ id: 'lazy-session-list-settings-footer' }).length, 0)

  // Turn off agentPreset switch.
  act(() => { switches[3].props.onClick() })
  assert.equal(renderer.root.findAllByProps({ role: 'switch' })[3].props['aria-checked'], false)
  assert.equal(renderer.root.findByProps({ id: 'lazy-session-list-reset-defaults' }).props.disabled, false)
  assert.equal(renderer.root.findAllByProps({ id: 'lazy-session-list-settings-footer' }).length, 1)

  // Reject native key entered as custom key.
  const input = renderer.root.findByProps({ id: 'lazy-session-list-custom-input' })
  const addForm = renderer.root.findByType('form')
  act(() => { input.props.onChange({ target: { value: 'title' } }) })
  act(() => { addForm.props.onSubmit({ preventDefault() {} }) })
  assert.equal(renderer.root.findByProps({ id: 'lazy-session-list-custom-error' }).children.join(''), settingsZh.errNative)

  // Add valid custom key.
  act(() => {
    renderer.root.findByProps({ id: 'lazy-session-list-custom-input' }).props.onChange({ target: { value: 'deploymentIndex' } })
  })
  act(() => { addForm.props.onSubmit({ preventDefault() {} }) })
  assert.equal(renderer.root.findAllByProps({ 'data-lazy-custom-key': 'deploymentIndex' }).length, 1)

  // Reject duplicate custom key.
  act(() => {
    renderer.root.findByProps({ id: 'lazy-session-list-custom-input' }).props.onChange({ target: { value: 'deploymentIndex' } })
  })
  act(() => { addForm.props.onSubmit({ preventDefault() {} }) })
  assert.equal(renderer.root.findByProps({ id: 'lazy-session-list-custom-error' }).children.join(''), settingsZh.errDuplicate)

  // Save sends exact op with canonical order.
  const saveBtn = renderer.root.findByProps({ 'data-settings-save': true })
  await act(async () => { await saveBtn.props.onClick() })
  assert.equal(form.calls.length, 1)
  assert.deepEqual(JSON.parse(JSON.stringify(form.calls[0])), {
    ops: [{
      op: 'set',
      path: ['listProjectionKeys'],
      value: ['title', 'sessionListMetadata', 'subagentCatalog', 'deploymentIndex'],
    }],
    revision: 1,
  })
})

test('empty allowlist shows warning and restore defaults recovers all 4 native keys', () => {
  const { SettingsPage, settingsZh } = loadClientBundle()
  const t = (key) => settingsZh[key]
  const form = makeForm({ value: { listProjectionKeys: [] } })

  let renderer
  act(() => {
    renderer = TestRenderer.create(React.createElement(SettingsPage, { form, t }))
  })
  assert.equal(renderer.root.findAllByProps({ id: 'lazy-session-list-empty-warn' }).length, 1)

  const resetBtn = renderer.root.findByProps({ id: 'lazy-session-list-reset-defaults' })
  assert.equal(resetBtn.props.disabled, false)
  act(() => { resetBtn.props.onClick() })
  assert.equal(renderer.root.findAllByProps({ id: 'lazy-session-list-empty-warn' }).length, 0)
  for (const sw of renderer.root.findAllByProps({ role: 'switch' })) {
    assert.equal(sw.props['aria-checked'], true)
  }
})
