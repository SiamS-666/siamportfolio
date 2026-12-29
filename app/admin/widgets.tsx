import { useState, useEffect, useRef, createContext, useContext } from 'react'
import { ArrowUp, ArrowDown, Copy, Trash2, Plus, X, ImagePlus, ChevronDown } from 'lucide-react'
import { blankItem } from '../../lib/model'
export const UI = createContext<any>(null)
export const useUI = () => useContext(UI)
export const nice = (v: string) =>
  v
    .replaceAll('_', ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (s) => s.toUpperCase())
export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9/]+/g, '-')
    .replace(/^-|-$/g, '')
export const fmt = (v: any) =>
  v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
export function robots(value: string, on: boolean) {
  const extra = value
    .split(',')
    .map((s) => s.trim())
    .filter((x) => x && !/^(index|noindex|all|none)$/i.test(x))
  return [on ? 'index' : 'noindex', ...(extra.length ? extra : ['follow'])].join(',')
}
export const status = (d: any) =>
  d.archived || d.status === 'ARCHIVED'
    ? 'Archived'
    : d.status === 'PUBLISHED'
      ? Date.parse(d.publishAt) > Date.now()
        ? 'Scheduled'
        : 'Published'
      : 'Draft'
export const format = (d: any) =>
  d.format ||
  (d.slug.startsWith('case-study/')
    ? 'case'
    : d.slug === 'services' || d.slug === 'answer-engine-optimization-aeo'
      ? 'service'
      : 'page')
export const imagePath = (v: string) => (/^[a-f0-9-]{36}$/i.test(v) ? '/media/' + v : v)
export const blocks: any = {
  hero: 'Hero',
  about: 'Text & image',
  services: 'Service cards',
  faq: 'FAQ',
  cta: 'Call to action',
  testimonials: 'Testimonials',
  metrics: 'Metrics',
  projects: 'Project list',
  experience: 'Experience',
  custom_html: 'Rich text',
  original: 'Original section',
}
export function reorder(a: any[], i: number, j: number) {
  const out = [...a]
  out.splice(j, 0, ...out.splice(i, 1))
  return out
}
export function download(v: any, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(v, null, 2)], { type: 'application/json' }))
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
export async function api(path: string, b?: any) {
  const form = b instanceof FormData
  const res = await fetch('/api/cms/' + path, {
    cache: 'no-store',
    method: b ? 'POST' : 'GET',
    headers: { 'X-CMS': '1', ...(!form ? { 'Content-Type': 'application/json' } : {}) },
    body: b ? (form ? b : JSON.stringify(b)) : undefined,
  })
  if (res.status === 401)
    throw Object.assign(Error('Session ended. Sign in again in another tab, then retry.'), { auth: true })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data)
    throw Error(data?.error || 'The site did not respond. Check the connection and try again.')
  return data
}
export function Modal({ title, close, children, wide = false }: any) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const n = ref.current!
    n.showModal()
    return () => n.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      className={wide ? 'wide' : ''}
    >
      <div className="modalbar">
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  )
}
export function Text({ label, v, set, multi = false, hint, ...props }: any) {
  return (
    <label className="control">
      <span>{label}</span>
      {multi ? (
        <textarea
          rows={multi === true ? 3 : multi}
          value={v ?? ''}
          onChange={(e) => set(e.target.value)}
          {...props}
        />
      ) : (
        <input
          value={v ?? ''}
          onChange={(e) =>
            set(['range', 'number'].includes(props.type) ? Number(e.target.value) : e.target.value)
          }
          {...props}
        />
      )}
      {hint && <small>{hint}</small>}
    </label>
  )
}
export function Select({ label, v, set, options }: any) {
  return (
    <label className="control">
      <span>{label}</span>
      <select value={v ?? ''} onChange={(e) => set(e.target.value)}>
        {Object.entries(options).map(([key, name]) => (
          <option key={key} value={key}>
            {String(name)}
          </option>
        ))}
      </select>
    </label>
  )
}
export function Check({ label, v, set }: any) {
  return (
    <label className="check">
      <input type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  )
}
export function ImageField({ label, v, set, path = false }: any) {
  const { ws, upload, run } = useUI(),
    [open, O] = useState(false),
    [q, Q] = useState('')
  const pick = (id: string) => {
    set(path ? '/media/' + id : id)
    O(false)
  }
  return (
    <div className="picker">
      <Text label={label} v={v} set={set} />
      <div className="line">
        {v && <img width="48" height="48" alt="" src={imagePath(v)} />}
        <button onClick={() => O(true)}>
          <ImagePlus />
          Choose image
        </button>
        {v && <button onClick={() => set('')}>Clear</button>}
      </div>
      {open && (
        <Modal close={() => O(false)} title="Choose an image">
          <div className="pad">
            <input
              placeholder="Find an image"
              aria-label="Find an image"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            <label className="file">
              Upload new image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/avif"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) run(async () => pick((await upload(f)).id))
                }}
              />
            </label>
            <div className="thumbs">
              {ws.media
                .filter(
                  (r: any) =>
                    r.data.mime === 'image/webp' &&
                    !r.data.archived &&
                    r.data.title.toLowerCase().includes(q.toLowerCase()),
                )
                .map((r: any) => (
                  <button key={r.id} onClick={() => pick(r.id)}>
                    <img src={'/media/' + r.id} alt={r.data.alt} />
                    {r.data.title}
                  </button>
                ))}
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
const defaults: any = {
  items: { ...blankItem, button: '' },
  faq: { question: '', answer: '' },
  nav: { label: '', url: '', children: [] },
  footer: { label: '', links: [] },
  links: { label: '', url: '' },
  children: { label: '', url: '' },
  social: { label: '', url: '' },
}
export function Fields({ v, set, name = '', scope = '', base }: any) {
  const { ws } = useUI(),
    [q, Q] = useState('')
  if (
    [
      'slot',
      'key',
      'createdAt',
      'mime',
      'size',
      'width',
      'height',
      'source',
      'template',
      'page',
      'pageId',
    ].includes(name)
  )
    return null
  const field = /^(\d+) (\S+) (\S+)$/.exec(name)
  const label = field
    ? ((
        {
          href: 'Link address',
          src: 'Image',
          alt: 'Alternative text',
          'aria-label': 'Accessible label',
          placeholder: 'Field hint',
          'data-project': 'Project type',
          title: 'Tooltip',
        } as any
      )[field[3]] ||
        (
          {
            h1: 'Main heading',
            h2: 'Heading',
            h3: 'Subheading',
            button: 'Button text',
            a: 'Link text',
            p: 'Paragraph',
          } as any
        )[field[2]] ||
        'Text') +
      ' · ' +
      field[1]
    : nice(name) || 'Value'
  if (Array.isArray(v))
    return (
      <div className="repeat">
        {v.map((item, i) => {
          const update = (x: any) => set(v.map((a, j) => (i === j ? x : a)))
          const title =
            item.label ||
            item.title ||
            item.question ||
            item.name ||
            (item.fields && Object.values(item.fields)[0]) ||
            'Item ' + (i + 1)
          return (
            <details key={i}>
              <summary>
                {i + 1}. {String(title).slice(0, 65)}
              </summary>
              {name === 'gallery' ? (
                <ImageField v={item} label="Gallery image" set={update} />
              ) : name === 'categories' ? (
                <Select
                  v={item}
                  label="Category"
                  set={update}
                  options={{
                    '': 'Choose…',
                    ...Object.fromEntries(ws.categories.map((r: any) => [r.id, r.data.title])),
                  }}
                />
              ) : (
                <Fields v={item} set={update} scope={name} />
              )}
              <div className="line">
                <button title="Move up" disabled={!i} onClick={() => set(reorder(v, i, i - 1))}>
                  <ArrowUp />
                </button>
                <button
                  title="Move down"
                  disabled={i === v.length - 1}
                  onClick={() => set(reorder(v, i, i + 1))}
                >
                  <ArrowDown />
                </button>
                <button title="Duplicate" onClick={() => set([...v, structuredClone(item)])}>
                  <Copy />
                </button>
                <button className="danger" title="Remove" onClick={() => set(v.filter((_, j) => j !== i))}>
                  <Trash2 /> Remove
                </button>
              </div>
            </details>
          )
        })}
        <button onClick={() => set([...v, structuredClone(defaults[name] ?? v.at(-1) ?? '')])}>
          <Plus />
          Add{' '}
          {(
            {
              nav: 'menu item',
              children: 'submenu item',
              links: 'link',
              footer: 'column',
              social: 'social link',
              items: 'item',
              faq: 'question',
            } as any
          )[name] || 'item'}
        </button>
      </div>
    )
  if (name === 'schema' || v === null)
    return (
      <Text
        label="Structured data · JSON-LD"
        key={JSON.stringify(v)}
        multi={8}
        defaultValue={JSON.stringify(v, null, 2)}
        value={undefined}
        onChange={() => {}}
        onBlur={(e: any) => {
          try {
            set(JSON.parse(e.target.value || 'null'))
          } catch {
            alert('Invalid JSON. Previous structured data retained.')
          }
        }}
      />
    )
  if (typeof v === 'object') {
    const links = ['nav', 'children', 'links', 'social'].includes(scope)
    return (
      <>
        {links && (
          <Select
            label="Link to"
            v={v.pageId || ''}
            options={{
              '': 'Custom address',
              ...Object.fromEntries(
                [...ws.pages, ...ws.projects]
                  .filter((r: any) => !r.data.archived)
                  .map((r: any) => [r.id, '/' + r.data.slug + ' · ' + r.data.title]),
              ),
            }}
            set={(id: string) => {
              const r = [...ws.pages, ...ws.projects].find((x: any) => x.id === id)
              set({
                ...v,
                pageId: id || undefined,
                url: r ? '/' + r.data.slug : '',
                label: v.label || r?.data.title || '',
              })
            }}
          />
        )}
        {name === 'fields' && Object.keys(v).length > 8 && (
          <input
            type="search"
            value={q}
            placeholder="Find text or links"
            onChange={(e) => Q(e.target.value)}
          />
        )}
        {Object.entries(v)
          .filter(
            ([k, x]) =>
              !(k === 'url' && v.pageId) &&
              (!q || (k + ' ' + String(x)).toLowerCase().includes(q.toLowerCase())),
          )
          .map(([k, x]: any) => {
            const update = (val: any) => set({ ...v, [k]: val })
            const input = <Fields key={k} name={k} v={x} set={update} scope={name} />
            return typeof x === 'object' || k === 'fields' ? (
              <details key={k}>
                <summary>
                  {k === 'fields' ? 'Text, links & labels' : k === 'children' ? 'Submenu' : nice(k)}{' '}
                  {Array.isArray(x) ? '(' + x.length + ')' : ''}
                </summary>
                {input}
              </details>
            ) : (
              input
            )
          })}
      </>
    )
  }
  if (typeof v === 'boolean') return <Check label={label} v={v} set={set} />
  if (['image', 'logo', 'favicon', 'cover'].includes(name) || name.endsWith(' src'))
    return <ImageField label={label} path={name.endsWith(' src')} v={v} set={set} />
  if (name === 'status')
    return (
      <Select
        v={v}
        label="Visibility"
        set={set}
        options={{ DRAFT: 'Draft', PUBLISHED: 'Published', ARCHIVED: 'Archived' }}
      />
    )
  if (name === 'publishAt') return <Schedule v={v} set={set} />
  return (
    <Text
      label={label}
      v={v}
      set={set}
      type={typeof v === 'number' ? 'number' : 'text'}
      step="any"
      multi={
        typeof v === 'string' &&
        (field?.[2] === 'p' || ['body', 'description', 'message', 'answer', 'notes'].includes(name))
      }
    />
  )
}
export function Schedule({ v, set }: any) {
  const d = new Date(v)
  return (
    <Text
      label="Publish at · local time"
      type="datetime-local"
      v={v ? new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}
      set={(x: string) => set(x ? new Date(x).toISOString() : '')}
      hint="Leave empty to publish immediately."
    />
  )
}
export function Seo({ d, set }: any) {
  const { ws } = useUI(),
    s = d.seo,
    bind = (k: string) => ({ v: s[k], set: (val: any) => set({ ...d, seo: { ...s, [k]: val } }) })
  return (
    <>
      <div className="serp">
        <small>siamsamin.com / {d.slug}</small>
        <strong>{s.title || d.title}</strong>
        <p>{s.description || 'Add a short search description.'}</p>
      </div>
      {!ws.indexable && (
        <p className="notice">Search indexing is disabled on the host. Page settings apply after launch.</p>
      )}
      <Text label="SEO title" {...bind('title')} hint={s.title.length + ' characters'} />
      <Text
        label="Meta description"
        multi
        {...bind('description')}
        hint={s.description.length + ' characters'}
      />
      <Text label="Canonical URL" placeholder="Automatic" {...bind('canonical')} />
      <Text label="Robots directive" {...bind('robots')} />
      <Check
        label="Search indexing enabled"
        v={!s.robots.includes('noindex')}
        set={(x: boolean) => bind('robots').set(robots(s.robots, x))}
      />
      <ImageField label="Social image" {...bind('image')} />
      <details>
        <summary>Answers, author & schema</summary>
        {['answer', 'person', 'location', 'faq', 'schema'].map((k) => (
          <Fields name={k} key={k} {...bind(k)} />
        ))}
      </details>
    </>
  )
}
