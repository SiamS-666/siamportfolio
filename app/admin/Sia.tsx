'use client'

import { useState, useEffect } from 'react'
import {
  Archive,
  ArrowLeft,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Download,
  Mail,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserRound,
  Send,
  Settings2,
} from 'lucide-react'
import { api, download, Modal, Text, Select, Check, useUI } from './widgets'
import './sia.css'

type Thread = {
  id: string
  created: string
  updated: string
  path: string
  lead?: { name: string; email: string; whatsapp?: string; website: string; interest?: string; social?: string; noSite?: boolean; extra?: string }
  messages: { role: 'assistant' | 'user'; content: string; at: string }[]
  summary: string
  service: string
  priority: string
  stage: string
  followUp: string
  read: boolean
  archived: boolean
  notes: string
  provider: string
  mail: string
}
const stages = ['New', 'Contacted', 'Qualified', 'Won', 'Closed']
const options = (values: string[]) => Object.fromEntries(values.map((s) => [s, s]))
const time = (s: string) =>
  s
    ? new Date(s).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
    : ''
function web(s?: string) {
  if (!s) return ''
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s)
    return ['https:', 'http:'].includes(u.protocol) && u.hostname.includes('.') && !u.username && !u.password
      ? u.href
      : ''
  } catch {
    return ''
  }
}
const nameOf = (r: Thread) => r.lead?.name || 'Visitor ' + r.id.slice(0, 6)
const stateOf = (r: Thread) => ({
  read: !!r.read,
  stage: r.stage || 'New',
  notes: r.notes || '',
  followUp: r.followUp || '',
  archived: !!r.archived,
})

export default function Sia({ view }: { view: string }) {
  return <Workspace key={view} view={view} />
}
function Workspace({ view }: { view: string }) {
  const [data, setData] = useState<any>(null),
    [error, setError] = useState('')
  const { busy, run, notify } = useUI()
  const load = () =>
    api('sia').then((v) => {
      setData(v)
      setError('')
    })
  useEffect(() => {
    let active = true
    api('sia')
      .then((v) => {
        if (active) setData(v)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [])
  if (!data)
    return (
      <section className="pad">
        <h2>{view}</h2>
        <p>{error || 'Opening Sia…'}</p>
        {error && (
          <button disabled={busy} onClick={() => run(load)}>
            Retry
          </button>
        )}
      </section>
    )
  const send = (body: any, done?: () => void, notice?: string) =>
    run(async () => {
      const result = await api('sia', body)
      if (result.ok === false) throw Error('The operation could not be completed.')
      await load()
      done?.()
      if (notice) notify(notice)
    })
  return (
    <div className="siaPanel">
      {view === 'Conversations' ? (
        <Inbox data={data} send={send} load={load} />
      ) : (
        <Configuration view={view} data={data} send={send} />
      )}
    </div>
  )
}

function Inbox({ data, send, load }: any) {
  const { busy, run, setDirty, go } = useUI()
  const [filter, setFilter] = useState('Inbox'),
    [priority, P] = useState(''),
    [query, Q] = useState(''),
    [id, I] = useState(''),
    [confirming, ask] = useState(false)
  const [draft, D] = useState<ReturnType<typeof stateOf> | null>(null)
  const all: Thread[] = data.threads
  const selected = all.find((r) => r.id === id)
  const match = (r: Thread, f: string) =>
    f === 'Archived'
      ? r.archived
      : !r.archived &&
        (f === 'Inbox' ||
          (f === 'Unread' && !r.read) ||
          (f === 'Follow-up' && !!r.followUp) ||
          (f === 'Leads' && !!r.lead) ||
          f === r.stage)
  const list = all.filter(
    (r) =>
      match(r, filter) &&
      (!priority || priority === r.priority) &&
      [
        nameOf(r),
        r.lead?.email, r.lead?.whatsapp,
        r.lead?.website,
        r.path,
        r.notes,
        r.service,
        r.summary,
        ...r.messages.map((m) => m.content),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  )
  const reset = () => {
    D(null)
    setDirty(false)
  }
  function update(r: Thread, changes: Partial<ReturnType<typeof stateOf>>, done?: () => void) {
    send({ action: 'update', id: r.id, ...stateOf(r), ...changes }, done)
  }
  function pick(r: Thread) {
    I(r.id)
    if (!r.read) update(r, { read: true })
  }
  useEffect(() => {
    const deepLink = new URLSearchParams(location.search).get('sia')
    const linked = all.find((r) => r.id === deepLink)
    if (linked) {
      if (linked.archived) setFilter('Archived')
      pick(linked)
    }
  }, [])
  const v = selected && (draft || stateOf(selected))
  const field = (key: 'notes' | 'stage' | 'followUp') => ({
    v: v?.[key],
    set: (s: string) => {
      if (v) {
        D({ ...v, [key]: s })
        setDirty(true)
      }
    },
  })
  const disabled = busy || !!draft
  const website = web(selected?.lead?.website)
  const filters = ['Inbox', 'Unread', 'Leads', 'Follow-up', ...stages, 'Archived']
  return (
    <>
      <div className="titlebar">
        <div>
          <h1>Conversations</h1>
          <p>
            {data.config.name} · {all.filter((r) => match(r, 'Unread')).length} unread · Bangladesh time
          </p>
        </div>
        <button disabled={disabled} onClick={() => run(load)}>
          <RefreshCw />
          Refresh
        </button>
        <button onClick={() => go('AI settings')}>
          <Settings2 />
          AI settings
        </button>
      </div>
      <section className="library">
        <div className="line sorting">
          <input
            type="search"
            aria-label="Search conversations"
            placeholder="Search visitors, services or messages…"
            value={query}
            onChange={(e) => Q(e.target.value)}
          />
          <select value={filter} aria-label="Conversation status" onChange={(e) => setFilter(e.target.value)}>
            {filters.map((f) => (
              <option key={f} value={f}>
                {f} ({all.filter((r) => match(r, f)).length})
              </option>
            ))}
          </select>
          <select aria-label="Lead priority" value={priority} onChange={(e) => P(e.target.value)}>
            <option value="">All priorities</option>
            {['High', 'Medium', 'Low'].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </div>
        <div className={'mailGrid ' + (selected ? 'reading' : '')}>
          <div className="mailList">
            {!list.length && (
              <div className="empty">
                <MessageCircle />
                <b>{all.length ? 'No matches' : 'No conversations yet'}</b>
                <p>
                  {all.length
                    ? 'Try another search or filter.'
                    : 'Chats will appear here when visitors start a conversation.'}
                </p>
              </div>
            )}
            {list.map((r) => (
              <button key={r.id} aria-pressed={id === r.id} disabled={disabled} onClick={() => pick(r)}>
                <span>
                  <b>
                    {!r.read ? '● ' : ''}
                    {nameOf(r)}
                  </b>
                  <small>{time(r.updated)}</small>
                </span>
                <small>{r.service || r.path}</small>
                <span>{r.messages.at(-1)?.content || r.lead?.email}</span>
                <small>
                  {r.stage} · {r.priority || 'Unrated'}
                  {r.followUp ? ' · ' + r.followUp : ''}
                </small>
              </button>
            ))}
          </div>
          <div className="mailDetail">
            {!selected || !v ? (
              <div className="empty siaEmpty">
                <span className="tile">
                  <UserRound />
                </span>
                <h2>Visitor details</h2>
                <p>Select a conversation to read the chat and plan your follow-up.</p>
              </div>
            ) : (
              <>
                <div className="line">
                  <button disabled={disabled} onClick={() => I('')}>
                    <ArrowLeft />
                    Inbox
                  </button>
                  <small>
                    <CalendarClock /> {time(selected.created)} · #{id.slice(0, 8)}
                  </small>
                </div>
                <div className="sender">
                  <h2>{nameOf(selected)}</h2>
                  {selected.lead?.email && (
                    <a href={'mailto:' + selected.lead.email}>
                      <Mail /> {selected.lead.email}
                    </a>
                  )}
                  {selected.lead?.whatsapp && <a target="_blank" rel="noopener noreferrer" href={'https://wa.me/'+selected.lead.whatsapp.slice(1)}>WhatsApp · {selected.lead.whatsapp} ↗</a>}
                  {selected.lead?.noSite && <small>No website yet</small>}
                  {selected.lead?.website && !website && <small>{selected.lead.website}</small>}
                  {selected.lead?.social && <small>Facebook / Instagram · {selected.lead.social}</small>}
                  {website && (
                    <a href={website} target="_blank" rel="noopener noreferrer">
                      {selected.lead?.website} ↗
                    </a>
                  )}
                  <small>
                    {selected.path} · {selected.service || 'General'} · {selected.priority || 'Unrated'}{' '}
                    priority
                  </small>
                </div>
                {selected.lead?.interest && <div className="siaSummary"><b>Goal / service</b><div>{selected.lead.interest}</div>{selected.lead.extra&&<><b>Additional message</b><div>{selected.lead.extra}</div></>}</div>}
                {selected.summary && (
                  <div className="siaSummary">
                    <b>
                      <Sparkles /> AI summary
                    </b>
                    <div>{selected.summary}</div>
                  </div>
                )}
                <div className="siaLog" tabIndex={0} aria-label="Transcript">
                  {selected.messages.map((m, i) => (
                    <div className={'siaBubble ' + m.role} key={i}>
                      <small>
                        {m.role === 'assistant' ? data.config.name : nameOf(selected)} · {time(m.at)}
                      </small>
                      {m.content}
                    </div>
                  ))}
                </div>
                <div className="line">
                  <button disabled={disabled} onClick={() => update(selected, { read: !selected.read })}>
                    Mark as {selected.read ? 'unread' : 'read'}
                  </button>
                  <button
                    onClick={() =>
                      download({ id, path: selected.path, messages: selected.messages }, 'Sia-' + id)
                    }
                  >
                    <Download />
                    Transcript
                  </button>
                  <button
                    disabled={disabled}
                    onClick={() => update(selected, { archived: !selected.archived }, () => I(''))}
                  >
                    <Archive />
                    {selected.archived ? 'Restore' : 'Archive'}
                  </button>
                  <button className="danger" disabled={disabled} onClick={() => ask(true)}>
                    <Trash2 />
                    Delete
                  </button>
                </div>
                {selected.lead && (
                  <div className="siaStatus line">
                    <Mail />
                    Notification · {selected.mail === 'none' ? 'Email notifications off' : selected.mail}
                    {selected.mail === 'failed' && (
                      <button disabled={disabled} onClick={() => send({ action: 'retry', id })}>
                        Retry email
                      </button>
                    )}
                  </div>
                )}
                <fieldset disabled={busy}>
                  <div className="mailFields">
                    <Select label="Stage" options={options(stages)} {...field('stage')} />
                    <Text type="date" label="Follow-up date" {...field('followUp')} />
                  </div>
                  <Text label="Private notes" maxLength={4000} multi={3} {...field('notes')} />
                  <div className="line">
                    <button className="primary" disabled={!draft} onClick={() => update(selected, v, reset)}>
                      Save changes
                    </button>
                    {draft && <button onClick={reset}>Discard</button>}
                  </div>
                </fieldset>
                {confirming && (
                  <Modal title="Delete conversation?" close={() => ask(false)}>
                    <div className="pad">
                      <p>Permanently delete the chat and private notes for {nameOf(selected)}?</p>
                      <div className="line">
                        <button onClick={() => ask(false)}>Keep chat</button>
                        <button
                          className="danger"
                          disabled={busy}
                          onClick={() =>
                            send({ action: 'delete', id }, () => {
                              ask(false)
                              I('')
                            })
                          }
                        >
                          Delete permanently
                        </button>
                      </div>
                    </div>
                  </Modal>
                )}
              </>
            )}
          </div>
        </div>
      </section>
    </>
  )
}

function Configuration({ view, data, send }: any) {
  const { busy, run, setDirty, go } = useUI()
  const [patch, change] = useState<any>({}),
    [keys, setKeys] = useState<Record<string, string>>({}),
    [feedback, F] = useState(''),
    [trial, T] = useState(''),
    [answer, A] = useState('')
  const knowledge = view === 'Knowledge & training'
  const d = { ...data.config, ...patch },
    dirty = !!(Object.keys(patch).length || Object.keys(keys).length)
  const reset = () => {
    change({})
    setKeys({})
    setDirty(false)
    F('')
    A('')
  }
  const field = (k: string) => ({
    v: d[k],
    set: (x: any) => {
      change({ ...patch, [k]: x })
      setDirty(true)
      F('')
      A('')
    },
  })
  function editKey(k: string, s?: string) {
    const next = { ...keys }
    if (s === undefined) delete next[k]
    else next[k] = s
    setKeys(next)
    setDirty(!!(Object.keys(next).length || Object.keys(patch).length))
    F('')
  }
  function keyField(k: string, label: string, env: string) {
    return (
      <div className="siaKey" key={k}>
        <div className="line">
          <ShieldCheck />
          <b>{label}</b>
          <small>{data.keys[k] ? 'Configured' : 'Missing'}</small>
        </div>
        {data.canEncrypt ? (
          <>
            <input
              type="password"
              aria-label={label}
              autoComplete="new-password"
              value={keys[k] || ''}
              placeholder={data.keys[k] ? 'Enter a replacement to change' : 'Enter API credential'}
              onChange={(e) => editKey(k, e.target.value || undefined)}
            />
            {keys[k] !== undefined ? (
              <button onClick={() => editKey(k)}>{keys[k] ? 'Cancel replacement' : 'Undo removal'}</button>
            ) : (
              data.keys[k] && (
                <button className="danger" onClick={() => editKey(k, '')}>
                  Remove saved key
                </button>
              )
            )}
          </>
        ) : (
          <code>{env}</code>
        )}
      </div>
    )
  }
  function save() {
    if (
      d.mode === 'ai' &&
      data.config.mode !== 'ai' &&
      !confirm('Enable AI conversations for visitors on the public site?')
    )
      return
    if (Object.values(keys).includes('') && !confirm('Remove the selected saved credentials?')) return
    send(
      { action: 'settings', config: d, keys, version: data.version },
      reset,
      knowledge ? 'Knowledge saved' : 'Settings saved',
    )
  }
  const test = (provider: string) =>
    run(async () => {
      F('')
      const result = await api(
        'sia',
        provider === 'email' ? { action: 'test-email' } : { action: 'test', provider },
      )
      if (!result.ok) throw Error('Test failed. Check the saved connection.')
      F(
        provider === 'email'
          ? 'Test message submitted for delivery. Check your inbox.'
          : provider + ' connection verified.',
      )
    })
  const controls = (
    <div className="line">
      <button className="primary" disabled={!dirty || busy} onClick={save}>
        {knowledge ? 'Save knowledge' : 'Save settings'}
      </button>
      {dirty && (
        <button disabled={busy} onClick={reset}>
          Discard
        </button>
      )}
    </div>
  )
  return (
    <>
      <div className="titlebar">
        <div>
          <h1>{view}</h1>
          <p>
            {knowledge
              ? 'Guide the assistant with approved information and clear boundaries.'
              : 'Manage public availability, contact options and delivery.'}
          </p>
        </div>
        {controls}
      </div>
      <fieldset disabled={busy}>
        {knowledge ? (
          <div className="dash-grid">
            <section className="pad">
              <h2>
                <BookOpen /> Assistant guidance
              </h2>
              <p>
                Use information appropriate for visitors. Never include credentials, private client details or
                internal records.
              </p>
              <Text
                label="Instructions"
                {...field('instructions')}
                multi={8}
                maxLength={8000}
                placeholder="Describe the tone, how to qualify visitors and when to offer a meeting."
                hint={(d.instructions || '').length + ' / 8,000'}
              />
              <Text
                label="Business knowledge"
                {...field('knowledge')}
                multi={14}
                maxLength={20000}
                placeholder="Add approved services, pricing policies, turnaround times and answers to common questions."
                hint={(d.knowledge || '').length + ' / 20,000'}
              />
              {controls}
            </section>
            <section className="pad">
              <h2>
                <Sparkles /> Private test
              </h2>
              <p>
                Try a visitor question with your saved instructions and current site content. This uses the
                configured AI provider.
              </p>
              <Text
                label="Test question"
                v={trial}
                set={T}
                multi={4}
                placeholder="Can you help my dental clinic get more bookings?"
                maxLength={1000}
              />
              <button
                disabled={dirty || !trial.trim()}
                onClick={() =>
                  run(async () => {
                    A('')
                    const result = await api('sia', { action: 'trial', message: trial.trim() })
                    A(result.answer)
                  })
                }
              >
                <Send />
                Test assistant
              </button>
              {dirty && <p>Save changes before testing.</p>}
              {answer && (
                <div className="siaSummary" aria-live="polite">
                  {answer}
                </div>
              )}
              <hr />
              <button onClick={() => go('AI settings')}>
                <Settings2 />
                AI settings
              </button>
            </section>
          </div>
        ) : (
          <div className="columns">
            <div>
              <section className="pad">
                <h2>
                  <Sparkles /> Visitor experience
                </h2>
                <Select
                  label="Visibility"
                  options={{
                    off: 'Off · hide launcher',
                    contact: 'Contact options only',
                    ai: 'AI chat with contact fallback',
                  }}
                  {...field('mode')}
                />
                <p>Chat limits or service outages leave visitors with meeting, WhatsApp and contact links.</p>
                <div className="siaDemo">
                  <span style={{ background: d.accent }} />
                  <div>
                    <b>{d.name}</b>
                    <div>{d.greeting}</div>
                  </div>
                </div>
                <Text label="Assistant name" maxLength={40} {...field('name')} />
                <Text label="Welcome message" multi={4} maxLength={500} {...field('greeting')} />
                <Text label="Accent colour" type="color" {...field('accent')} />
                <Text
                  label="Calendly booking URL"
                  type="url"
                  placeholder="https://calendly.com/…"
                  {...field('calendly')}
                />
                <Text label="WhatsApp link" type="url" placeholder="https://wa.me/…" {...field('whatsapp')} />
              </section>
              <section className="pad">
                <h2>
                  <Mail /> Email alerts
                </h2>
                <p>
                  Send one alert when a visitor completes the details and confirms the follow-up. Keep transcripts in Studio
                  unless you need a copy by email.
                </p>
                <Check label="Enable follow-up notifications" {...field('notifications')} />
                <Text label="Notification recipient" type="email" {...field('recipient')} />
                <Text
                  label="Verified sender email"
                  type="email"
                  hint="Use a domain verified in Resend."
                  {...field('from')}
                />
                {keyField('resendKey', 'Resend API key', 'SIA_RESEND_KEY')}
                <Check label="Include the full transcript" {...field('transcript')} />
                <button
                  disabled={dirty || !data.keys.resendKey || !d.recipient || !d.from}
                  onClick={() => confirm('Send a test email to ' + d.recipient + '?') && test('email')}
                >
                  Send test email
                </button>
                {feedback.startsWith('Test') && <p role="status">{feedback}</p>}
              </section>
            </div>
            <div>
              <section className="pad">
                <h2>
                  <ShieldCheck /> Model &amp; access
                </h2>
                <div className="siaStatus">
                  <b>
                    {data.usage} / {d.dailyLimit}
                  </b>{' '}
                  daily requests
                  <progress value={data.usage} max={Math.max(1, d.dailyLimit)} />
                  <small>Studio’s limit is separate from provider quotas.</small>
                </div>
                <Select
                  label="Primary provider"
                  options={{ cloudflare: 'Cloudflare Workers AI', groq: 'Groq' }}
                  {...field('provider')}
                />
                <Select
                  label="AI model"
                  options={{ 'gpt-oss-120b': 'GPT-OSS 120B', 'gpt-oss-20b': 'GPT-OSS 20B' }}
                  {...field('model')}
                />
                <Check label="Try the other provider if the primary fails" {...field('fallback')} />
                {!data.canEncrypt && (
                  <p className="notice">
                    For encrypted credential editing, set <code>SIA_ENCRYPTION_KEY</code> in Hostinger to a
                    private random value of 32 or more characters. Alternatively, set the environment
                    variables listed below.
                  </p>
                )}
                <Text label="Cloudflare account ID" autoComplete="off" {...field('cfAccount')} />
                {keyField('cfToken', 'Workers AI token', 'SIA_CF_TOKEN')}
                {keyField('groqKey', 'Groq API key', 'SIA_GROQ_KEY')}
                <div className="line">
                  <button
                    disabled={dirty || !data.keys.cfToken || !d.cfAccount}
                    onClick={() => test('cloudflare')}
                  >
                    Test Cloudflare
                  </button>
                  <button disabled={dirty || !data.keys.groqKey} onClick={() => test('groq')}>
                    Test Groq
                  </button>
                </div>
                {feedback && !feedback.startsWith('Test') && (
                  <p role="status">
                    <CheckCircle2 /> {feedback}
                  </p>
                )}
                {dirty && <p>Save changes before testing connections.</p>}
              </section>
              <section className="pad">
                <h2>Usage &amp; privacy</h2>
                <Text
                  label="Daily request limit"
                  type="number"
                  min={1}
                  max={1000}
                  hint="1–1,000 requests"
                  {...field('dailyLimit')}
                />
                <Text
                  label="Chat retention in days"
                  type="number"
                  min={1}
                  max={365}
                  hint="1–365 days. Reducing this period may remove older chats."
                  {...field('retention')}
                />
                {controls}
              </section>
            </div>
          </div>
        )}
      </fieldset>
    </>
  )
}
