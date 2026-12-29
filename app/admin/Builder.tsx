import { category } from './Workspace'
import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Undo2,
  Redo2,
  Eye,
  EyeOff,
  Copy,
  Trash2,
  Plus,
  Monitor,
  Tablet,
  Smartphone,
  GripVertical,
  Layers,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  X,
  Save,
  FileClock,
} from 'lucide-react'
import { blank, blankItem } from '../../lib/model'
import {
  api,
  useUI,
  robots,
  Modal,
  Seo,
  Text,
  Check,
  Select,
  Fields,
  ImageField,
  Schedule,
  format,
  blocks,
  reorder,
  slugify,
  status,
  fmt,
} from './widgets'
export function makeDoc(type = 'page', source?: any) {
  const id = crypto.randomUUID(),
    page = source ? structuredClone(source.page) : blank('pages')
  if (source) {
    page.slug = (page.slug || 'home') + '-copy'
    page.title += ' copy'
    delete page.trashed
    page.archived = false
    delete page.seedNote
    delete page.featured
    page.publishAt = ''
    page.seo.canonical = ''
    page.status = 'DRAFT'
  } else {
    page.format = type
    if (type === 'post')
      Object.assign(page, { author: 'Siam Samin', topic: 'SEO strategy', noteType: 'Field note' })
    page.title = type === 'blog' ? 'Blog' : 'Untitled ' + (type === 'case' ? 'case study' : type)
    page.slug = type === 'blog' ? 'blog' : ''
  }
  const initial =
    type === 'blog'
      ? []
      : [
          {
            ...blank('sections', id),
            type: type === 'post' ? 'custom_html' : 'hero',
            ...(type === 'post' ? { items: [], html: '<p></p>' } : {}),
            title: type === 'post' ? 'Introduction' : 'Your headline',
          },
        ]
  return {
    id,
    page,
    blocks: source ? source.blocks.map((b: any) => ({ ...b, page: id })) : initial,
    base: [],
  }
}
const sections = Object.entries(blocks).filter(([v]) => v !== 'original')
function Writer({ b, set }: any) {
  const [wide, W] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  const wrap = (tag: string) => {
    const v = ref.current!
    const i = v.selectionStart,
      j = v.selectionEnd
    const target = tag === 'a' ? prompt('Enter a URL', 'https://') : ''
    if (tag === 'a' && (!target || !/^https?:\/\/[^"<>\s]+$/i.test(target))) return
    const start = target ? '<a href="' + target + '">' : '<' + tag + '>'
    const part = b.html.slice(i, j) || 'Text'
    set({ ...b, html: b.html.slice(0, i) + start + part + '</' + tag + '>' + b.html.slice(j) })
    requestAnimationFrame(() => {
      v.focus()
      v.setSelectionRange(i + start.length, i + start.length + part.length)
    })
  }
  const count = b.html
    .replace(/<[^>]*>/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  const form = (
    <div className="writer pad">
      <div className="line">
        {Object.entries({
          p: 'Paragraph',
          h2: 'H2',
          h3: 'H3',
          strong: 'Bold',
          em: 'Italic',
          blockquote: 'Quote',
          a: 'Link',
          ul: 'List',
          li: 'Item',
        }).map(([tag, label]) => (
          <button key={tag} onClick={() => wrap(tag)}>
            {label}
          </button>
        ))}
      </div>
      <textarea
        ref={ref}
        aria-label="Article content"
        rows={wide ? 17 : 10}
        value={b.html}
        maxLength={100000}
        onChange={(e) => set({ ...b, html: e.target.value })}
      />
      <small>
        {count} words · {Math.max(1, Math.ceil(count / 200))} min read · Select text to add HTML formatting.
      </small>
      <div className="line">
        <button onClick={() => W(!wide)}>{wide ? 'Back to layout' : 'Expand editor'}</button>
        <button
          onClick={() => {
            if (!b.html.trim().replace('<p></p>', '') || confirm('Append a new paragraph?'))
              set({ ...b, html: b.html + '<p></p>' })
          }}
        >
          + Paragraph
        </button>
      </div>
    </div>
  )
  return wide ? (
    <Modal wide title="Write content" close={() => W(false)}>
      {form}
    </Modal>
  ) : (
    form
  )
}
function Block({ b, set }: any) {
  const [tab, T] = useState('Content')
  const design = b.design || {},
    put = (k: string) => (x: any) => set({ ...b, [k]: x }),
    style = (k: string) => (x: any) => put('design')({ ...design, [k]: x })
  return (
    <>
      <div className="tabs">
        {['Content', 'Design', 'Layout'].map((x) => (
          <button key={x} className={x === tab ? 'on' : ''} onClick={() => T(x)}>
            {x}
          </button>
        ))}
      </div>
      {tab === 'Content' ? (
        <>
          <Text label={b.type === 'original' ? 'Section label' : 'Heading'} v={b.title} set={put('title')} />
          {b.type === 'original' ? (
            <>
              <Fields name="fields" v={b.fields} set={put('fields')} />
              <Fields name="groups" v={b.groups} set={put('groups')} />
            </>
          ) : (
            <>
              {b.type === 'projects' ? (
                <p>Displays all published projects automatically.</p>
              ) : b.type === 'custom_html' ? (
                <Writer b={b} set={set} />
              ) : (
                <>
                  {b.items.map((item: any, i: number) => {
                    const change = (k: string) => (val: any) =>
                      put('items')(b.items.map((x: any, j: number) => (j === i ? { ...x, [k]: val } : x)))
                    return (
                      <div key={i} className="piece">
                        <Text
                          label={b.type === 'faq' ? 'Question' : 'Subheading'}
                          v={item.title}
                          set={change('title')}
                        />
                        <Text
                          label={b.type === 'faq' ? 'Answer' : 'Body'}
                          multi={5}
                          v={item.body}
                          set={change('body')}
                        />
                        {b.type !== 'faq' && (
                          <>
                            <ImageField label="Image" v={item.image} set={change('image')} />
                            <Text label="Button text" v={item.button} set={change('button')} />
                            <Text label="Button link" v={item.url} set={change('url')} />
                          </>
                        )}
                        <div className="line">
                          <button
                            disabled={!i}
                            title="Move up"
                            onClick={() => put('items')(reorder(b.items, i, i - 1))}
                          >
                            <ArrowUp />
                          </button>
                          <button
                            title="Duplicate item"
                            onClick={() => put('items')([...b.items, { ...item }])}
                          >
                            <Copy />
                          </button>
                          <button
                            title="Remove item"
                            onClick={() => put('items')(b.items.filter((_: any, j: number) => j !== i))}
                          >
                            <Trash2 />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                  {b.type === 'about' && (
                    <details>
                      <summary>Table, comparison or example chart</summary>
                      <Select
                        label="Visual"
                        v={b.visual || ''}
                        set={put('visual')}
                        options={{
                          '': 'None',
                          table: 'Two-column table',
                          compare: 'Before and after',
                          chart: 'Sample chart',
                        }}
                      />
                      {b.visual && (
                        <Text
                          label="Content"
                          multi={7}
                          v={b.rows}
                          set={put('rows')}
                          hint={
                            b.visual === 'table'
                              ? 'Use one row per line. Separate the two columns with | and start with headers.'
                              : b.visual === 'compare'
                                ? 'Use three lines for the original text, revised text and caption.'
                                : 'First line is Title | Series A | Series B. Add rows like Earlier | 150 | 20.'
                          }
                        />
                      )}
                    </details>
                  )}
                  <button onClick={() => put('items')([...b.items, { ...blankItem }])}>
                    <Plus />
                    Add item
                  </button>
                </>
              )}
            </>
          )}
        </>
      ) : tab === 'Design' ? (
        <>
          <Select
            label="Theme"
            v={b.theme}
            set={put('theme')}
            options={{ default: 'Default', dark: 'Dark', light: 'Light', accent: 'Accent' }}
          />
          <Text label="Background" type="color" v={design.bg || '#ffffff'} set={style('bg')} />
          <Text label="Text color" type="color" v={design.text || '#162d26'} set={style('text')} />
          <Select
            label="Alignment"
            v={design.align || ''}
            set={(x: string) => style('align')(x || undefined)}
            options={{ '': 'Inherit', left: 'Left', center: 'Center', right: 'Right' }}
          />
          <button onClick={() => set({ ...b, theme: 'default', design: {} })}>Reset design & layout</button>
        </>
      ) : (
        <>
          <Check label="Visible" v={b.visible} set={put('visible')} />
          <Check label="Hide on phones" v={design.hideMobile} set={style('hideMobile')} />
          <Check label="Hide on desktop" v={design.hideDesktop} set={style('hideDesktop')} />
          <Text
            label="Vertical padding · px"
            type="number"
            min={0}
            max={180}
            v={design.space}
            set={style('space')}
          />
          {b.type !== 'original' && (
            <Text
              label="Columns · 1–4"
              type="number"
              min={1}
              max={4}
              v={design.columns || 1}
              set={style('columns')}
            />
          )}
        </>
      )}
    </>
  )
}
function Canvas({ doc, index, select, device }: any) {
  const frame = useRef<HTMLIFrameElement>(null),
    [html, H] = useState(''),
    [error, E] = useState('')
  const focus = () => frame.current?.contentWindow?.postMessage({ focusBlock: index }, '*')
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      try {
        const result = await api('document', { ...doc, intent: 'preview' })
        if (active) {
          H(result.html)
          E('')
        }
      } catch (e: any) {
        if (active) E(e.message)
      }
    }, 480)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [doc])
  useEffect(() => {
    focus()
  }, [index])
  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow && Number.isInteger(e.data?.selectBlock))
        select(e.data.selectBlock)
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [select])
  return (
    <div className="canvas">
      {error && <p className="notice">{error}</p>}
      {!html && !error && <p>Preparing page…</p>}
      <iframe
        ref={frame}
        title="Page canvas"
        sandbox="allow-scripts"
        srcDoc={html}
        style={{ width: device }}
        onLoad={focus}
      />
    </div>
  )
}
export default function Builder({ initial, close, back }: any) {
  const { ws, admin, run, busy, notify, refresh } = useUI()
  const [doc, D] = useState(initial),
    [index, I] = useState(-1),
    [mode, M] = useState('Page'),
    [device, V] = useState('100%'),
    [full, F] = useState(false),
    [modal, A] = useState(initial.revisions ? 'history' : ''),
    [dirty, U] = useState(false),
    [history, H] = useState<any[]>(initial.revisions || []),
    [panel, P] = useState(initial.page.format === 'post' ? 'fields' : 'layers')
  const undo = useRef<any[]>([]),
    redo = useRef<any[]>([]),
    drag = useRef(-1)
  const { page: d, blocks: list, live } = doc,
    b = list[index],
    home = live?.slug === '',
    published = live?.status === 'PUBLISHED',
    locked = !admin && published
  const change = (v: any) => {
    undo.current = [...undo.current.slice(-39), doc]
    redo.current = []
    D(v)
    U(true)
  }
  const set = (page: any) => change({ ...doc, page })
  const bind = (k: string) => ({ v: d[k], set: (x: any) => set({ ...d, [k]: x }) })
  const topic = d.topic || (format(d) === 'case' ? category(d) : '')
  const categoryField = (
    <Select
      label="Category"
      v={topic}
      set={bind('topic').set}
      options={{
        '': 'Select a category',
        ...Object.fromEntries(
          ws.categories
            .filter((c: any) => !c.data.archived && c.data.title.length <= 60)
            .map((c: any) => [c.data.title, c.data.title]),
        ),
        ...(topic ? { [topic]: topic } : {}),
      }}
    />
  )
  const select = (i: number) => {
    I(i)
    M(i < 0 ? 'Page' : 'Section')
    P('fields')
  }
  const update = (next: any[], i = index) => {
    change({ ...doc, blocks: next })
    I(i)
  }
  const move = (i: number, j: number) => {
    if (i !== j && j >= 0 && j < list.length) update(reorder(list, i, j), j)
  }
  const step = (a: any, b: any) => {
    if (a.current.length) {
      b.current.push(doc)
      D(a.current.pop())
      U(true)
      select(-1)
    }
  }
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', before)
    return () => window.removeEventListener('beforeunload', before)
  }, [dirty])
  function save(intent: string) {
    if (
      intent === 'publish' &&
      d.format === 'post' &&
      !list.some(
        (x: any) =>
          x.visible &&
          (x.html.replace(/<[^>]*>/g, '').trim() || x.items.some((a: any) => a.body || a.image) || x.rows),
      )
    )
      return notify('Add article content before publishing.')
    if (!d.title.trim() || (!home && !d.slug)) return notify('Enter a page title and URL in Page settings.')
    if (d.slug.endsWith('/') || d.slug.includes('//'))
      return notify('Remove empty parts of the URL path, including a trailing slash.')
    if (
      intent === 'publish' &&
      !confirm(
        (Date.parse(d.publishAt) > Date.now() ? 'Schedule' : 'Publish') +
          ' these changes to /' +
          d.slug +
          '?',
      )
    )
      return
    if (intent === 'unpublish' && !confirm('Take this page offline and keep these changes as a draft?'))
      return
    if (intent === 'discard' && !confirm('Remove the private draft and reopen the live version?')) return
    run(async () => {
      await api('document', { ...doc, intent })
      const next = await api('document?id=' + doc.id)
      D(next)
      U(false)
      undo.current = []
      redo.current = []
      if (intent === 'discard') select(-1)
      await refresh()
      notify(
        intent === 'draft'
          ? 'Private draft saved'
          : intent === 'discard'
            ? 'Draft discarded'
            : intent === 'unpublish'
              ? 'Page unpublished'
              : status(next.live) === 'Scheduled'
                ? 'Publication scheduled'
                : 'Page published',
      )
    })
  }
  const restore = (row: any) => {
    const { snapshot, working, ...page } = row.data
    const pick = working || { page, blocks: snapshot || list }
    change({ ...doc, ...pick })
    select(-1)
    A('')
    notify('Revision loaded. Review it before saving.')
  }
  const top = (m: string) => {
    I(-1)
    M(m)
    P('fields')
  }
  return (
    <div inert={busy} className={'builder ' + (full ? 'full' : '') + ' show-' + panel}>
      <div className="buildbar">
        <button
          title="Back to pages"
          onClick={() => {
            if (!dirty || confirm('Discard unsaved changes?')) close()
          }}
        >
          <ArrowLeft />
        </button>
        <div className="docname">
          <b>{d.title || 'Untitled'}</b>
          <small>
            {dirty
              ? 'Unsaved changes'
              : !live
                ? 'New draft'
                : ws.pages.find((r: any) => r.id === doc.id)?.hasDraft
                  ? 'Private edits'
                  : status(live)}
          </small>
        </div>
        <div className="line tools">
          <button title="Undo" disabled={!undo.current.length} onClick={() => step(undo, redo)}>
            <Undo2 />
          </button>
          <button title="Redo" disabled={!redo.current.length} onClick={() => step(redo, undo)}>
            <Redo2 />
          </button>
          {admin && doc.version && (
            <button
              title="Page revisions"
              onClick={() =>
                run(async () => {
                  H(await api('history?id=' + doc.id))
                  A('history')
                })
              }
            >
              <FileClock />
              {d.format === 'post' ? 'Revisions' : ''}
            </button>
          )}
        </div>
        <div className="line devices">
          {[
            ['100%', Monitor],
            ['768px', Tablet],
            ['390px', Smartphone],
          ].map(([w, Icon]: any) => (
            <button
              title={'Preview ' + w}
              className={device === w ? 'on' : ''}
              key={w}
              onClick={() => {
                V(w)
                P('canvas')
              }}
            >
              <Icon />
            </button>
          ))}
        </div>
        <button title="Toggle preview" onClick={() => F(!full)}>
          {full ? <Minimize2 /> : <Maximize2 />}Preview
        </button>
        {!locked && (
          <button disabled={busy} onClick={() => save('draft')}>
            <Save />
            Save draft
          </button>
        )}
        {admin && (
          <button className="primary" disabled={busy} onClick={() => save('publish')}>
            {Date.parse(d.publishAt) > Date.now() ? 'Schedule' : published ? 'Publish changes' : 'Publish'}
          </button>
        )}
      </div>
      <div className="mobile-tabs tabs">
        <button onClick={() => P('layers')}>Structure</button>
        <button onClick={() => P('canvas')}>Canvas</button>
        <button onClick={() => P('fields')}>Settings</button>
      </div>
      <div className="buildgrid">
        <div className="layers">
          <div className="line">
            <Layers />
            <b>Page structure</b>
          </div>
          <div className="tabs">
            {['Page', 'SEO'].map((m) => (
              <button key={m} className={mode === m ? 'on' : ''} onClick={() => top(m)}>
                {m}
              </button>
            ))}
          </div>
          {list.map((x: any, i: number) => (
            <div
              key={i}
              draggable
              onDragStart={() => (drag.current = i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => move(drag.current, i)}
              className={'layer ' + (index === i ? 'on' : '')}
            >
              <button onClick={() => select(i)}>
                <GripVertical />
                <span>{x.title || blocks[x.type]}</span>
              </button>
              <button
                title={x.visible ? 'Hide section' : 'Show section'}
                onClick={() =>
                  update(
                    list.map((v: any, j: number) => (j === i ? { ...x, visible: !x.visible } : v)),
                    i,
                  )
                }
              >
                {x.visible ? <Eye /> : <EyeOff />}
              </button>
            </div>
          ))}
          <button className="addblock" onClick={() => A('add')}>
            <Plus />
            Add section
          </button>
          <small>Drag to reorder or use the move buttons. Click the canvas to edit a section.</small>
        </div>
        <Canvas doc={doc} index={index} select={select} device={device} />
        <div className="inspector">
          <div className="line">
            <SlidersHorizontal />
            <b>{b ? blocks[b.type] : mode + ' settings'}</b>
          </div>
          {locked && <p className="notice">An administrator can edit published pages.</p>}
          {b ? (
            <>
              <div className="line tools">
                <button title="Move up" disabled={!index} onClick={() => move(index, index - 1)}>
                  <ArrowUp />
                </button>
                <button
                  title="Move down"
                  disabled={index === list.length - 1}
                  onClick={() => move(index, index + 1)}
                >
                  <ArrowDown />
                </button>
                <button
                  title="Duplicate section"
                  onClick={() =>
                    update(
                      [...list.slice(0, index + 1), structuredClone(b), ...list.slice(index + 1)],
                      index + 1,
                    )
                  }
                >
                  <Copy />
                </button>
                <button
                  title="Delete section"
                  onClick={() => {
                    if (confirm('Remove this section?')) {
                      update(
                        list.filter((_: any, i: number) => i !== index),
                        -1,
                      )
                      top('Page')
                    }
                  }}
                >
                  <Trash2 />
                </button>
              </div>
              <Block
                key={index}
                b={b}
                set={(x: any) => update(list.map((v: any, i: number) => (i === index ? x : v)))}
              />
            </>
          ) : mode === 'SEO' ? (
            <>
              <Seo d={d} set={set} />
              <Text label="Target keywords · internal notes" {...bind('keywords')} />
            </>
          ) : (
            <>
              <Text
                label="Page title"
                v={d.title}
                set={(title: string) =>
                  set({
                    ...d,
                    title,
                    ...(!doc.version &&
                    (!d.slug ||
                      d.slug ===
                        (d.format === 'post' ? 'blog/' : d.format === 'case' ? 'case-study/' : '') +
                          slugify(d.title))
                      ? {
                          slug:
                            (d.format === 'post' ? 'blog/' : d.format === 'case' ? 'case-study/' : '') +
                            slugify(title),
                        }
                      : {}),
                  })
                }
              />
              <Text
                label={d.format === 'post' ? 'URL slug' : 'URL path'}
                disabled={home}
                placeholder={home ? '/' : 'my-page'}
                v={d.slug}
                hint={'/' + d.slug}
                set={(v: string) => {
                  const slug = v
                    .replace(/^\/+/, '')
                    .toLowerCase()
                    .replace(/[^a-z0-9/]+/g, '-')
                  set({ ...d, slug, seo: { ...d.seo, canonical: '' } })
                }}
              />
              <Check
                label="Search indexing enabled"
                v={!/noindex/i.test(d.seo.robots)}
                set={(on: boolean) => set({ ...d, seo: { ...d.seo, robots: robots(d.seo.robots, on) } })}
              />
              {d.format === 'post' && (
                <>
                  <button className="primary" onClick={() => select(0)} disabled={!list.length}>
                    Write post content
                  </button>
                  <small>
                    Use Add section for new text, images, charts or FAQs. Open SEO to check the search
                    preview.
                  </small>
                </>
              )}
              {d.format === 'post' && (
                <button
                  onClick={() =>
                    set({ ...d, slug: 'blog/' + slugify(d.title), seo: { ...d.seo, canonical: '' } })
                  }
                >
                  Generate slug from title
                </button>
              )}
              <Select
                label="Content type"
                v={format(d)}
                set={bind('format').set}
                options={{
                  page: 'Page',
                  service: 'Service',
                  post: 'Blog post',
                  case: 'Case study',
                  blog: 'Blog index',
                }}
              />
              {d.format === 'post' && (
                <>
                  <ImageField label="Article hero (defaults to featured image)" {...bind('heroImage')} />
                  <Text label="Quick answer" multi {...bind('quickAnswer')} />
                  <Text
                    label="Reader checklist"
                    multi={5}
                    hint="One task per line. Leave empty to hide."
                    {...bind('checklist')}
                  />
                  {categoryField}
                  <Text
                    label="Additional tags"
                    maxLength={300}
                    hint="Separate with commas. Each tag adds the article to a topic filter."
                    {...bind('tags')}
                  />
                  <Text label="Article type" maxLength={48} placeholder="Guide" {...bind('noteType')} />
                  <Check label="Feature in editor’s picks" {...bind('featured')} v={!!d.featured} />
                  <Text
                    type="number"
                    label="Reading time in minutes"
                    hint="Use 0 to estimate from the article at 200 words per minute."
                    min={0}
                    max={999}
                    {...bind('readMinutes')}
                    v={d.readMinutes || 0}
                  />
                  <Text
                    label="Editor’s order"
                    type="number"
                    hint="Lower numbers appear first."
                    {...bind('order')}
                  />
                  <Select
                    label="Author profile"
                    options={{
                      '': 'Default or custom byline',
                      ...Object.fromEntries(ws.authors.map((a: any) => [a.id, a.name])),
                    }}
                    v={d.authorId || ''}
                    set={(id: string) =>
                      set({
                        ...d,
                        authorId: id || undefined,
                        author: ws.authors.find((a: any) => a.id === id)?.name || 'Siam Samin',
                      })
                    }
                  />
                  {!d.authorId && <Text label="Author" {...bind('author')} />}
                  <Text label="Excerpt" multi {...bind('excerpt')} />
                </>
              )}
              {format(d) === 'case' && (
                <>
                  {categoryField}
                  <Text label="Project summary" multi {...bind('excerpt')} />
                  <Text
                    label="Tags · services and industry"
                    hint="Separate tags with commas."
                    {...bind('tags')}
                    maxLength={300}
                  />
                </>
              )}
              {['case', 'post'].includes(format(d)) && (
                <details>
                  <summary>Search preview & metadata</summary>
                  <Seo d={d} set={set} />
                </details>
              )}
              {!d.template && <ImageField label="Featured image" {...bind('cover')} />}
              {d.format === 'blog' && <Text label="Intro under headline" multi {...bind('excerpt')} />}
              {(!published || status(live) === 'Scheduled' || d.format === 'post') && (
                <>
                  <Schedule v={d.publishAt} set={bind('publishAt').set} />
                  {d.format === 'post' && (
                    <small>
                      Dates on the blog use Bangladesh time.{' '}
                      {published ? 'Choose a past date to correct a published post.' : ''}
                    </small>
                  )}
                </>
              )}
              {d.template && (
                <>
                  <details>
                    <summary>Page text, header & footer</summary>
                    <Fields name="fields" v={d.fields} set={bind('fields').set} />
                  </details>
                  <details>
                    <summary>Interactive collections</summary>
                    <Fields name="collections" v={d.collections} set={bind('collections').set} />
                  </details>
                </>
              )}
              {published && admin && (
                <>
                  <button
                    onClick={() => save('discard')}
                    disabled={!ws.pages.find((r: any) => r.id === doc.id)?.hasDraft}
                  >
                    Discard saved draft
                  </button>
                  {!home && (
                    <button className="danger" onClick={() => save('unpublish')}>
                      Unpublish
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
      {modal && (
        <Modal title={modal === 'history' ? 'Restore a page revision' : 'Add a section'} close={() => A('')}>
          <div className="pad">
            {modal === 'history' ? (
              <>
                <p>
                  Restore a saved version into the editor. Older records without a layout keep the current
                  sections.
                </p>
                {!history.length && <p>No previous versions yet.</p>}
                {history.map((r) => (
                  <button className="revision" key={r.id} onClick={() => restore(r)}>
                    Version {r.version} · {fmt(r.created_at)} ·{' '}
                    {r.data.working ? 'Draft' : r.data.snapshot ? 'Full page' : 'Page details'}
                  </button>
                ))}
              </>
            ) : (
              <div className="thumbs">
                {sections.map(([key, n]: any) => (
                  <button
                    key={key}
                    onClick={() => {
                      const next = {
                        ...blank('sections', doc.id),
                        type: key,
                        title: n,
                        html: key === 'custom_html' ? '<p>Write here</p>' : '',
                      }
                      update([...list, next], list.length)
                      select(list.length)
                      A('')
                    }}
                  >
                    <Plus />
                    {n}
                  </button>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  )
}
