/** Row configuration page: session/list retained projection allowlist. */
import { useCallback, useState, type FormEvent } from 'react'
import { settingsEn, type SettingsKey } from './settings-locales.ts'
import css from './settings.module.css'

export const NATIVE_KEYS = Object.freeze([
  'title',
  'sessionListMetadata',
  'subagentCatalog',
  'agentPreset',
] as const)

type NativeKey = (typeof NATIVE_KEYS)[number]

const NATIVE_KEY_SET: ReadonlySet<string> = new Set(NATIVE_KEYS)

const NATIVE_META: ReadonlyArray<{
  key: NativeKey
  labelKey: SettingsKey
  descKey: SettingsKey
}> = Object.freeze([
  { key: 'title', labelKey: 'keyTitleLabel', descKey: 'keyTitleDesc' },
  { key: 'sessionListMetadata', labelKey: 'keyMetadataLabel', descKey: 'keyMetadataDesc' },
  { key: 'subagentCatalog', labelKey: 'keySubagentLabel', descKey: 'keySubagentDesc' },
  { key: 'agentPreset', labelKey: 'keyPresetLabel', descKey: 'keyPresetDesc' },
])

interface DraftState {
  revision: number
  keys: string[]
}

const fallbackT = (key: SettingsKey): string => settingsEn[key]

function normalizeKeys(value: unknown): string[] {
  const raw = (value !== null && typeof value === 'object')
    ? (value as Record<string, unknown>).listProjectionKeys
    : undefined
  if (!Array.isArray(raw)) return [...NATIVE_KEYS]
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (trimmed === '' || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

function sameKeys(left: readonly string[], right: readonly string[]): boolean {
  if (left.length !== right.length) return false
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return false
  }
  return true
}

function isDefaultKeys(keys: readonly string[]): boolean {
  return sameKeys(keys, NATIVE_KEYS)
}

/** Order native keys canonically first, then preserve custom key order. */
function canonicalizeKeys(keys: readonly string[]): string[] {
  const selected = new Set(keys)
  const orderedNative = NATIVE_KEYS.filter((key) => selected.has(key))
  const custom = keys.filter((key) => !NATIVE_KEY_SET.has(key))
  return [...orderedNative, ...custom]
}

/** Page body, rendered inside the settings host's row config page. */
export function SettingsPage({ form, t = fallbackT }: { form?: any; t?: (key: SettingsKey) => string }) {
  const state = form?.state
  const revision: number | undefined = state?.revision
  const hostKeys = state?.status === 'ready' ? normalizeKeys(state.value) : null
  const [draft, setDraft] = useState<DraftState | null>(null)
  const [customInput, setCustomInput] = useState('')
  const [inputError, setInputError] = useState<SettingsKey | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)

  const liveKeys = draft !== null && draft.revision === revision ? draft.keys : hostKeys
  const writable = state?.status === 'ready' && state?.writable === true
  const dirty = hostKeys !== null && liveKeys !== null && !sameKeys(hostKeys, liveKeys)

  const editKeys = useCallback((mutate: (current: readonly string[]) => string[]) => {
    setNotice(null)
    if (hostKeys === null) return
    setDraft((previous) => {
      const current = previous !== null && previous.revision === revision ? previous.keys : hostKeys
      return { revision: revision ?? 0, keys: canonicalizeKeys(mutate(current)) }
    })
  }, [hostKeys, revision])

  const save = useCallback(async () => {
    if (form === undefined || hostKeys === null || liveKeys === null) return
    if (!writable || busy || !dirty) return
    setBusy(true)
    setNotice(null)
    try {
      const accepted = await form.mutate(
        [{ op: 'set', path: ['listProjectionKeys'], value: [...liveKeys] }],
        revision,
      )
      if (accepted) {
        setDraft(null)
        setNotice({ tone: 'ok', text: t('saved') })
      } else {
        setNotice({ tone: 'error', text: t('conflict') })
      }
    } catch (error) {
      setNotice({ tone: 'error', text: t('saveFailed') + String((error as any)?.message ?? error) })
    } finally {
      setBusy(false)
    }
  }, [busy, dirty, form, hostKeys, liveKeys, revision, t, writable])

  if (state === undefined) {
    return <div className={css.cfg}><p className={css.note} role="status">{t('waiting')}</p></div>
  }
  if (state.status === 'loading') {
    return <div className={css.cfg}><p className={css.note} role="status">{t('loading')}</p></div>
  }
  if (hostKeys === null || liveKeys === null) {
    return <div className={css.cfg}><p className={css.note} role="alert">{t('unavailable')}</p></div>
  }

  const controlsDisabled = !writable || busy
  const activeSet = new Set(liveKeys)
  const customKeys = liveKeys.filter((key) => !NATIVE_KEY_SET.has(key))
  const atDefaults = isDefaultKeys(liveKeys)
  const footerVisible = dirty || busy || notice !== null
  const footerText = busy ? t('saving') : notice !== null ? notice.text : t('dirty')
  const footerError = notice?.tone === 'error'

  const handleToggleNative = (key: NativeKey) => {
    editKeys((current) => {
      const set = new Set(current)
      if (set.has(key)) set.delete(key)
      else set.add(key)
      return [...set]
    })
  }

  const handleAddCustom = (event: FormEvent) => {
    event.preventDefault()
    if (controlsDisabled) return
    const trimmed = customInput.trim()
    if (trimmed === '') {
      setInputError('errEmpty')
      return
    }
    if (NATIVE_KEY_SET.has(trimmed)) {
      setInputError('errNative')
      return
    }
    if (activeSet.has(trimmed)) {
      setInputError('errDuplicate')
      return
    }
    setInputError(null)
    setCustomInput('')
    editKeys((current) => [...current, trimmed])
  }

  const handleRemoveCustom = (key: string) => {
    editKeys((current) => current.filter((item) => item !== key))
  }

  const handleResetDefaults = () => {
    setInputError(null)
    editKeys(() => [...NATIVE_KEYS])
  }

  return (
    <div className={css.cfg} aria-busy={busy} data-settings-dirty={dirty} data-settings-busy={busy}>
      <header className={css.pageHead}>
        <h2 className={css.title} id="lazy-session-list-title">{t('title')}</h2>
        <p className={css.purpose}>{t('purpose')}</p>
        {writable ? null : <p className={css.note} role="status">{t('readonly')}</p>}
      </header>

      <section className={css.group} aria-label={t('title')}>
        <div className={css.section} data-lazy-section="native">
          <div className={css.sectionHead}>
            <h3 className={css.sectionLabel} id="lazy-session-list-native-label">{t('nativeTitle')}</h3>
            <div className={css.sectionMeta}>
              <span className={css.count} data-lazy-count={liveKeys.length}>
                {t('retainedCount').replace('{count}', String(liveKeys.length))}
              </span>
              <button
                type="button"
                className={`${css.button} ${css.buttonSm}`}
                id="lazy-session-list-reset-defaults"
                disabled={controlsDisabled || atDefaults}
                onClick={handleResetDefaults}
              >
                {t('resetDefaults')}
              </button>
            </div>
          </div>
          <p className={css.sectionNote}>{t('nativeHint')}</p>
          <div className={css.rows} role="group" aria-labelledby="lazy-session-list-native-label">
            {NATIVE_META.map((item) => {
              const checked = activeSet.has(item.key)
              const labelId = `lazy-key-${item.key}-label`
              const descId = `lazy-key-${item.key}-desc`
              return (
                <div className={css.row} key={item.key} data-lazy-key={item.key}>
                  <div className={css.rowText}>
                    <div className={css.rowHead}>
                      <span className={css.rowLabel} id={labelId}>{t(item.labelKey)}</span>
                      <code className={css.keyCode}>{item.key}</code>
                    </div>
                    <p className={css.rowDesc} id={descId}>{t(item.descKey)}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-labelledby={labelId}
                    aria-describedby={descId}
                    className={css.switch}
                    disabled={controlsDisabled}
                    onClick={() => { handleToggleNative(item.key) }}
                  >
                    <span className={css.switchThumb} aria-hidden="true" />
                  </button>
                </div>
              )
            })}
          </div>
          {liveKeys.length === 0 && (
            <p className={css.warnNote} id="lazy-session-list-empty-warn" role="status">{t('emptyWarn')}</p>
          )}
        </div>

        <div className={css.section} data-lazy-section="custom">
          <h3 className={css.sectionLabel} id="lazy-session-list-custom-label">{t('customTitle')}</h3>
          <p className={css.sectionNote} id="lazy-session-list-custom-hint">{t('customHint')}</p>
          <form className={css.addForm} onSubmit={handleAddCustom}>
            <input
              id="lazy-session-list-custom-input"
              className={css.input}
              type="text"
              aria-label={t('customInputLabel')}
              aria-describedby={inputError !== null ? 'lazy-session-list-custom-error' : 'lazy-session-list-custom-hint'}
              aria-invalid={inputError !== null || undefined}
              placeholder={t('customPlaceholder')}
              value={customInput}
              disabled={controlsDisabled}
              onChange={(event) => {
                setCustomInput(event.target.value)
                if (inputError !== null) setInputError(null)
              }}
            />
            <button
              type="submit"
              className={css.button}
              id="lazy-session-list-custom-add"
              disabled={controlsDisabled || customInput.trim() === ''}
            >
              {t('addKey')}
            </button>
          </form>
          {inputError !== null && (
            <p className={css.fieldError} id="lazy-session-list-custom-error" role="alert">{t(inputError)}</p>
          )}
          {customKeys.length === 0 ? (
            <p className={css.note} id="lazy-session-list-custom-empty">{t('customEmpty')}</p>
          ) : (
            <ul className={css.customList} id="lazy-session-list-custom-list" aria-labelledby="lazy-session-list-custom-label">
              {customKeys.map((key) => (
                <li className={css.customItem} key={key} data-lazy-custom-key={key}>
                  <code className={css.customKey}>{key}</code>
                  <button
                    type="button"
                    className={css.ghostButton}
                    disabled={controlsDisabled}
                    aria-label={`${t('removeKey')} ${key}`}
                    onClick={() => { handleRemoveCustom(key) }}
                  >
                    {t('removeKey')}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {footerVisible && (
        <div className={css.footer} id="lazy-session-list-settings-footer">
          <span
            className={css.status}
            data-tone={footerError ? 'error' : notice?.tone === 'ok' ? 'ok' : undefined}
            role={footerError ? 'alert' : 'status'}
          >
            {footerText}
          </span>
          {dirty && (
            <>
              <button
                type="button"
                className={css.button}
                id="lazy-session-list-discard"
                disabled={controlsDisabled}
                onClick={() => {
                  setDraft(null)
                  setNotice(null)
                  setInputError(null)
                }}
              >
                {t('discard')}
              </button>
              <button
                type="button"
                className={css.primary}
                data-settings-save
                disabled={controlsDisabled}
                aria-busy={busy}
                onClick={() => { void save() }}
              >
                {busy && <span className={css.spinner} aria-hidden="true" />}
                {busy ? t('saving') : t('save')}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Row-config entry component: list summary plus the page body. */
export function SettingsEntry(props: any) {
  const t = props.t ?? fallbackT
  if (props.view === 'summary') return <span>{t('summary')}</span>
  return <SettingsPage form={props.form} t={t} />
}
