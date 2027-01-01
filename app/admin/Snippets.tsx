import { useState, useEffect } from 'react'
import { Braces, CodeXml, Copy, Trash2, Pencil, History, ExternalLink, UserRound, Plus } from 'lucide-react'
import { useUI, api, Text, Select, Check, status } from './widgets'
import { schemas } from '../../lib/model'
import { defaultIdentity, checkJSON, nodes, conflict } from '../../lib/structured'
import './snippets.css'

const options = (a: string[]) => Object.fromEntries(a.map((s) => [s, s]))
const pretty = (v: any) => JSON.stringify(v, null, 2)
const types = (v: any) => Array.from(new Set(nodes(v).flatMap((n) => n['@type'] || []))).join(' · ')
const fresh = (path = '') => ({
  id: crypto.randomUUID(),
  title: '',
  location: 'Head',
  type: 'JSON-LD',
  enabled: false,
  code: '',
  path,
})
export function Snippets() {
  const { ws, mutate, run, notify, setDirty, busy } = useUI()
  const r = ws.settings,
    settings = r.data,
    items: any[] = settings.snippets || [],
    base = new URL(settings.domain).origin
  const pages: any[] = [...ws.pages, ...ws.projects]
    .filter((p) => !p.data.trashed)
    .sort((a, b) => a.data.slug.localeCompare(b.data.slug))
  const [tab, T] = useState('Schema manager'),
    [filter, F] = useState('All types'),
    [query, Q] = useState(''),
    [id, I] = useState('')
  const [draft, D] = useState<any>(null),
    [person, P] = useState<any>(null),
    [preview, V] = useState<any>(null),
    [history, H] = useState<any[]>([])
  const page = pages.find((p) => p.id === id) || pages[0],
    path = page ? '/' + page.data.slug : '/',
    url = base + path
  const off: string[] = settings.discovery?.schemaOff || [],
    auto = page && !off.includes(page.id)
  const replacement = items.find((x) => x.enabled && x.replace && x.path === path)
  const identity = settings.identity || defaultIdentity(base)
  const schema = tab === 'Schema manager'
  useEffect(() => {
    let current = true
    V(null)
    if (schema && page)
      api('schema-output?id=' + page.id)
        .then((v) => {
          if (current) V(v)
        })
        .catch(() => {
          if (current) V({ unavailable: true })
        })
    return () => {
      current = false
    }
  }, [schema, page?.id, page?.version, r.version])
  const close = () => {
    D(null)
    P(null)
    setDirty(false)
  }
  function edit(x: any) {
    D(x)
    setDirty(true)
  }
  function save(data: any) {
    const checked = schemas.site_settings.safeParse(data)
    if (!checked.success)
      return notify(
        'Check your settings. ' +
          checked.error.issues[0].path.join(' · ') +
          ' — ' +
          checked.error.issues[0].message,
      )
    run(async () => {
      await mutate([{ kind: r.kind, id: r.id, version: r.version, data: checked.data }])
      close()
    })
  }
  function update(x: any) {
    x = { ...x, path: x.path.trim().replace(/(.+)\/$/, '$1'), replace: !!x.replace && x.type === 'JSON-LD' }
    if (!x.title.trim() || !x.code.trim() || (x.path && !/^\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*)?$/.test(x.path)))
      return notify('Enter a name, code and a valid page path such as /about.')
    if (x.replace && !x.path) return notify('Choose one page for replacement schema.')
    if (x.type === 'JSON-LD' && (x.enabled || draft)) {
      const problem = checkJSON(x.code)
      if (problem) return notify(problem)
      if (x.enabled) {
        const extra = nodes(JSON.parse(x.code))
        const duplicate = items.find(
          (s) =>
            s.id !== x.id &&
            s.type === 'JSON-LD' &&
            s.enabled &&
            (!x.path || !s.path || x.path === s.path) &&
            ((s.replace && x.replace) || conflict(extra, nodes(JSON.parse(s.code)))),
        )
        if (duplicate) return notify('Overlaps with “' + duplicate.title + '”. Edit or disable it first.')
        if (
          !x.replace &&
          auto &&
          preview?.automatic &&
          x.path === path &&
          conflict(extra, nodes(preview.automatic))
        )
          return notify(
            'This overlaps with automatic schema. Edit the existing data or replace this page’s schema.',
          )
      }
    }
    if (x.enabled && x.type === 'HTML' && /application\/ld\+json/i.test(x.code))
      return notify('Choose JSON-LD and paste only the JSON to enable duplicate checks.')
    if (
      x.enabled &&
      !confirm(
        (x.replace ? 'Replace all automatic schema' : 'Activate ' + x.type) +
          ' on ' +
          (x.path || 'all public pages') +
          '? Only activate trusted code.',
      )
    )
      return
    save({
      ...settings,
      snippets: items.some((s) => s.id === x.id) ? items.map((s) => (s.id === x.id ? x : s)) : [...items, x],
    })
  }
  const toggle = () => {
    if (
      !confirm(
        (auto ? 'Disable automatic schema for ' : 'Restore automatic schema for ') +
          path +
          '? Custom snippets remain separate.',
      )
    )
      return
    save({
      ...settings,
      discovery: {
        ...settings.discovery,
        schemaOff: auto ? [...off, page.id] : off.filter((x) => x !== page.id),
      },
    })
  }
  const field = (k: string) => ({ v: draft[k], set: (x: any) => edit({ ...draft, [k]: x }) })
  const error = draft?.type === 'JSON-LD' && draft.code.trim() ? checkJSON(draft.code) : ''
  const matching = items.filter(
    (x) =>
      (schema
        ? x.type === 'JSON-LD' && (!x.path || x.path === path)
        : tab === 'All snippets' || x.location === tab) &&
      (filter === 'All types' || filter === x.type) &&
      [x.title, x.type, x.path, x.location].join(' ').toLowerCase().includes(query.toLowerCase()),
  )
  const historyTab = tab === 'History'
  const switchTab = (t: string) => {
    T(t)
    Q('')
    F('All types')
    if (t === 'History') run(async () => H(await api('history?id=' + r.id)))
  }
  const dates = (v: string) =>
    new Date(v).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short' })
  const restore = (v: any) => {
    if (
      !confirm(
        'Restore this version of snippets, identity and automatic schema switches? All restored custom code will start disabled.',
      )
    )
      return
    save({
      ...settings,
      identity: v.data.identity,
      snippets: (v.data.snippets || []).map((x: any) => ({ ...x, enabled: false })),
      discovery: { ...settings.discovery, schemaOff: v.data.discovery?.schemaOff || [] },
    })
    switchTab('Schema manager')
  }
  return (
    <div className="snip">
      <div className="titlebar">
        <div>
          <h1>Code snippets</h1>
          <p>Manage structured data and custom code on public pages.</p>
        </div>
        {!draft && !person && (
          <button
            className="primary"
            onClick={() =>
              edit({ ...fresh(), location: ['Head', 'Body', 'Footer'].includes(tab) ? tab : 'Head' })
            }
          >
            <Plus />
            Add snippet
          </button>
        )}
      </div>
      {person ? (
        <section className="pad">
          <h2>Personal identity</h2>
          <p>Shared by your profile, services and articles. Use only public details.</p>
          <div className="sn-fields">
            {Object.entries({
              name: 'Full name',
              jobTitle: 'Professional title',
              image: 'Portrait URL',
              email: 'Public email',
              country: 'Country',
              company: 'Company you founded',
              companyUrl: 'Company URL',
              description: 'Short biography',
              sameAs: 'Profile URLs',
              knowsAbout: 'Expertise',
              knowsLanguage: 'Languages',
            }).map(([k, label]) => {
              const list = ['sameAs', 'knowsAbout', 'knowsLanguage'].includes(k)
              return (
                <Text
                  key={k}
                  label={label}
                  hint={list ? 'One per line' : undefined}
                  multi={list ? 5 : k === 'description' ? 3 : false}
                  v={person[k]}
                  set={(v: string) => P({ ...person, [k]: v })}
                />
              )
            })}
          </div>
          <div className="line">
            <button
              className="primary"
              disabled={busy}
              onClick={() => {
                const v = { ...person }
                for (const k of ['sameAs', 'knowsAbout', 'knowsLanguage'])
                  v[k] = [
                    ...new Set(
                      v[k]
                        .split('\n')
                        .map((a: string) => a.trim())
                        .filter(Boolean),
                    ),
                  ]
                if (confirm('Update your shared identity on public pages?'))
                  save({ ...settings, identity: v })
              }}
            >
              Save identity
            </button>
            <button onClick={close}>Cancel</button>
            <button
              onClick={() => {
                if (confirm('Reset shared identity to the original portfolio details?'))
                  save({ ...settings, identity: undefined })
              }}
            >
              Restore defaults
            </button>
          </div>
        </section>
      ) : draft ? (
        <section className="pad">
          <h2>{items.some((s) => s.id === draft.id) ? 'Edit snippet' : 'New snippet'}</h2>
          <Text label="Snippet name" maxLength={300} {...field('title')} />
          <div className="sn-fields">
            <Select
              label="Type"
              options={options(['JSON-LD', 'HTML', 'CSS', 'JavaScript'])}
              {...field('type')}
            />
            <Select label="Placement" options={options(['Head', 'Body', 'Footer'])} {...field('location')} />
            <div>
              <Text
                label="Page path"
                placeholder="All public pages"
                list="sn-path"
                hint="Blank applies everywhere. Use / for home."
                {...field('path')}
              />
              <datalist id="sn-path">
                {pages.map((p) => (
                  <option key={p.id} value={'/' + p.data.slug}>
                    {p.data.title}
                  </option>
                ))}
              </datalist>
            </div>
          </div>
          {draft.type === 'JSON-LD' && (
            <Check
              label="Replace this page’s automatic schema, including breadcrumbs"
              {...field('replace')}
            />
          )}
          <div className="sn-code">
            <Text
              label={draft.type === 'HTML' ? 'HTML with tags' : draft.type + ' without wrapper tags'}
              multi={15}
              spellCheck={false}
              maxLength={30000}
              {...field('code')}
            />
          </div>
          <div className="line">
            <small>{draft.code.length.toLocaleString()} / 30,000</small>
            {draft.type === 'JSON-LD' &&
              draft.code.trim() &&
              (error ? (
                <span role="alert">{error}</span>
              ) : (
                <>
                  <small>JSON parsed · {types(JSON.parse(draft.code))}</small>
                  <button onClick={() => edit({ ...draft, code: pretty(JSON.parse(draft.code)) })}>
                    Format JSON
                  </button>
                </>
              ))}
          </div>
          {draft.type !== 'JSON-LD' && <p>Scripts can access visitor data. Review code before enabling.</p>}
          <div className="line">
            <Check label="Enabled" {...field('enabled')} />
            <button disabled={busy || !!error} className="primary" onClick={() => update(draft)}>
              Save snippet
            </button>
            <button onClick={close}>Cancel</button>
          </div>
        </section>
      ) : (
        <section className="library">
          <div className="sn-tabs">
            {['Schema manager', 'All snippets', 'Head', 'Body', 'Footer', 'History'].map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => switchTab(t)}>
                {t === 'History' && <History />}
                {t}
                {!['Schema manager', 'History'].includes(t) && (
                  <small>{items.filter((x) => t === 'All snippets' || x.location === t).length}</small>
                )}
              </button>
            ))}
          </div>
          {historyTab ? (
            <div className="sn-body">
              <h2>Settings history</h2>
              <p>
                Dhaka time · Restore affects snippets and schema only. Review code before enabling it again.
              </p>
              {!history.length && <p>No previous versions found.</p>}
              {history.map((v) => (
                <details key={v.id}>
                  <summary>
                    {dates(v.created_at)} · Version {v.version} · {v.data.snippets?.length || 0} snippets
                  </summary>
                  <pre>
                    {pretty({
                      identity: v.data.identity,
                      snippets: v.data.snippets,
                      schemaOff: v.data.discovery?.schemaOff,
                    })}
                  </pre>
                  <button disabled={busy} onClick={() => restore(v)}>
                    Restore version
                  </button>
                </details>
              ))}
            </div>
          ) : (
            <>
              {schema && page && (
                <div className="sn-body">
                  <div className="sn-identity">
                    <UserRound />
                    <div>
                      <b>{identity.name}</b>
                      <small>{identity.jobTitle}</small>
                    </div>
                    <button
                      onClick={() => {
                        P(
                          Object.fromEntries(
                            Object.entries(identity).map(([k, v]) => [
                              k,
                              Array.isArray(v) ? v.join('\n') : v,
                            ]),
                          ),
                        )
                        setDirty(true)
                      }}
                    >
                      Edit identity
                    </button>
                  </div>
                  <div className="line">
                    <select aria-label="Schema page" value={page.id} onChange={(e) => I(e.target.value)}>
                      {pages.map((p) => (
                        <option key={p.id} value={p.id}>
                          /{p.data.slug} · {status(p.data)}
                        </option>
                      ))}
                    </select>
                    <button disabled={busy || !!replacement} onClick={toggle}>
                      {auto ? 'Disable automatic schema' : 'Restore automatic schema'}
                    </button>
                    <button onClick={() => edit(fresh(path))}>
                      <Plus />
                      Add JSON-LD
                    </button>
                  </div>
                  <div className="sn-report">
                    <div className="line">
                      <b>
                        {replacement
                          ? 'Custom replacement'
                          : auto
                            ? 'Automatic schema'
                            : 'Automatic schema off'}
                      </b>
                      <span>{path}</span>
                    </div>
                    {!preview ? (
                      'Loading…'
                    ) : preview.unavailable ? (
                      'Publish this page and turn off maintenance mode to inspect its output.'
                    ) : (
                      <>
                        <p>{types(preview.output) || 'No structured data detected'}</p>
                        {preview.skipped.length > 0 && (
                          <p role="alert">
                            Check duplicate or invalid snippets · {preview.skipped.join(', ')}
                          </p>
                        )}
                        <details>
                          <summary>View generated JSON-LD</summary>
                          <pre>
                            {pretty(preview.output.length === 1 ? preview.output[0] : preview.output)}
                          </pre>
                        </details>
                        <div className="line">
                          {!replacement && auto && (
                            <button
                              onClick={() =>
                                edit({
                                  ...fresh(path),
                                  replace: true,
                                  title: 'Schema · ' + path,
                                  code: pretty(preview.automatic[0]),
                                })
                              }
                            >
                              <Pencil />
                              Edit as replacement
                            </button>
                          )}
                          <a
                            href={
                              'https://search.google.com/test/rich-results?url=' + encodeURIComponent(url)
                            }
                            target="_blank"
                            rel="noopener"
                          >
                            Google Rich Results <ExternalLink />
                          </a>
                          <a
                            href={'https://validator.schema.org/#url=' + encodeURIComponent(url)}
                            target="_blank"
                            rel="noopener"
                          >
                            Schema.org <ExternalLink />
                          </a>
                        </div>
                      </>
                    )}
                  </div>
                  <h2>Custom schema for this page</h2>
                </div>
              )}
              {!schema && (
                <div className="line sorting">
                  <input
                    type="search"
                    placeholder="Search snippets…"
                    value={query}
                    onChange={(e) => Q(e.target.value)}
                  />
                  <select aria-label="Filter by type" value={filter} onChange={(e) => F(e.target.value)}>
                    {['All types', 'JSON-LD', 'HTML', 'CSS', 'JavaScript'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
              )}
              {!matching.length && (
                <p className="sn-empty">
                  {schema ? 'No custom JSON-LD for this page.' : 'No matching snippets.'}
                </p>
              )}
              {matching.map((x) => (
                <div key={x.id} className="sn-row">
                  <div className="sn-symbol">{x.type === 'JSON-LD' ? <Braces /> : <CodeXml />}</div>
                  <div>
                    <b>{x.title}</b>
                    <small>
                      {x.type}
                      {x.replace ? ' · Replacement' : ''} · {x.location} · {x.path || 'Site-wide'}
                    </small>
                  </div>
                  <span className={x.enabled ? 'sn-on' : ''}>{x.enabled ? 'Enabled' : 'Disabled'}</span>
                  <div className="line">
                    <button onClick={() => edit(x)}>
                      <Pencil />
                      Edit
                    </button>
                    <button disabled={busy} onClick={() => update({ ...x, enabled: !x.enabled })}>
                      {x.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      title="Duplicate as disabled"
                      onClick={() =>
                        edit({
                          ...x,
                          id: crypto.randomUUID(),
                          title: (x.title + ' copy').slice(0, 300),
                          enabled: false,
                        })
                      }
                    >
                      <Copy />
                    </button>
                    <button
                      title="Delete snippet"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            'Delete “' +
                              x.title +
                              '”?' +
                              (x.replace && x.enabled ? ' Automatic settings will apply again.' : ''),
                          )
                        )
                          save({ ...settings, snippets: items.filter((s) => s.id !== x.id) })
                      }}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      )}
    </div>
  )
}
