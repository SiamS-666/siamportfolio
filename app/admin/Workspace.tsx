import { useState, useEffect } from 'react'
import {
  CalendarClock,
  Globe,
  Trash2,
  Mail,
  ArchiveRestore,
  ArrowLeft,
  FileText,
  ArrowUp,
  ArrowDown,
  Video,
  Download,
} from 'lucide-react'
import {
  Modal,
  useUI,
  api,
  download,
  Text,
  Select,
  Check,
  ImageField,
  nice,
  format,
  imagePath,
} from './widgets'
export const regular = (r: any) => !['post', 'case'].includes(format(r.data))
export const category = (d: any) =>
  d.topic ||
  (/local-seo|dental-clinic/.test(d.slug)
    ? 'Local SEO'
    : /meta-ads/.test(d.slug)
      ? 'Meta Ads'
      : format(d) === 'case'
        ? 'SEO'
        : 'Uncategorized')
export const authorName = (d: any, ws: any) =>
  ws.authors.find((a: any) => a.id === d.authorId)?.name || d.author || 'Siam Samin'
export const fileType = (d: any) =>
  d.mime === 'video/mp4' ? 'Videos' : d.mime === 'application/pdf' ? 'Documents' : 'Images'
export function Asset({ r }: any) {
  const url = '/media/' + r.id
  if (r.data.mime === 'video/mp4') return <video preload="metadata" controls playsInline src={url} />
  if (r.data.mime === 'application/pdf')
    return (
      <a className="pdfAsset" href={url} download>
        <FileText /> Download PDF
      </a>
    )
  return <img loading="lazy" alt={r.data.alt} src={url} />
}
const stages = ['New', 'Contacted', 'Qualified', 'Won', 'Closed']
const date = (v: any) =>
  new Date(v).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
function web(v: string) {
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v)
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !u.username && !u.password
      ? u.href
      : ''
  } catch {
    return ''
  }
}
export function Inbox({ initialId = '' }: any) {
  const [deleting, ask] = useState(false)
  const { ws, run, mutate, busy, setDirty } = useUI()
  const [q, Q] = useState(''),
    [filter, F] = useState('All'),
    [sort, T] = useState('Newest'),
    [id, I] = useState(initialId),
    [draft, D] = useState<any>(null)
  const row = ws.leads.find((r: any) => r.id === id),
    d = draft || row?.data
  const website = d?.details.website || d?.details.site || d?.details.url || ''
  const source = d?.details.sourcePage || ''
  function mark(r: any, read: boolean) {
    run(
      async () =>
        await mutate(
          [
            {
              id: r.id,
              kind: 'inquiries',
              version: r.version,
              data: { ...r.data, receivedAt: r.data.receivedAt || new Date(r.updated).toISOString(), read },
            },
          ],
          true,
        ),
    )
  }
  useEffect(() => {
    if (initialId && row && !row.data.read) mark(row, true)
  }, [])
  const match = (r: any, f: string) =>
    f === 'Archived'
      ? r.data.archived
      : !r.data.archived &&
        (f === 'All' ||
          (f === 'Unread' && !r.data.read) ||
          (f === 'Follow-up' && r.data.followUp) ||
          (r.data.stage || 'New') === f)
  const rows = ws.leads.filter(
    (r: any) =>
      match(r, filter) &&
      [r.data.title, r.data.message, r.data.email, r.data.notes, ...Object.values(r.data.details)]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  const time = (r: any) => Date.parse(r.data.receivedAt || r.updated)
  rows.sort((a: any, b: any) =>
    sort === 'Sender'
      ? a.data.title.localeCompare(b.data.title)
      : sort === 'Follow-up'
        ? (a.data.followUp || '9999').localeCompare(b.data.followUp || '9999')
        : (time(b) - time(a)) * (sort === 'Newest' ? 1 : -1),
  )
  const change = (key: string) => (v: any) => {
    D({ ...d, [key]: v })
    setDirty(true)
  }
  const reset = () => {
    D(null)
    setDirty(false)
  }
  const save = (archive = false) =>
    run(async () => {
      await mutate([
        {
          kind: 'inquiries',
          id,
          version: row.version,
          data: {
            ...d,
            receivedAt: d.receivedAt || new Date(row.updated).toISOString(),
            archived: archive ? !d.archived : d.archived,
          },
        },
      ])
      reset()
      if (archive) I('')
    })
  return (
    <>
      <div className="titlebar">
        <div>
          <h1>Inquiries</h1>
          <p>Latest 500 messages · Bangladesh time</p>
        </div>
        <button
          onClick={() =>
            run(async () =>
              download(
                (await api('export')).records.filter((r: any) => r.kind === 'inquiries' && !r.data.details?.conversation),
                'siam-inquiries',
              ),
            )
          }
        >
          <Download />
          Export inquiries
        </button>
      </div>
      <section className="library">
        <div className="line sorting">
          <input
            type="search"
            placeholder="Sender, website or message"
            aria-label="Search inquiries"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          <select aria-label="Filter inquiries" value={filter} onChange={(e) => F(e.target.value)}>
            {['All', 'Unread', ...stages, 'Follow-up', 'Archived'].map((f) => (
              <option key={f} value={f}>
                {f} ({ws.leads.filter((r: any) => match(r, f)).length})
              </option>
            ))}
          </select>
          <select aria-label="Sort inquiries" value={sort} onChange={(e) => T(e.target.value)}>
            {['Newest', 'Oldest', 'Sender', 'Follow-up'].map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </div>
        <div className={'mailGrid ' + (row ? 'reading' : '')}>
          <div className="mailList">
            {!rows.length && <p className="pad">No matching inquiries.</p>}
            {rows.map((r: any) => (
              <button
                key={r.id}
                disabled={!!draft || busy}
                aria-pressed={id === r.id}
                onClick={() => {
                  I(r.id)
                  if (!r.data.read) mark(r, true)
                }}
              >
                <span>
                  <b>
                    {!r.data.read ? '● ' : ''}
                    {r.data.title}
                  </b>
                  <small>
                    <CalendarClock size={13} /> {date(r.data.receivedAt || r.updated)}
                  </small>
                </span>
                <small>
                  {r.data.email || r.data.details.whatsapp} · {r.data.details.sourcePage || 'Source not recorded'}
                </small>
                <span>{r.data.message}</span>
                <small>
                  {r.data.stage || 'New'} {r.data.followUp && ' · Follow-up ' + r.data.followUp}
                </small>
              </button>
            ))}
          </div>
          <div className="mailDetail pad">
            {!row ? (
              <div className="empty">
                <Mail />
                <p>Select an inquiry to see the message and update its stage.</p>
              </div>
            ) : (
              <>
                <div className="line">
                  <button disabled={!!draft} onClick={() => I('')}>
                    <ArrowLeft /> Inbox
                  </button>
                  <small>
                    <CalendarClock size={14} />
                    {date(d.receivedAt || row.updated)} · #{id.slice(0, 8)}
                  </small>
                </div>
                <div className="sender">
                  <h2>{d.title}</h2>
                  {website &&
                    (web(website) ? (
                      <a target="_blank" rel="noopener noreferrer" href={web(website)}>
                        <Globe /> {website} ↗
                      </a>
                    ) : (
                      <span>{website}</span>
                    ))}
                  {d.email ? <a href={'mailto:' + d.email}>
                    <Mail /> {d.email}
                  </a> : <span>{d.details.whatsapp}</span>}
                  <small>
                    Submitted from{' '}
                    {/^\/[a-z0-9/-]*$/i.test(source) && !source.startsWith('//') ? (
                      <a href={source} target="_blank" rel="noopener">
                        {source === '/' ? 'Homepage /' : source}
                      </a>
                    ) : (
                      '· Not recorded'
                    )}
                  </small>
                </div>
                <p className="letter">{d.message}</p>
                <div className="line">
                  {d.email ? <><a className="btn" href={'mailto:' + d.email}>
                    <Mail /> Reply by email
                  </a>
                  <a
                    className="btn"
                    href={'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(d.email)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Gmail ↗
                  </a></> : <a className="btn" target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+d.details.whatsapp.slice(1)}>Reply on WhatsApp ↗</a>}
                  <button disabled={busy || !!draft} onClick={() => mark(row, !d.read)}>
                    Mark as {d.read ? 'unread' : 'read'}
                  </button>
                  <button disabled={busy} onClick={() => save(true)}>
                    <ArchiveRestore />
                    {d.archived ? 'Restore' : 'Archive'}
                  </button>
                </div>
                <button className="danger" disabled={busy} onClick={() => ask(true)}>
                  <Trash2 /> Delete message
                </button>
                {deleting && (
                  <Modal title="Delete message?" close={() => ask(false)}>
                    <p>Remove the inquiry from {d.title} and its private notes from the inbox?</p>
                    <div className="line">
                      <button onClick={() => ask(false)}>No, keep it</button>
                      <button
                        disabled={busy}
                        className="danger"
                        onClick={() =>
                          run(async () => {
                            await mutate([{ id, kind: 'inquiries', version: row.version, remove: true }])
                            ask(false)
                            reset()
                            I('')
                          })
                        }
                      >
                        Yes, delete message
                      </button>
                    </div>
                  </Modal>
                )}
                <dl>
                  {Object.entries(d.details)
                    .filter(
                      ([k, v]) =>
                        v &&
                        ![
                          'trap',
                          'name',
                          'email',
                          'message',
                          'website',
                          'site',
                          'url',
                          'sourcePage',
                        ].includes(k),
                    )
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt>{nice(k)}</dt>
                        <dd>{String(v)}</dd>
                      </div>
                    ))}
                </dl>

                <div className="mailFields">
                  <Select
                    label="Stage"
                    options={Object.fromEntries(stages.map((s) => [s, s]))}
                    v={d.stage || 'New'}
                    set={change('stage')}
                  />
                  <Text type="date" label="Follow-up date" v={d.followUp} set={change('followUp')} />
                </div>
                <Text label="Private notes" multi={4} v={d.notes} set={change('notes')} />
                <div className="line">
                  <button className="primary" disabled={!draft || busy} onClick={() => save()}>
                    Save changes
                  </button>
                  {draft && <button onClick={reset}>Discard edits</button>}
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
export function Directory({ videos = false }: any) {
  const { ws, mutate, run, busy, setDirty, notify } = useUI(),
    r = ws.settings,
    key = videos ? 'videos' : 'authors',
    items = r.data[key] || []
  const [d, D] = useState<any>(null),
    [q, Q] = useState('')
  const edit = (v: any) => {
    D(v)
    setDirty(!!v)
  }
  const persist = (next: any[]) =>
    run(async () => {
      await mutate([{ id: r.id, version: r.version, kind: r.kind, data: { ...r.data, [key]: next } }])
      edit(null)
    })
  function save() {
    let item = { ...d }
    if (videos) {
      try {
        const u = new URL(d.video)
        if (
          !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(u.hostname) ||
          u.protocol !== 'https:'
        )
          throw Error()
        const code =
          u.hostname === 'youtu.be'
            ? u.pathname.slice(1)
            : u.pathname === '/watch'
              ? u.searchParams.get('v')
              : u.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1]
        if (!code || !/^[-\w]{11}$/.test(code) || !d.title.trim()) throw Error()
        item.video = code
      } catch {
        return notify('Enter a title and a valid YouTube link.')
      }
    } else if (
      !d.name.trim() ||
      items.some((a: any) => a.id !== d.id && a.name.toLowerCase() === d.name.trim().toLowerCase())
    )
      return notify('Enter a unique author name.')
    persist(
      [...items.filter((a: any) => a.id !== item.id), item].sort(
        (a, b) => items.findIndex((x: any) => x.id === a.id) - items.findIndex((x: any) => x.id === b.id),
      ),
    )
  }
  const field = (k: string) => ({ v: d[k], set: (v: any) => edit({ ...d, [k]: v }) })
  return (
    <section className="library directory">
      <div className="line sorting">
        <h2>{videos ? 'YouTube library' : 'Author profiles'}</h2>
        <input
          type="search"
          placeholder="Search by name or title"
          value={q}
          onChange={(e) => Q(e.target.value)}
        />
        <button
          disabled={!!d}
          onClick={() =>
            edit({
              id: crypto.randomUUID(),
              ...(videos
                ? { video: '', title: '', label: '', hidden: false }
                : { name: '', bio: '', role: '', url: '', photo: '' }),
            })
          }
        >
          + Add {videos ? 'YouTube video' : 'author'}
        </button>
      </div>
      {d && (
        <div className="pad">
          {videos ? (
            <>
              <Text label="YouTube URL" {...field('video')} />
              <Text label="Title" {...field('title')} />
              <Text label="Label" {...field('label')} />
              <Check label="Hide in library" {...field('hidden')} />
            </>
          ) : (
            <>
              <Text label="Display name" {...field('name')} />
              <Text label="Role" {...field('role')} />
              <Text label="Biography" multi {...field('bio')} />
              <Text label="Profile URL" {...field('url')} />
              <ImageField label="Portrait" {...field('photo')} />
            </>
          )}
          <div className="line">
            <button className="primary" disabled={busy} onClick={save}>
              Save {videos ? 'video' : 'author'}
            </button>
            <button onClick={() => edit(null)}>Cancel</button>
          </div>
        </div>
      )}
      {!items.length && !d && (
        <p className="pad">
          {videos
            ? 'Save YouTube links here for reuse. Upload MP4 files below.'
            : 'Siam Samin is the default byline. Add profiles here to select them in Blog posts. Authors do not receive admin access.'}
        </p>
      )}
      {items.map((a: any, i: number) => {
        if (![a.name, a.title, a.label].join(' ').toLowerCase().includes(q.toLowerCase())) return null
        const url = 'https://youtu.be/' + a.video
        const move = (step: number) => {
          const next = [...items]
          next.splice(i, 1)
          next.splice(i + step, 0, a)
          persist(next)
        }
        return (
          <div className="entry" key={a.id}>
            {(videos || a.photo) && (
              <img
                className="miniPic"
                alt=""
                loading="lazy"
                src={videos ? 'https://i.ytimg.com/vi/' + a.video + '/mqdefault.jpg' : imagePath(a.photo)}
              />
            )}
            <div className="maincell">
              <b>{a.name || a.title}</b>
              <small>
                {a.role || a.label} {a.hidden ? ' · Hidden' : ''}
              </small>
            </div>
            {videos && (
              <div className="line">
                <a href={url} target="_blank" rel="noopener">
                  Watch
                </a>
                <button
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(url)
                      notify('Link copied')
                    })
                  }
                >
                  Copy link
                </button>
                <button title="Move up" disabled={!!d || !i} onClick={() => move(-1)}>
                  <ArrowUp />
                </button>
                <button title="Move down" disabled={!!d || i === items.length - 1} onClick={() => move(1)}>
                  <ArrowDown />
                </button>
                <button
                  disabled={!!d}
                  onClick={() => persist(items.map((x: any) => (x === a ? { ...x, hidden: !x.hidden } : x)))}
                >
                  {a.hidden ? 'Show' : 'Hide'}
                </button>
                <button
                  disabled={!!d}
                  onClick={() => {
                    if (confirm('Remove this link from the library?'))
                      persist(items.filter((x: any) => x !== a))
                  }}
                >
                  Remove
                </button>
              </div>
            )}
            <button disabled={!!d} onClick={() => edit(videos ? { ...a, video: url } : a)}>
              Edit
            </button>
          </div>
        )
      })}
    </section>
  )
}
