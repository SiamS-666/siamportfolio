'use client'
import Security from './Security'
import { useState, useEffect, useRef } from 'react'
import {
  LayoutDashboard,
  Files,
  Newspaper,
  BriefcaseBusiness,
  Images,
  Palette,
  PanelsTopLeft,
  Search,
  Inbox,
  Users,
  Settings2,
  ArchiveRestore,
  History,
  LogOut,
  Plus,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  FileText,
  FilePenLine,
  Pencil,
  Eye,
  Copy,
  Trash2,
  Globe,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  PanelLeft,
  FolderOpen,
  ChartNoAxesCombined,
  Layers,
  Upload,
  Download,
  Link2,
  Clock3,
  Mail,
  Check,
  Moon,
  Sun,
  ShieldCheck,
  ExternalLink,
  Wrench,
} from 'lucide-react'
import Access from './Access'
import { maintenanceMarkup } from '../../lib/maintenance-page'
import { blank, portrait } from '../../lib/model'
import Builder, { makeDoc } from './Builder'
import {
  UI,
  useUI,
  api,
  Modal,
  Text,
  Select,
  Check as Toggle,
  Fields,
  Seo,
  download,
  fmt,
  nice,
  status,
  format,
} from './widgets'
import './studio.css'
import { Video, ContactRound } from 'lucide-react'
import { Inbox as Mailbox, Directory, Asset, regular, category, authorName, fileType } from './Workspace'
import { imagePath } from './widgets'
import './workspace.css'
import dynamic from 'next/dynamic'
import {MessagesSquare,BookOpenText,Bot} from 'lucide-react'
const Sia=dynamic(()=>import('./Sia'))
import { Backups, Snippets } from './Controls'
import { Ellipsis, CodeXml, HardDrive } from 'lucide-react'
const nav: any[] = [
  ['Workspace', 'Dashboard', LayoutDashboard],
  ['', 'Pages', Files],
  ['', 'Blog posts', Newspaper],
  ['', 'Write post', FilePenLine],
  ['', 'Authors', ContactRound, true],
  ['', 'Case studies', BriefcaseBusiness],
  ['', 'Projects', Layers],
  ['', 'Categories', FolderOpen],
  ['', 'Media library', Images],
  ['', 'Videos', Video],
  ['Appearance', 'Menus & footer', PanelsTopLeft, true],
  ['', 'Global styles', Palette, true],
  ['Growth', 'Search & SEO', ChartNoAxesCombined, true],
  ['', 'Inquiries', Inbox, true],
  ['AI assistant','Conversations',MessagesSquare,true],
  ['','Knowledge & training',BookOpenText,true],
  ['','AI settings',Bot,true],
  ['Administration', 'Security', ShieldCheck, false],
  ['', 'Users', Users, true],
  ['', 'Activity & revisions', History, true],
  ['', 'Maintenance mode', Wrench, true],
  ['', 'Site settings', Settings2, true],
  ['', 'Code snippets', CodeXml, true],
  ['', 'System & backups', HardDrive, true],
  ['', 'Import & export', ArchiveRestore, true],
]
const model: any = {
  Videos: 'media',
  'Media library': 'media',
  Projects: 'projects',
  Categories: 'categories',
  Inquiries: 'inquiries',
}
const actions: any = { Pages: 'page', 'Blog posts': 'post', 'Case studies': 'case' }
const labels: any = {
  page: 'Page',
  post: 'Blog post',
  service: 'Service',
  case: 'Case study',
  blog: 'Blog index',
}
const badge = (r: any) => (
  <span className={'badge ' + status(r.data)}>
    {r.data.trashed ? 'Trash' : r.hasDraft && !r.data.archived ? 'Live + draft' : status(r.data)}
  </span>
)
function Title({ title, desc, children }: any) {
  return (
    <div className="titlebar">
      <div>
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      <div className="line">{children}</div>
    </div>
  )
}
function Empty({ text }: any) {
  return (
    <div className="empty">
      <FolderOpen />
      <p>{text}</p>
    </div>
  )
}
function UploadButton({ id, accept }: any) {
  const { run, upload, notify } = useUI()
  return (
    <label className="file">
      <Upload />
      {id ? 'Replace' : accept === 'video/mp4' ? 'Upload MP4' : 'Upload files'}
      <input
        type="file"
        multiple={!id}
        accept={accept || 'image/png,image/webp,image/avif,image/jpeg,application/pdf,video/mp4'}
        onChange={(e) => {
          const files = Array.from(e.target.files || [])
          e.target.value = ''
          if (!files.length || (id && !confirm('Replace this file everywhere it is used?'))) return
          run(async () => {
            for (const f of files) await upload(f, id)
            notify('Upload complete')
          })
        }}
      />
    </label>
  )
}
function Dashboard() {
  const { ws, go, open, create, admin } = useUI()
  const pages = ws.pages.filter((r: any) => !r.data.archived),
    home = pages.find((r: any) => !r.data.slug)
  const recent = pages.slice(0, 6),
    live = pages.filter((p: any) => status(p.data) === 'Published').length
  const count = pages.filter((p: any) => p.hasDraft || status(p.data) === 'Draft').length
  const stats: any[] = [
    [
      'Pages',
      pages.filter(regular).length,
      pages.filter(regular).filter((p: any) => status(p.data) === 'Published').length + ' published',
      Files,
    ],
    ['Blog posts', pages.filter((p: any) => format(p.data) === 'post').length, 'Articles', Newspaper],
    ['Media library', ws.media.length, 'Files', Images],
    admin
      ? ['Inquiries', ws.leads.length, ws.leads.filter((r: any) => !r.data.read).length + ' unread', Inbox]
      : ['Projects', ws.projects.length, 'Portfolio', Layers],
  ]
  return (
    <>
      <Title title="Dashboard" desc="Your content, publishing and site activity.">
        <a className="btn" href="/" target="_blank" rel="noopener">
          View website <ArrowUpRight />
        </a>
        <button className="primary" onClick={() => create('page')}>
          <Plus />
          Add page
        </button>
      </Title>
      {admin && <MaintenanceStatus />}
      <div className="stats">
        {stats.map(([name, n, detail, Icon], i) => (
          <button key={name} onClick={() => go(name)}>
            <span className={'tile t' + i}>
              <Icon />
            </span>
            <span>
              {name}
              <b>{n}</b>
              <small>{detail}</small>
            </span>
            <ChevronRight />
          </button>
        ))}
      </div>
      <section className="line pad pulseRow">
        {admin&&<button onClick={()=>go('Conversations')}><MessagesSquare/> Sia chats · {ws.siaCount||0} unread</button>}
        <button className="primary" onClick={() => create('post')}>
          <FilePenLine /> Write post
        </button>
        <button onClick={() => go('Blog posts')}>
          {pages.filter((x: any) => format(x.data) === 'post' && status(x.data) === 'Scheduled').length}{' '}
          scheduled posts
        </button>
        <button onClick={() => go('Case studies')}>
          {pages.filter((x: any) => format(x.data) === 'case' && status(x.data) === 'Published').length}{' '}
          published case studies
        </button>
        {admin && (
          <>
            <button onClick={() => go('Inquiries')}>
              {
                ws.leads.filter(
                  (x: any) =>
                    !x.data.archived &&
                    x.data.followUp &&
                    x.data.followUp <= new Date(Date.now() + 21600000).toISOString().slice(0, 10) &&
                    !['Won', 'Closed'].includes(x.data.stage),
                ).length
              }{' '}
              follow-ups due
            </button>
            <button onClick={() => go('Search & SEO')}>
              {
                pages.filter((x: any) => status(x.data) === 'Published' && /noindex/i.test(x.data.seo.robots))
                  .length
              }{' '}
              published with noindex
            </button>
          </>
        )}
      </section>
      <div className="dash-grid">
        <div>
          <section>
            <div className="cardhead">
              <h2>Recent content</h2>
              <button className="text" onClick={() => go('Pages')}>
                All pages <ArrowRight />
              </button>
            </div>
            <div className="list">
              {recent.map((r: any) => (
                <button className="recent" key={r.id} onClick={() => open(r)}>
                  <span className="tile">
                    <FileText />
                  </span>
                  <span className="maincell">
                    <b>{r.data.title}</b>
                    <small>/{r.data.slug}</small>
                  </span>
                  {badge(r)}
                  <small className="date">{fmt(r.updated)}</small>
                  <Pencil />
                </button>
              ))}
            </div>
          </section>
          {admin && (
            <section>
              <div className="cardhead">
                <h2>Latest inquiries</h2>
                <button className="text" onClick={() => go('Inquiries')}>
                  Open inbox <ArrowRight />
                </button>
              </div>
              {ws.leads.length ? (
                ws.leads
                  .filter((x: any) => !x.data.archived)
                  .sort(
                    (a: any, b: any) =>
                      Date.parse(b.data.receivedAt || b.updated) - Date.parse(a.data.receivedAt || a.updated),
                  )
                  .slice(0, 3)
                  .map((r: any) => (
                    <button key={r.id} className="recent" onClick={() => go('Inquiries', r.id)}>
                      <Mail />
                      <span className="maincell">
                        <b>{r.data.title}</b>
                        <small>{r.data.message}</small>
                      </span>
                      {r.data.stage || 'New'}
                    </button>
                  ))
              ) : (
                <Empty text="New form submissions will appear here." />
              )}
            </section>
          )}
        </div>
        <div>
          <section>
            <div className="cardhead">
              <h2>Quick actions</h2>
            </div>
            {[
              [FilePenLine, 'Edit homepage', () => home && open(home)],
              [Newspaper, 'Write a post', () => create('post')],
              [Images, 'Manage media', () => go('Media library')],
              ...(admin ? [[PanelsTopLeft, 'Edit navigation', () => go('Menus & footer')]] : []),
            ].map(([Icon, t, fn]: any) => (
              <button key={t} className="quick" onClick={fn}>
                <Icon />
                {t}
                <ChevronRight />
              </button>
            ))}
          </section>
          <section className="health">
            <div className="cardhead">
              <h2>Site status</h2>
              <span className="pulse" />
            </div>
            <div className="pair">
              <span>Database</span>
              <b>
                <CheckCircle2 />
                {ws.engine}
              </b>
            </div>
            <div className="pair">
              <span>Drafts & edits</span>
              <b>{count}</b>
            </div>
            <div className="pair">
              <span>Search indexing</span>
              <b>{ws.indexable ? 'Enabled' : 'Off'}</b>
            </div>
            {!ws.indexable && (
              <p className="notice">Public search indexing is off in Hostinger. Review SEO before launch.</p>
            )}
            {admin && (
              <button className="text" onClick={() => go('Search & SEO')}>
                Review SEO <ArrowRight />
              </button>
            )}
          </section>
          <section className="pad">
            <h2>Getting started</h2>
            <details>
              <summary>Change an existing page</summary>
              <p>
                Open Pages, choose a page and click a section in the preview. On a phone, select it under
                Structure. Save a draft to review it privately.
              </p>
            </details>
            <details>
              <summary>Build a new page</summary>
              <p>
                Choose Add page or duplicate an existing page. Give it a unique URL, edit the sections and
                check the SEO tab. Use Preview to check the layout.
              </p>
            </details>
            {admin && (
              <>
                <details>
                  <summary>Publish and update the menu</summary>
                  <p>
                    Publish the page, then open Menus &amp; footer. Add a menu item, expand it and choose the
                    page under Link to. Save settings to update the public menu.
                  </p>
                </details>
                <details>
                  <summary>Recover an earlier version</summary>
                  <p>
                    Open a page and select Page revisions beside Redo. Choose a full page version, review the
                    preview, then publish. For older versions marked Page details, the current sections stay
                    in place.
                  </p>
                </details>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  )
}
function Library({ view }: any) {
  const { ws, open, admin, run, create, mutate, edit, duplicate, go, notify, refresh } = useUI()
  const [sort, Sort] = useState('Recently updated'),
    [cat, Cat] = useState(''),
    [writer, Writer] = useState(''),
    [type, Type] = useState(view === 'Videos' ? 'Videos' : 'All files')
  const [active, choose] = useState<any>(null)
  const posts = view === 'Blog posts',
    cases = view === 'Case studies'
  const [q, Q] = useState(''),
    [filter, F] = useState('All'),
    [selected, S] = useState<string[]>([]),
    [limit, L] = useState(25)
  const pages = !!actions[view],
    media = view === 'Media library' || view === 'Videos',
    leads = view === 'Inquiries',
    kind = model[view] || 'pages'
  const rows = pages
    ? ws.pages.filter((r: any) => (view === 'Pages' ? regular(r) : format(r.data) === actions[view]))
    : leads
      ? ws.leads
      : ws[kind].filter((r: any) => !media || type === 'All files' || fileType(r.data) === type)
  const options = pages
    ? ['All', 'Published', 'Draft', 'Scheduled', 'Archived', 'Trash']
    : leads
      ? ['All', 'Unread', 'New', 'Contacted', 'Qualified', 'Won', 'Closed', 'Archived']
      : ['All', 'Archived']
  const match = (r: any, f: string) =>
    f === 'Trash'
      ? !!r.data.trashed
      : r.data.trashed
        ? false
        : f === 'Archived'
          ? r.data.archived || r.data.status === 'ARCHIVED'
          : !r.data.archived &&
            (f === 'All' ||
              (pages
                ? status(r.data) === f || (f === 'Draft' && r.hasDraft)
                : leads
                  ? f === 'Unread'
                    ? !r.data.read
                    : (r.data.stage || 'New') === f
                  : false))
  const showing = rows.filter(
    (r: any) =>
      match(r, filter) &&
      (!cat || category(r.data) === cat) &&
      (!writer || authorName(r.data, ws) === writer) &&
      [r.data.title, r.data.slug, r.data.email, r.data.message]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  const links =
    view === 'Media library' && filter === 'All' && ['Videos', 'All files'].includes(type)
      ? (ws.settings?.data.videos || []).filter(
          (v: any) => !v.hidden && [v.title, v.label].join(' ').toLowerCase().includes(q.toLowerCase()),
        )
      : []
  const stamp = (r: any) => Date.parse(r.data.publishAt || r.data.createdAt || r.updated) || 0
  showing.sort((a: any, b: any) =>
    sort === 'Title A–Z'
      ? a.data.title.localeCompare(b.data.title)
      : sort === 'Title Z–A'
        ? b.data.title.localeCompare(a.data.title)
        : sort === 'Newest'
          ? stamp(b) - stamp(a)
          : sort === 'Oldest'
            ? stamp(a) - stamp(b)
            : Date.parse(b.updated) - Date.parse(a.updated),
  )
  const choices = (get: (r: any) => string) =>
    Array.from(new Set<string>(rows.map(get)))
      .sort()
      .map((x) => <option key={x}>{x}</option>)
  const trash = (rs: any[], flag: boolean) => {
    if (
      confirm(flag ? 'Move selected items to Trash?' : 'Restore items to their previous publication status?')
    )
      run(async () => {
        await mutate(rs.map((r) => ({ kind: 'pages', id: r.id, version: r.version, trash: flag })))
        S([])
      })
  }
  const chosen = showing.filter((r: any) => selected.includes(r.id))
  const protect = (r: any) =>
    (kind === 'pages' && !r.data.slug) ||
    (kind === 'media' && (r.id === portrait || ws.usage.some((x: any) => x.asset_id === r.id)))
  const archive = (rs: any[], flag: boolean) => {
    if (rs.some(protect)) return notify('The homepage and referenced images are protected.')
    if (!confirm((flag ? 'Archive ' : 'Restore ') + rs.length + ' item(s)?')) return
    run(async () => {
      await mutate(rs.map((r) => ({ id: r.id, version: r.version, kind, archive: flag })))
      S([])
    })
  }
  function remove(r: any) {
    if (protect(r)) return
    if (confirm('Delete ' + r.data.title + ' permanently? Linked content may prevent deletion.'))
      run(() => mutate([{ id: r.id, version: r.version, kind, remove: true }]))
  }
  const add = () => (pages ? create(actions[view]) : edit({ kind, data: blank(kind) }))
  return (
    <>
      <Title
        title={view}
        desc={
          media
            ? 'Public files · JPG, PNG, WebP, AVIF, PDF and MP4 · Up to 8 MB each.'
            : leads
              ? 'The 500 most recent submissions. Export the full inbox at any time.'
              : pages
                ? 'Open any page to edit its content, layout and search appearance.'
                : view === 'Projects'
                  ? 'Manage work shown in project list sections.'
                  : 'Manage categories for blog posts, case studies and projects. Existing article labels stay intact when you rename a category.'
        }
      >
        {media ? (
          <UploadButton accept={view === 'Videos' ? 'video/mp4' : undefined} />
        ) : leads ? (
          <button
            onClick={() =>
              run(async () =>
                download(
                  (await api('export')).records.filter((r: any) => r.kind === 'inquiries'),
                  'siam-inquiries',
                ),
              )
            }
          >
            <Download />
            Export inquiries
          </button>
        ) : (
          <>
            {view === 'Blog posts' && ws.pages.some((r: any) => r.data.slug === 'blog') && (
              <>
                <a className="btn" target="_blank" rel="noopener" href="/blog">
                  View blog ↗
                </a>
                <button onClick={() => open(ws.pages.find((r: any) => r.data.slug === 'blog'))}>
                  Edit blog hub
                </button>
              </>
            )}
            {view === 'Blog posts' && !ws.pages.some((r: any) => r.data.slug === 'blog') && (
              <button onClick={() => create('blog')}>Create blog index</button>
            )}
            <button className="primary" onClick={add}>
              <Plus />
              {posts
                ? 'Write post'
                : 'Add ' +
                  (pages
                    ? labels[actions[view]].toLowerCase()
                    : view === 'Projects'
                      ? 'project'
                      : 'category')}
            </button>
          </>
        )}
      </Title>
      {view === 'Videos' && admin && <Directory videos />}
      <section className="library">
        <div className="line sorting">
          <div className="tabs">
            {options.map((f: string) => (
              <button
                key={f}
                className={filter === f ? 'on' : ''}
                onClick={() => {
                  F(f)
                  S([])
                }}
              >
                {f} {rows.filter((r: any) => match(r, f)).length}
              </button>
            ))}
          </div>
        </div>
        <div className="line sorting filters">
          <input
            type="search"
            aria-label="Search records"
            placeholder="Search…"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
          {(posts || cases) && (
            <select aria-label="Filter category" value={cat} onChange={(e) => Cat(e.target.value)}>
              <option value="">All categories</option>
              {choices((r) => category(r.data))}
            </select>
          )}
          {posts && (
            <select aria-label="Filter author" value={writer} onChange={(e) => Writer(e.target.value)}>
              <option value="">All authors</option>
              {choices((r) => authorName(r.data, ws))}
            </select>
          )}
          {media && view !== 'Videos' && (
            <select aria-label="File type" value={type} onChange={(e) => Type(e.target.value)}>
              {['All files', 'Images', 'Documents', 'Videos'].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          )}
          <select aria-label="Sort records" value={sort} onChange={(e) => Sort(e.target.value)}>
            {['Recently updated', 'Newest', 'Oldest', 'Title A–Z', 'Title Z–A'].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {posts && admin && (
            <button onClick={() => go('Activity & revisions')}>
              <History />
              Activity & revisions
            </button>
          )}
        </div>
        {links.map((v: any) => (
          <div key={v.id} className="entry">
            <img
              loading="lazy"
              className="miniPic"
              alt=""
              src={'https://i.ytimg.com/vi/' + v.video + '/mqdefault.jpg'}
            />
            <a className="maincell" target="_blank" rel="noopener" href={'https://youtu.be/' + v.video}>
              {v.title}
              <small>YouTube · {v.label}</small>
            </a>
            <button onClick={() => go('Videos')}>Manage videos</button>
          </div>
        ))}
        {chosen.length > 0 && (
          <div className="line pad">
            {pages && filter !== 'Archived' && (
              <button onClick={() => trash(chosen, filter !== 'Trash')}>
                {filter === 'Trash' ? 'Restore items' : 'Move to Trash'}
              </button>
            )}
            {filter !== 'Trash' && (
              <button onClick={() => archive(chosen, filter !== 'Archived')}>
                {filter === 'Archived' ? 'Restore' : 'Archive'} {chosen.length} selected
              </button>
            )}
            <button onClick={() => S([])}>Clear</button>
          </div>
        )}
        {pages && (
          <div className={'recordHead records ' + (posts ? 'posts' : cases ? 'cases' : 'basic')}>
            <span />
            <span>Title &amp; URL</span>
            <span>Status</span>
            {posts && <span>Author</span>}
            {(posts || cases) && <span>Category</span>}
            <span>{posts ? 'Date' : 'Updated'}</span>
            <span>Actions</span>
          </div>
        )}
        {pages && active && (
          <Modal title={active.data.title} close={() => choose(null)}>
            <div className="rowMenu pad" onClick={() => choose(null)}>
              {!active.data.archived && (
                <>
                  <button onClick={() => open(active)}>
                    <Pencil />
                    Edit details
                  </button>
                  <button onClick={() => duplicate(active)}>
                    <Copy />
                    Duplicate as draft
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        const p = await api('preview?slug=' + encodeURIComponent(active.data.slug))
                        location.assign(p.url)
                      })
                    }
                  >
                    <Eye />
                    Preview saved content
                  </button>
                  {admin && (
                    <button onClick={() => open({ ...active, history: true })}>
                      <History />
                      Revision history
                    </button>
                  )}
                  {admin && !protect(active) && active.data.status === 'PUBLISHED' && (
                    <button
                      onClick={() =>
                        confirm('Take this item offline and keep the latest edits as a draft?') &&
                        run(async () => {
                          const doc = await api('document?id=' + active.id)
                          if (doc.version !== active.version)
                            throw Error('Item changed. Refresh before unpublishing.')
                          await api('document', { ...doc, intent: 'unpublish' })
                          await refresh()
                          notify('Moved to draft')
                        })
                      }
                    >
                      <FileText />
                      Unpublish to draft
                    </button>
                  )}
                </>
              )}
              {!protect(active) && (admin || active.data.status === 'DRAFT') && (
                <>
                  {!active.data.trashed && (
                    <button onClick={() => archive([active], !active.data.archived)}>
                      <ArchiveRestore />
                      {active.data.archived ? 'Restore from archive' : 'Archive'}
                    </button>
                  )}
                  {!active.data.archived && (
                    <button className="danger" onClick={() => trash([active], true)}>
                      <Trash2 />
                      Move to Trash
                    </button>
                  )}
                  {active.data.trashed && (
                    <>
                      <button onClick={() => trash([active], false)}>
                        <ArchiveRestore />
                        Restore from Trash
                      </button>
                      {admin && (
                        <button className="danger" onClick={() => remove(active)}>
                          <Trash2 />
                          Delete permanently
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </Modal>
        )}
        <div className={media ? 'media-grid' : 'list'}>
          {showing.slice(0, limit).map((r: any) => {
            const d = r.data,
              archived = d.archived,
              can = admin || !pages || d.status === 'DRAFT'
            const editor = () => (pages ? open(r) : edit(r))
            if (pages)
              return (
                <div key={r.id} className={'entry records ' + (posts ? 'posts' : cases ? 'cases' : 'basic')}>
                  <span>
                    {can && !protect(r) && (
                      <input
                        type="checkbox"
                        aria-label={'Select ' + d.title}
                        checked={selected.includes(r.id)}
                        onChange={() =>
                          S(
                            selected.includes(r.id)
                              ? selected.filter((x) => x !== r.id)
                              : [...selected, r.id],
                          )
                        }
                      />
                    )}
                  </span>
                  <button className="maincell recordTitle" onClick={() => (archived ? choose(r) : editor())}>
                    {posts ? (
                      <img
                        className="miniPic"
                        alt=""
                        loading="lazy"
                        src={imagePath(d.cover || d.heroImage || '/static/journal/cover-0.webp')}
                      />
                    ) : (
                      <span className="tile">
                        <FileText />
                      </span>
                    )}
                    <span>
                      <b>{d.title}</b>
                      <small>/{d.slug}</small>
                    </span>
                  </button>
                  <div>
                    {badge(r)}
                    <small>{/noindex/i.test(d.seo.robots) ? 'Noindex' : 'Index'}</small>
                  </div>
                  {posts && <div className="recordMeta">{authorName(d, ws)}</div>}
                  {(posts || cases) && <div className="recordMeta">{category(d)}</div>}
                  <div className="recordMeta">{fmt(posts && d.publishAt ? d.publishAt : r.updated)}</div>
                  <div className="line rowTools">
                    {!archived && (
                      <button onClick={editor} title="Edit">
                        <Pencil /> Edit
                      </button>
                    )}
                    <button
                      title="More actions"
                      aria-label={'Actions for ' + d.title}
                      onClick={() => choose(r)}
                    >
                      <Ellipsis />
                    </button>
                  </div>
                </div>
              )
            return (
              <div key={r.id} className={'entry ' + (media ? 'media' : '')}>
                {media && <Asset r={r} />}
                {can && !protect(r) && (
                  <input
                    type="checkbox"
                    aria-label={'Select ' + d.title}
                    checked={selected.includes(r.id)}
                    onChange={() =>
                      S(selected.includes(r.id) ? selected.filter((x) => x !== r.id) : [...selected, r.id])
                    }
                  />
                )}
                <button className="maincell" disabled={!!d.trashed} onClick={editor}>
                  <b>{d.title}</b>
                  <small>
                    {pages || d.slug
                      ? '/' + d.slug
                      : media
                        ? (fileType(d) === 'Images' ? d.width + ' × ' + d.height : fileType(d)) +
                          ' · ' +
                          Math.ceil(d.size / 1024) +
                          ' KB · ' +
                          (ws.usage.find((x: any) => x.asset_id === r.id)?.total || 0) +
                          ' references'
                        : d.email + ' · ' + d.message}
                  </small>
                </button>
                {pages || kind === 'projects' ? (
                  badge(r)
                ) : leads ? (
                  <span className={'badge ' + (!d.read ? 'Draft' : '')}>
                    {!d.read ? 'Unread' : d.stage || 'New'}
                  </span>
                ) : null}
                <div className="line tools">
                  {!d.trashed && (
                    <button onClick={editor} title="Edit">
                      <Pencil />
                      {pages ? 'Edit' : ''}
                    </button>
                  )}
                  {media && (
                    <>
                      <button
                        title="Copy file URL"
                        onClick={() =>
                          run(async () => {
                            await navigator.clipboard.writeText(location.origin + '/media/' + r.id)
                            notify('URL copied')
                          })
                        }
                      >
                        <Link2 />
                      </button>
                      {admin && (
                        <UploadButton
                          id={r.id}
                          accept={
                            d.mime === 'image/webp' ? 'image/png,image/jpeg,image/webp,image/avif' : d.mime
                          }
                        />
                      )}
                    </>
                  )}
                  {can && !protect(r) && !d.trashed && (
                    <button title={archived ? 'Restore' : 'Archive'} onClick={() => archive([r], !archived)}>
                      <ArchiveRestore />
                    </button>
                  )}
                  {admin && archived && (!posts || d.trashed) && !protect(r) && (
                    <button title="Delete permanently" onClick={() => remove(r)}>
                      <Trash2 />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        {!showing.length && !links.length && (
          <Empty
            text={q || filter !== 'All' ? 'No items match this view.' : 'No ' + view.toLowerCase() + ' yet.'}
          />
        )}
        {showing.length > limit && <button onClick={() => L(limit + 25)}>Load more</button>}
      </section>
    </>
  )
}
function MaintenanceStatus() {
  const { ws, go } = useUI()
  const active = !!ws.settings?.data.maintenance
  return (
    <section className={'maintenance-status ' + (active ? 'is-active' : '')}>
      <span className="maintenance-icon">
        <Wrench size={21} />
      </span>
      <div>
        <strong>Website {active ? 'in maintenance' : 'is live'}</strong>
        <p>
          {active
            ? 'Visitors see the temporary maintenance page.'
            : 'Visitors can browse the published website.'}
        </p>
      </div>
      <button className="btn" onClick={() => go('Maintenance mode')}>
        Manage maintenance <ChevronRight size={16} />
      </button>
    </section>
  )
}
function MaintenancePanel() {
  const { ws, run, mutate, busy } = useUI()
  const r = ws.settings,
    active = !!r.data.maintenance
  const toggle = () => {
    if (
      !active &&
      !confirm(
        'Enable maintenance mode? Public pages will temporarily return HTTP 503. Admin and editing will remain accessible.',
      )
    )
      return
    run(async () => {
      await mutate([
        { kind: 'site_settings', id: r.id, version: r.version, data: { ...r.data, maintenance: !active } },
      ])
    })
  }
  return (
    <>
      <Title title="Maintenance mode" desc="Temporarily pause the public website while you make updates." />
      <div className="maintenance-layout">
        <section className="pad maintenance-controls">
          <span className={'maintenance-indicator ' + (active ? 'is-active' : '')}>
            <i />
            {active ? 'Maintenance active' : 'Website live'}
          </span>
          <h2>{active ? 'Ready to go live again?' : 'Put the website on maintenance'}</h2>
          <p>
            {active
              ? 'Your public website is temporarily unavailable. Restore access when your updates are complete.'
              : 'Visitors will see the branded maintenance page until you turn maintenance mode off. You can continue editing in Studio.'}
          </p>
          <button
            className={'primary ' + (active ? '' : 'maintenance-enable')}
            onClick={toggle}
            disabled={busy}
          >
            {active ? 'Restore live website' : 'Enable maintenance mode'}
          </button>
          <ul className="maintenance-checks">
            <li>
              <ShieldCheck /> Admin and CMS stay accessible
            </li>
            <li>
              <Clock3 /> Temporary HTTP 503 and Retry-After header
            </li>
            <li>
              <Files /> Existing content and SEO settings stay saved
            </li>
          </ul>
          <a className="btn" href="/" target="_blank" rel="noopener noreferrer">
            View current website <ArrowUpRight />
          </a>
        </section>
        <section className="pad maintenance-preview">
          <h2>Visitor preview</h2>
          <p>Preview the page before enabling maintenance mode.</p>
          <iframe title="Maintenance page preview" sandbox="" srcDoc={maintenanceMarkup} />
        </section>
      </div>
    </>
  )
}
function Settings({ view }: any) {
  const { ws, run, mutate, busy, setDirty } = useUI(),
    r = ws.settings
  const [d, D] = useState(r.data)
  const set = (x: any) => {
    D(x)
    setDirty(true)
  }
  const save = () => {
    if (confirm('Apply these settings to the website?'))
      run(async () => {
        await mutate([{ kind: 'site_settings', version: r.version, id: r.id, data: d }])
        setDirty(false)
      })
  }
  const field = (k: string) => <Fields name={k} v={d[k]} set={(x: any) => set({ ...d, [k]: x })} />
  const a = d.appearance || {}
  const tok = (k: string, def: any) => ({
    v: a[k] ?? def,
    set: (v: any) => set({ ...d, appearance: { ...a, [k]: v } }),
  })
  return (
    <>
      <Title title={view} desc="These changes apply across the site when saved.">
        <button className="primary" disabled={busy} onClick={save}>
          <Check />
          Save settings
        </button>
      </Title>
      {view === 'Menus & footer' ? (
        <div className="columns">
          <section className="pad">
            <h2>Primary navigation</h2>
            <p>Choose a page to keep links up to date automatically. An empty list uses the original menu.</p>
            {!d.nav.length && (
              <button
                onClick={() =>
                  set({
                    ...d,
                    nav: ws.pages
                      .filter(
                        (x: any) =>
                          status(x.data) === 'Published' &&
                          ['', 'about', 'case-study', 'services', 'contact', 'blog'].includes(x.data.slug),
                      )
                      .sort((x: any, y: any) => x.data.slug.localeCompare(y.data.slug))
                      .map((x: any) => ({
                        pageId: x.id,
                        url: '/' + x.data.slug,
                        label: nice(x.data.slug.replace('-', ' ') || 'home'),
                        children: [],
                      })),
                  })
                }
              >
                Start with published pages
              </button>
            )}
            {field('nav')}
          </section>
          <section className="pad">
            <h2>Footer columns</h2>
            <p>
              Columns and social links can be changed separately. Leave either list empty to keep its original
              links.
            </p>
            {field('footer')}
            <h2>Social links</h2>
            {field('social')}
          </section>
        </div>
      ) : view === 'Global styles' ? (
        <div className="columns">
          <section className="pad">
            <h2>Site appearance</h2>
            <div className="colors">
              <Text label="Accent" type="color" {...tok('accent', '#286f64')} />
              <Text label="Background" type="color" {...tok('background', '#f6f8f6')} />
              <Text label="Text" type="color" {...tok('ink', '#152b26')} />
            </div>
            <Select
              label="Font family"
              options={{
                '': 'Original typefaces',
                'system-ui': 'System sans',
                Georgia: 'Georgia',
                Arial: 'Arial',
              }}
              v={a.font || ''}
              set={(v: string) => tok('font', '').set(v || undefined)}
            />
            <Text
              label="Content width · 760–1600 px"
              type="number"
              min={760}
              max={1600}
              {...tok('width', 1200)}
            />
            <Text label="Button radius · 0–70 px" type="number" min={0} max={70} {...tok('radius', 20)} />
            <button onClick={() => set({ ...d, appearance: {} })}>Reset to original styles</button>
          </section>
          <section
            className="swatch"
            style={{ background: a.background || '#f5f8f6', color: a.ink || '#163c34', fontFamily: a.font }}
          >
            <small>STYLE SAMPLE</small>
            <h2>
              Get found.
              <br />
              Get chosen.
            </h2>
            <p>Original components may have their own styles.</p>
            <span style={{ background: a.accent || '#286f64', borderRadius: a.radius ?? 20 }}>
              Start a project ↗
            </span>
          </section>
        </div>
      ) : (
        <div className="columns">
          <section className="pad">
            <h2>Identity</h2>
            {field('title')}
            {field('domain')}
            {field('logo')}
            {field('favicon')}
          </section>
          <section className="pad">
            <h2>Publishing</h2>
            <Text
              label="Google Analytics measurement ID"
              placeholder="G-…"
              v={d.analytics}
              set={(x: string) => set({ ...d, analytics: x })}
            />
            <p>Analytics loads when indexing is enabled.</p>
            <p>
              Manage the website’s availability under <strong>Maintenance mode</strong> in the sidebar.
            </p>
            <div className="pair">
              <span>Database</span>
              {ws.engine}
            </div>
            <div className="pair">
              Search indexing <b>{ws.indexable ? 'Enabled' : 'Disabled'}</b>
            </div>
          </section>
        </div>
      )}
    </>
  )
}
function SearchPanel() {
  const { ws, open, manage } = useUI(),
    [slug, S] = useState(''),
    [id, I] = useState('')
  const pages = [...ws.pages, ...ws.projects]
  return (
    <>
      <Title title="Search & SEO" desc="Check page metadata, search settings and permanent redirects.">
        <a href="/sitemap.xml" target="_blank">
          Sitemap ↗
        </a>
        <a href="/robots.txt" target="_blank">
          Robots ↗
        </a>
      </Title>
      {!ws.indexable && (
        <p className="notice">
          Indexing is off for the entire site. Enable INDEXABLE in Hostinger only after checking public pages.
        </p>
      )}
      <div className="dash-grid">
        <section>
          <div className="cardhead">
            <h2>Page checks</h2>
          </div>
          {ws.pages.map((r: any) => {
            const { seo: s, keywords } = r.data
            const issues = [
              !s.title && 'Uses page title',
              !s.description && 'Missing description',
              s.robots.includes('noindex') && 'Noindex',
              s.title &&
                ws.pages.some((x: any) => x.id !== r.id && x.data.seo.title === s.title) &&
                'Duplicate title',
              keywords &&
                ws.pages.some(
                  (x: any) => x.id !== r.id && x.data.keywords?.toLowerCase() === keywords.toLowerCase(),
                ) &&
                'Shared keyword target',
            ].filter(Boolean)
            return (
              <button key={r.id} className="recent" onClick={() => open(r)}>
                {issues.length ? <AlertCircle /> : <CheckCircle2 />}
                <span className="maincell">
                  <b>{s.title || r.data.title}</b>
                  <small>{issues.join(' · ') || 'Title and description present'}</small>
                </span>
                <Pencil />
              </button>
            )
          })}
        </section>
        <section className="pad">
          <h2>Redirects</h2>
          <p>URL changes automatically redirect to the renamed page.</p>
          <Text label="Old path" v={slug} set={S} placeholder="/old-page" />
          <Select
            label="Destination"
            v={id}
            set={I}
            options={{
              '': 'Choose page',
              ...Object.fromEntries(
                pages
                  .filter((r: any) => status(r.data) === 'Published')
                  .map((r: any) => [r.id, '/' + r.data.slug]),
              ),
            }}
          />
          <button
            disabled={!id || !slug}
            onClick={() => manage({ action: 'redirect', slug: slug.replace(/^\/|\/$/g, ''), target: id })}
          >
            Add redirect
          </button>
          {ws.redirects.map((r: any) => (
            <div className="pair" key={r.slug}>
              <span>
                /{r.slug} → /{pages.find((p: any) => p.id === r.target)?.data.slug}
              </span>
              <button
                title="Remove redirect"
                onClick={() => confirm('Remove redirect?') && manage({ ...r, action: 'remove-redirect' })}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}
function Tools({ view }: any) {
  const { ws, manage, run, mutate, refresh, notify, open, go } = useUI()
  const [email, E] = useState(''),
    [pass, P] = useState(''),
    [log, L] = useState<any[]>([]),
    [show, H] = useState(false)
  return (
    <>
      <Title title={view} />
      {view === 'Users' ? (
        <div className="columns">
          <section className="pad">
            <h2>Studio access</h2><button onClick={()=>go('Security')}>Manage administrators &amp; security</button>
            {ws.users.map((u: any) => (
              <div className="pair" key={u.id}>
                <div>
                  <b>{u.display_name || u.email}</b>
                  <small>
                    {u.role} · {u.active} sessions · Last login {fmt(u.last_login_at)}
                  </small>
                </div>
                {u.email !== ws.user.email && u.role==='ADMIN' ? <button onClick={()=>go('Security')}>Security</button> : u.email === ws.user.email ? (
                  <a href="/admin/profile">Profile</a>
                ) : (
                  <>
                    <button
                      onClick={() =>
                        confirm('End this user’s active sessions?') && manage({ action: 'revoke', id: u.id })
                      }
                    >
                      Sign out
                    </button>
                    {u.role === 'EDITOR' && (
                      <button
                        className="danger"
                        onClick={() =>
                          confirm(
                            'Remove access for ' + u.email + '? Their content will remain on the site.',
                          ) && manage({ action: 'remove-editor', id: u.id })
                        }
                      >
                        Remove editor
                      </button>
                    )}
                  </>
                )}
              </div>
            ))}
          </section>
          <section className="pad">
            <h2>Add an editor</h2>
            <p>
              Editors can prepare drafts and upload images. Administrators control publication and settings.
            </p>
            <Text label="Email" type="email" v={email} set={E} />
            <Text
              label="Initial password"
              type="password"
              autoComplete="new-password"
              v={pass}
              set={P}
              hint="At least 15 characters. Share securely."
            />
            <button
              className="primary"
              disabled={!email || pass.trim().length < 15}
              onClick={() => {
                manage({ action: 'add-editor', email, password: pass })
                P('')
              }}
            >
              Create editor
            </button>
          </section>
        </div>
      ) : view === 'Activity & revisions' ? (
        <section>
          <div className="cardhead">
            <h2>{show ? 'Record revisions' : 'Recent activity'}</h2>
            <button
              onClick={() =>
                run(async () => {
                  if (!show) L(await api('history'))
                  H(!show)
                })
              }
            >
              {show ? 'Show activity' : 'Show revisions'}
            </button>
          </div>
          {(show ? log : ws.activity).map((r: any) => (
            <div key={r.id} className="pair logrow">
              <div>
                <b>{show ? r.data.title : r.action + ' · ' + nice(r.entity)}</b>
                <small>
                  {show ? nice(r.kind) + ' · Version ' + r.version : r.actor} ·{' '}
                  {new Date(r.created_at).toLocaleString()}
                </small>
              </div>
              {show &&
                (r.kind === 'pages' ? (
                  <button onClick={() => open({ id: r.entity_id })}>Open editor</button>
                ) : (
                  <button
                    onClick={() =>
                      confirm('Restore this version?') && run(() => mutate([{ kind: r.kind, restore: r.id }]))
                    }
                  >
                    Restore
                  </button>
                ))}
            </div>
          ))}
        </section>
      ) : (
        <div className="columns">
          <section className="pad">
            <h2>Export content</h2>
            <button onClick={() => go('System & backups')}>
              <HardDrive /> Back up with media
            </button>
            <p>
              Download records and revision history. This includes private inquiries. Store the file securely.
            </p>
            <button
              className="primary"
              onClick={() =>
                run(async () =>
                  download(await api('export'), 'siam-content-' + new Date().toISOString().slice(0, 10)),
                )
              }
            >
              <Download />
              Export JSON
            </button>
            <p className="notice">
              For full recovery, back up the database and uploads in Hostinger. Content exports exclude
              accounts, sessions and image files.
            </p>
          </section>
          <section className="pad">
            <h2>Import content</h2>
            <p>
              Choose Studio JSON or a downloaded .json.gz backup up to 11 MB. A safety copy is saved first.
              Matching IDs will be overwritten. Imported snippets start disabled.
            </p>
            <input
              type="file"
              accept=".json,.gz"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f && confirm('Merge this export and overwrite matching records?'))
                  run(async () => {
                    if (f.name.endsWith('.gz')) {
                      if (f.size > 11000000)
                        throw Error('Use the saved backup list for archives above 11 MB.')
                      const form = new FormData()
                      form.set('archive', f)
                      await api('import', form)
                    } else await api('import', JSON.parse(await f.text()))
                    await refresh()
                    notify('Import complete')
                  })
              }}
            />
          </section>
        </div>
      )}
    </>
  )
}
function RecordForm({ row, close }: any) {
  const { mutate, run, admin, busy } = useUI(),
    [d, D] = useState(row.data),
    k = row.kind
  const bind = (key: string) => ({ v: d[key], set: (x: any) => D({ ...d, [key]: x }) })
  const leave = () => {
    if (d === row.data || confirm('Discard edits?')) close()
  }
  return (
    <Modal
      title={
        (row.id ? 'Edit ' : 'New ') +
        ({ projects: 'project', categories: 'category', media: 'file', inquiries: 'inquiry' } as any)[k]
      }
      close={leave}
    >
      <div className="pad">
        {k === 'media' ? (
          <>
            <Asset r={row} />
            <Text label="Title" {...bind('title')} />
            {d.mime === 'image/webp' && (
              <>
                <Text label="Alternative text" {...bind('alt')} />
                {['x', 'y'].map((axis) => (
                  <Text
                    key={axis}
                    label={'Focal point ' + axis.toUpperCase()}
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    {...bind(axis)}
                  />
                ))}
              </>
            )}
          </>
        ) : (
          <>
            <Fields
              v={Object.fromEntries(Object.entries(d).filter(([k]) => k !== 'seo'))}
              set={(x: any) => D({ ...d, ...x })}
            />
            {d.seo && (
              <details>
                <summary>Search & SEO</summary>
                <Seo d={d} set={D} />
              </details>
            )}
          </>
        )}
      </div>
      <div className="modalbar">
        <button onClick={leave}>Cancel</button>
        <button
          className="primary"
          disabled={busy || (!admin && row.data.status === 'PUBLISHED')}
          onClick={() =>
            run(async () => {
              await mutate([{ kind: k, id: row.id, version: row.version, data: d }])
              close()
            })
          }
        >
          Save changes
        </button>
      </div>
    </Modal>
  )
}
export default function Studio() {
  const [ws, W] = useState<any>(),
    [view, V] = useState('Dashboard'),
    [inquiry, focusInquiry] = useState(''),
    [doc, D] = useState<any>(),
    [row, R] = useState<any>(),
    [modal, M] = useState(''),
    [msg, N] = useState(''),
    [error, Err] = useState(''),
    [busy, B] = useState(false),
    [query, Q] = useState(''),
    [mobile, O] = useState(false),
    [dark, T] = useState(false),
    [dirty, setDirty] = useState(false),
    [slim, S] = useState(false)
  const admin = ws?.user.role === 'ADMIN',
    timer = useRef<any>(0)
  function notify(t: string) {
    N(t)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => N(''), 4500)
  }
  const refresh = async () => W(await api('workspace'))
  async function run(fn: () => Promise<any>) {
    if (busy) return
    B(true)
    Err('')
    try {
      await fn()
    } catch (e: any) {
      Err(e.message)
      if (row) alert(e.message)
    } finally {
      B(false)
    }
  }
  useEffect(() => {
    api('workspace').then(v=>{
      W(v)
      if(v.user.role==='ADMIN'&&new URLSearchParams(location.search).has('sia'))V('Conversations')
    }).catch((e:any) => (e.auth ? W(null) : Err(e.message)))
    try {
      T(localStorage.getItem('studio-theme') === 'dark')
    } catch {}
  }, [])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') O(false)
      if (ws && !doc && !row && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        M('search')
        Q('')
      }
    }
    function before(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('keydown', key)
    window.addEventListener('beforeunload', before)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('beforeunload', before)
    }
  }, [ws, doc, row, dirty])
  if (ws === undefined)
    return (
      <main>
        {error || 'Opening your workspace…'}
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    )
  if (!ws) return <Access onLogin={() => location.replace('/admin')} />
  function leave() {
    if (dirty && !confirm('Discard unsaved settings?')) return false
    setDirty(false)
    M('')
    O(false)
    Err('')
    return true
  }
  function go(name: string, messageId = '') {
    if (name === 'Write post') {
      create('post')
      return
    }
    if (leave()) {
      focusInquiry(messageId)
      V(name)
      window.scrollTo(0, 0)
    }
  }
  const open = (r: any, copy = false) => {
    if (!leave()) return
    run(async () => {
      const v = await api('document?id=' + r.id)
      D(copy ? makeDoc('page', v) : r.history ? { ...v, revisions: await api('history?id=' + r.id) } : v)
      window.scrollTo(0, 0)
    })
  }
  const create = (type = 'page') => {
    if (leave()) {
      const doc = makeDoc(type)
      if (type === 'post') {
        V('Blog posts')
        doc.page.authorId = ws.authors.find((x: any) => x.name === 'Siam Samin')?.id
      }
      D(doc)
    }
  }
  async function mutate(batch: any[], quiet = false) {
    await api('save', batch)
    await refresh()
    if (!quiet) notify('Changes saved')
  }
  async function upload(file: File, id?: string) {
    const form = new FormData()
    form.set('file', file)
    if (id) form.set('id', id)
    const result = await api('upload', form)
    await refresh()
    return result
  }
  const manage = (b: any) =>
    run(async () => {
      await api('manage', b)
      await refresh()
      notify('Updated')
    })
  const menu = nav.filter((x) => !x[3] || admin)
  const matches = (x: string) => x.toLowerCase().includes(query.toLowerCase())
  const button = (name: string, fn: any, Icon: any) => (
    <button key={name} className="quick" onClick={fn}>
      <Icon />
      {name}
      <ChevronRight />
    </button>
  )
  const content =
    view === 'Dashboard' ? (
      <Dashboard />
    ) : admin&&['Conversations','Knowledge & training','AI settings'].includes(view) ? (
      <Sia view={view}/>
    ) : view === 'Security' ? <Security /> : view === 'System & backups' ? (
      <Backups />
    ) : view === 'Code snippets' ? (
      <Snippets />
    ) : view === 'Inquiries' ? (
      <Mailbox initialId={inquiry} />
    ) : view === 'Authors' ? (
      <>
        <Title title="Authors" />
        <Directory />
      </>
    ) : actions[view] || model[view] ? (
      <Library view={view} key={view} />
    ) : view === 'Maintenance mode' ? (
      <MaintenancePanel />
    ) : ['Menus & footer', 'Site settings', 'Global styles'].includes(view) ? (
      <Settings key={view + ws.settings?.version} view={view} />
    ) : view === 'Search & SEO' ? (
      <SearchPanel />
    ) : (
      <Tools key={view} view={view} />
    )
  return (
    <UI.Provider
      value={{
        ws,
        admin,
        go,
        open,
        create,
        run,
        busy,
        mutate,
        edit: R,
        duplicate: (r: any) => open(r, true),
        upload,
        refresh,
        notify,
        manage,
        setDirty,
      }}
    >
      <div className={'studio ' + (dark ? 'night ' : '') + (mobile ? 'drawer ' : '') + (slim ? 'slim ' : '')}>
        {doc ? (
          <Builder
            initial={doc}
            close={() => {
              D(null)
              Err('')
              go(actions[view] ? view : 'Pages')
            }}
          />
        ) : (
          <>
            {mobile && <button className="scrim" aria-label="Close menu" onClick={() => O(false)} />}
            <aside className="rail">
              <button className="wordmark" onClick={() => go('Dashboard')}>
                <span>
                  <Layers />
                </span>
                Siam Studio
              </button>
              <a className="site" href="/" target="_blank">
                <Globe />
                siamsamin.com
                <ArrowUpRight />
              </a>
              <nav>
                {menu.map(([group, name, Icon]) => (
                  <div key={name}>
                    {group && <small>{group}</small>}
                    <button
                      title={name}
                      aria-current={view === name ? 'page' : undefined}
                      onClick={() => go(name)}
                    >
                      <Icon />
                      <span>{name}</span>
                      {actions[name] && (
                        <em>
                          {
                            ws.pages.filter(
                              (r: any) =>
                                !r.data.archived &&
                                (name === 'Pages' ? regular(r) : format(r.data) === actions[name]),
                            ).length
                          }
                        </em>
                      )}
                      {name === 'Inquiries' &&
                        !!ws.leads.filter((x: any) => !x.data.read && !x.data.archived).length && (
                          <em>{ws.leads.filter((x: any) => !x.data.read && !x.data.archived).length}</em>
                        )}
                    </button>
                  </div>
                ))}
              </nav>
              <div className="account">
                <a href="/admin/profile" title="My profile">
                  <span className="avatar">
                    {admin ? <img alt="" src="/siam-samin.webp" /> : ws.user.email.slice(0, 2).toUpperCase()}
                  </span>
                  <span>
                    {admin ? 'Siam Samin' : 'My profile'}
                    <small>{admin ? 'Administrator' : 'Editor'}</small>
                  </span>
                </a>
                <button
                  onClick={() => {
                    if (leave())
                      run(async () => {
                        await api('logout', {})
                        location.replace('/admin')
                      })
                  }}
                  title="Sign out"
                >
                  <LogOut />
                  <span>Sign out</span>
                </button>
              </div>
            </aside>
            <div className="workspace">
              <div className="top">
                <button className="compact" title="Menu" onClick={() => O(!mobile)}>
                  <Menu />
                </button>
                <button className="expand" title="Toggle sidebar" onClick={() => S(!slim)}>
                  <PanelLeft />
                </button>
                <div className="crumb">
                  Studio <ChevronRight />
                  <b>{view}</b>
                </div>
                <button
                  className="searchbar"
                  title="Search"
                  onClick={() => {
                    M('search')
                    Q('')
                  }}
                >
                  <Search />
                  <span>Find pages or tools</span>
                  <kbd>Ctrl K</kbd>
                </button>
                <button
                  title="Change theme"
                  onClick={() => {
                    T(!dark)
                    localStorage.setItem('studio-theme', dark ? 'light' : 'dark')
                  }}
                >
                  {dark ? <Sun /> : <Moon />}
                </button>
                <button className="primary" onClick={() => M('create')}>
                  <Plus />
                  Create
                </button>
              </div>
              <main>
                {admin &&
                  ws.settings?.data.maintenance &&
                  view !== 'Maintenance mode' &&
                  view !== 'Dashboard' && <MaintenanceStatus />}
                {content}
              </main>
            </div>
            {row && <RecordForm row={row} close={() => R(null)} />}
            {modal && (
              <Modal title={modal === 'search' ? 'Search Studio' : 'Create content'} close={() => M('')}>
                <div className="pad">
                  {modal === 'search' ? (
                    <>
                      <input
                        autoFocus
                        placeholder="Search pages and tools"
                        value={query}
                        onChange={(e) => Q(e.target.value)}
                      />
                      {ws.pages
                        .filter((r: any) => !r.data.trashed && matches(r.data.title + ' ' + r.data.slug))
                        .map((r: any) =>
                          button('/' + r.data.slug + ' · ' + r.data.title, () => open(r), FileText),
                        )}
                      {menu.filter((x) => matches(x[1])).map((x) => button(x[1], () => go(x[1]), x[2]))}
                    </>
                  ) : (
                    <>
                      {Object.entries(labels).map(([key, label]) =>
                        button(String(label), () => create(key), FileText),
                      )}
                      {button(
                        'Project',
                        () => {
                          M('')
                          R({ kind: 'projects', data: blank('projects') })
                        },
                        Layers,
                      )}
                      {button('Upload media', () => go('Media library'), Images)}
                    </>
                  )}
                </div>
              </Modal>
            )}
          </>
        )}
        {busy && <div className="busy" />}
        {(error || msg) && (
          <button
            className={'toast ' + (error ? 'err' : '')}
            role="status"
            onClick={() => {
              Err('')
              N('')
            }}
          >
            {error || msg}
            <X />
          </button>
        )}
      </div>
    </UI.Provider>
  )
}
