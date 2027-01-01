import {SchemaPanel} from './DiscoveryPanel'
import { useState, useEffect } from 'react'
import { ArchiveRestore, CodeXml, Download, HardDrive, Trash2, CalendarClock, FileCode2 } from 'lucide-react'
import { useUI, api, Text, Select, Check } from './widgets'
const date = (s: string) =>
  new Date(s).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
export function Backups() {
  const { ws, run, busy, go, refresh, notify } = useUI()
  const [list, L] = useState<any[]>([]),
    [err, E] = useState(false)
  const load = () =>
    api('backups')
      .then((v) => {
        L(v)
        E(false)
      })
      .catch(() => E(true))
  useEffect(() => {
    void load()
  }, [])
  const act = (op: string, id?: string) =>
    run(async () => {
      try {
        await api(op, { id })
        if (op === 'restore-backup') await refresh()
        notify(
          op === 'backup' ? 'Backup saved' : op === 'restore-backup' ? 'Restore complete' : 'Backup removed',
        )
      } finally {
        await load()
      }
    })
  return (
    <>
      <div className="titlebar">
        <div>
          <h1>System &amp; backups</h1>
          <p>Private copies stored in the Studio database · Bangladesh time</p>
        </div>
        <button onClick={() => go('Import & export')}>Import &amp; export</button>
        <button disabled={busy} className="primary" onClick={() => act('backup')}>
          <HardDrive /> Create backup
        </button>
      </div>
      <section className="pad">
        <div className="line">
          <b>{ws.engine}</b> · {ws.media.length} media files · {list.length} backups ·{' '}
          {list.length ? date(list[0].time) : 'No backup yet'}
        </div>
        <p>
          Includes CMS records, private inquiries, Sia conversations, revisions, redirects and current media up to 64 MB
          combined. Download a copy and store it securely off-site. Chat copies remain until you delete their backups. Keep Sia settings, the application code, accounts and
          server configuration backed up separately.
        </p>
        <p>
          Restore merges matching records and keeps newer additions. A safety copy is created first. Review
          and re-enable snippets after restoration.
        </p>
      </section>
      <section className="pad">
        <h2>Backup history</h2>
        {err ? (
          <button onClick={load}>Retry loading history</button>
        ) : (
          !list.length && <p>Create your first backup to see it here.</p>
        )}
        {list.map((b) => (
          <div className="entry snapshot" key={b.id}>
            <CalendarClock />
            <div className="maincell">
              <b>
                {date(b.time)} · {b.reason}
              </b>
              <small>
                {b.count} records · {b.assets} files · {(b.bytes / 1e6).toFixed(2)} MB
              </small>
              <details>
                <summary>File details</summary>siam-{b.id}.json.gz
                <br />
                SHA-256 · {b.sha256}
              </details>
            </div>
            <div className="line">
              <a className="btn" href={'/api/cms/download?id=' + b.id} download>
                <Download /> Download
              </a>
              <button
                disabled={busy}
                onClick={() =>
                  confirm(
                    'Restore ' +
                      date(b.time) +
                      '? This overwrites matching content and settings after making a safety copy.',
                  ) && act('restore-backup', b.id)
                }
              >
                <ArchiveRestore /> Restore
              </button>
              <button
                disabled={busy}
                title="Delete backup"
                onClick={() => confirm('Permanently remove this backup?') && act('remove-backup', b.id)}
              >
                <Trash2 />
              </button>
            </div>
          </div>
        ))}
      </section>
    </>
  )
}
const options = (a: string[]) => Object.fromEntries(a.map((s) => [s, s]))
export function Snippets() {
  const { ws, mutate, run, notify, setDirty, busy } = useUI()
  const r = ws.settings,
    items = r.data.snippets || []
  const [d, D] = useState<any>(null),
    [q, Q] = useState('')
  const edit = (v: any) => {
    D(v)
    setDirty(!!v)
  }
  const field = (k: string) => ({ v: d[k], set: (x: any) => edit({ ...d, [k]: x }) })
  const save = (next: any[]) =>
    run(async () => {
      await mutate([{ kind: r.kind, id: r.id, version: r.version, data: { ...r.data, snippets: next } }])
      edit(null)
    })
  function update(v: any) {
    if (
      !v.title.trim() ||
      !v.code.trim() ||
      !/^((\/)([a-z0-9-]+\/)*)?[a-z0-9-]*$/.test(v.path) ||
      (v.path && !v.path.startsWith('/'))
    )
      return notify('Enter a name, code and a valid page path or leave the path blank.')
    if (v.type === 'JSON-LD') {
      try {
        const j = JSON.parse(v.code)
        if (!j || typeof j !== 'object') throw Error()
      } catch {
        return notify('Enter a JSON object or array without script tags.')
      }
    }
    if (
      v.enabled &&
      !confirm('Activate this code on ' + (v.path || 'all public pages') + '? Only enable code you trust.')
    )
      return
    save(
      items.some((a: any) => a.id === v.id) ? items.map((a: any) => (a.id === v.id ? v : a)) : [...items, v],
    )
  }
  return (
    <>
      <div className="titlebar">
        <div>
          <h1>Code snippets</h1>
          <p>
            Administrator access · Public pages only. Scripts can read visitor data. Review code before
            enabling.
          </p>
        </div>
        {!d && (
          <button
            className="primary"
            onClick={() =>
              edit({
                id: crypto.randomUUID(),
                title: '',
                location: 'Head',
                type: 'JSON-LD',
                enabled: false,
                code: '',
                path: '',
              })
            }
          >
            <CodeXml /> Add snippet
          </button>
        )}
      </div>
      {!d && <SchemaPanel add={path=>edit({id:crypto.randomUUID(),title:"",location:"Head",type:"JSON-LD",enabled:false,code:"",path})}/>}
      {d ? (
        <section className="pad">
          <Text label="Snippet name" maxLength={300} {...field('title')} />
          <div className="line">
            <Select
              label="Type"
              options={options(['JSON-LD', 'HTML', 'CSS', 'JavaScript'])}
              {...field('type')}
            />
            <Select label="Placement" options={options(['Head', 'Body', 'Footer'])} {...field('location')} />
            <Text
              label="Page path"
              placeholder="All public pages"
              hint="Use / for home or /services for a single page."
              {...field('path')}
            />
          </div>
          <Text
            label={d.type === 'HTML' ? 'HTML with tags' : d.type + ' without wrapper tags'}
            multi={14}
            spellCheck={false}
            maxLength={30000}
            {...field('code')}
          />
          <Check label="Enabled" {...field('enabled')} />
          <div className="line">
            <button className="primary" disabled={busy} onClick={() => update(d)}>
              Save snippet
            </button>
            <button onClick={() => edit(null)}>Cancel</button>
          </div>
        </section>
      ) : (
        <section className="library">
          <div className="line sorting">
            <input
              type="search"
              aria-label="Find snippets"
              placeholder="Find snippets…"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
          </div>
          {!items.length && (
            <p className="pad">Add schema, tracking code or custom styles. New snippets start disabled.</p>
          )}
          {items
            .filter((x: any) => x.title.toLowerCase().includes(q.toLowerCase()))
            .map((x: any) => (
              <div className="entry snapshot" key={x.id}>
                <FileCode2 />
                <button className="maincell" onClick={() => edit(x)}>
                  <b>{x.title}</b>
                  <small>
                    {x.type} · {x.location} · {x.path || 'Site-wide'}
                  </small>
                </button>
                <button onClick={() => update({ ...x, enabled: !x.enabled })}>
                  {x.enabled ? 'Disable' : 'Enable'}
                </button>
                <button
                  title="Delete snippet"
                  onClick={() =>
                    confirm('Delete this snippet?') && save(items.filter((v: any) => v.id !== x.id))
                  }
                >
                  <Trash2 />
                </button>
              </div>
            ))}
        </section>
      )}
    </>
  )
}
