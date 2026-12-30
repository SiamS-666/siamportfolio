import { useEffect, useState } from 'react'
import { ShieldCheck, KeyRound, Mail, Database } from 'lucide-react'
import { api, useUI, Text } from './widgets'

export default function Security() {
  const { ws, go, refresh } = useUI()
  const [data, D] = useState<any>(),
    [op, O] = useState<any>({}),
    [message, M] = useState(''),
    [busy, B] = useState(false)
  const [current, C] = useState(''),
    [code, T] = useState(''),
    [password, P] = useState(''),
    [email, E] = useState(''),
    [pin, I] = useState('')
  const [recovery, R] = useState<string[]>([])
  const load = async () => D(await api('security'))
  useEffect(() => {
    load().catch(() => M('Security settings unavailable. Reload Studio.'))
  }, [])
  function choose(action = '', title = '', id = '', transfer = false) {
    O({ action, title, id, transfer })
    M('')
    C('')
    T('')
    P('')
    I('')
    E('')
  }
  async function submit() {
    B(true)
    M('')
    try {
      const res = await api('security', {
        action: op.action,
        current,
        code,
        id: op.id,
        transfer: op.transfer,
        email,
        password,
        pin,
        enabled: !data.automatic,
      })
      T('')
      if (res.secret) {
        O({ ...op, action: 'enable', secret: res.secret })
        return
      }
      if (op.action === 'request') {
        O({ ...op, action: op.transfer ? 'transfer' : 'remove', approval: true })
        M('Email sent for approval. Wait for a new authenticator code before confirming.')
        return
      }
      if (res.recovery) R(res.recovery)
      choose()
      M(
        op.action === 'test'
          ? 'The mail provider accepted the test. Check your inbox.'
          : 'Security settings updated.',
      )
      await Promise.all([load(), refresh()])
    } catch (e: any) {
      M(e.message + ' Check your password and use a fresh code.')
    } finally {
      B(false)
    }
  }
  if (!data) return <p role="status">{message || 'Loading security…'}</p>
  const admin = ws.user.role === 'ADMIN',
    owner = data.owner === data.me
  return (
    <>
      <div className="titlebar">
        <div>
          <h1>Security</h1>
          <p>
            {ws.user.email} · {owner ? 'Owner' : admin ? 'Administrator' : 'Editor'}
          </p>
        </div>
        <a className="btn" href="/admin/profile">
          Password &amp; sessions
        </a>
      </div>
      {message && (
        <section className="pad" role="status">
          {message}
        </section>
      )}
      {recovery.length > 0 && (
        <section className="pad">
          <h2>Save your recovery codes now</h2>
          <p>
            Each code works once in place of an authenticator code. Save these privately in your password
            manager. They will not appear again.
          </p>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{recovery.join('\n')}</pre>
          <button onClick={() => R([])}>I saved my codes</button>
        </section>
      )}
      {op.action ? (
        <section className="pad" style={{ maxWidth: 620, overflowWrap: 'anywhere' }}>
          <h2>{op.title}</h2>
          {op.action === 'add' && (
            <>
              <Text label="New administrator email" type="email" v={email} set={E} />
              <Text
                label="Unique initial password · 15 characters minimum"
                type="password"
                autoComplete="new-password"
                v={password}
                set={P}
              />
            </>
          )}
          {op.secret && (
            <>
              <p>
                In Google Authenticator, choose + → Enter a setup key. Use your email as the account and
                choose Time based. This private key expires in 10 minutes.
              </p>
              <code style={{ userSelect: 'all' }}>{op.secret}</code>
            </>
          )}
          {op.action === 'request' && (
            <p>
              {op.transfer
                ? 'The incoming administrator must have signed in and enabled personal 2FA. Approval goes to your owner email. You will remain an administrator.'
                : 'The administrator being removed must approve by email. Their content stays online.'}
            </p>
          )}
          {op.approval && <Text label="8-digit email approval code" autoComplete="off" v={pin} set={I} />}
          <Text
            label="Your current password"
            type="password"
            autoComplete="current-password"
            v={current}
            set={C}
          />
          {(op.secret || data.enabled || data.legacy) && (
            <Text
              label={op.secret ? 'First six-digit Google Authenticator code' : 'Fresh authenticator code'}
              hint={
                op.action === 'disable'
                  ? 'You can also use an unused recovery code.'
                  : 'Wait for a new code after each successful action.'
              }
              autoComplete="one-time-code"
              v={code}
              set={T}
            />
          )}
          <button disabled={busy} onClick={() => choose()}>
            Cancel
          </button>{' '}
          <button disabled={busy || !current} className="primary" onClick={submit}>
            {busy
              ? 'Checking…'
              : op.action === 'request'
                ? 'Send approval code'
                : op.approval
                  ? 'Confirm ' + op.action
                  : op.action === 'begin'
                    ? 'Get setup key'
                    : 'Confirm'}
          </button>
        </section>
      ) : (
        <div className="columns">
          <section className="pad">
            <KeyRound />
            <h2>Google Authenticator</h2>
            <p>
              {data.enabled
                ? 'Enabled · ' + data.remaining + ' recovery codes left'
                : data.legacy
                  ? 'Hosting-level authenticator enabled'
                  : 'Personal two-step verification is off.'}
            </p>
            {!data.ready && !data.enabled ? (
              <p>
                Set a private, permanent SIA_ENCRYPTION_KEY of at least 32 random characters in hosting to
                enable enrollment.
              </p>
            ) : (
              <button
                className="primary"
                onClick={() =>
                  choose(
                    data.enabled ? 'disable' : 'begin',
                    data.enabled ? 'Disable personal 2FA' : 'Set up Google Authenticator',
                  )
                }
              >
                {data.enabled ? 'Disable personal 2FA' : 'Enable 2FA'}
              </button>
            )}
            {data.legacy && <p>Disabling personal 2FA restores your hosting-level code.</p>}
          </section>
          {admin && (
            <>
              <section className="pad">
                <Mail />
                <h2>Security alerts</h2>
                <p>
                  Sign-ins, failed attempts, security changes and backup failures go to the owner. Repeated
                  failure alerts are limited.
                </p>
                {data.mail ? (
                  <button onClick={() => choose('test', 'Send a test to your login email')}>
                    Test email
                  </button>
                ) : (
                  <p>
                    Configure a verified sender and Resend key in AI settings or hosting. Email approvals are
                    unavailable until then.
                  </p>
                )}
              </section>
              <section className="pad">
                <ShieldCheck />
                <h2>Administrators</h2>
                {!data.owner && <p>Set STUDIO_OWNER_EMAIL in hosting to identify the owner.</p>}
                {!data.enabled && <p>Enable personal 2FA to manage administrators.</p>}
                {ws.users
                  .filter((u: any) => u.role === 'ADMIN')
                  .map((u: any) => (
                    <div key={u.id} style={{ paddingBlock: 12, overflowWrap: 'anywhere' }}>
                      <b>{u.email}</b> {u.id === data.owner ? ' · Owner' : ''}
                      {data.enabled && data.owner && u.id !== data.me && u.id !== data.owner && (
                        <div>
                          <button
                            disabled={!data.mail}
                            onClick={() => choose('request', 'Remove ' + u.email, u.id)}
                          >
                            Remove
                          </button>
                          {owner && (
                            <button
                              disabled={!data.mail}
                              onClick={() =>
                                choose('request', 'Transfer ownership to ' + u.email, u.id, true)
                              }
                            >
                              Transfer ownership
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                {owner && (
                  <button disabled={!data.enabled} onClick={() => choose('add', 'Add administrator')}>
                    Add administrator
                  </button>
                )}{' '}
                <button onClick={() => go('Users')}>Manage editors</button>
              </section>
              <section className="pad">
                <Database />
                <h2>Automatic backups · {data.automatic ? 'On' : 'Off'}</h2>
                <p>
                  Save content, media and conversations when an admin opens Studio after 24 hours. Keep seven
                  automatic copies in the same database. Download a separate copy for disaster recovery.
                </p>
                {owner && (
                  <button
                    disabled={!data.enabled}
                    onClick={() =>
                      choose(
                        'automatic',
                        data.automatic ? 'Turn off automatic backups' : 'Turn on automatic backups',
                      )
                    }
                  >
                    {data.automatic ? 'Turn off' : 'Turn on'}
                  </button>
                )}{' '}
                <button onClick={() => go('System & backups')}>View backups</button>
              </section>
            </>
          )}
        </div>
      )}
      {admin && (
        <section className="pad">
          <h2>Recent security activity</h2>
          {!data.events.length && <p>No security events recorded yet.</p>}
          {data.events.map((e: any, i: number) => (
            <div className="pair" key={i}>
              <div>
                <b>{e.action}</b>
                <small>{e.actor}</small>
              </div>
              <small>{new Date(e.created_at).toLocaleString()}</small>
            </div>
          ))}
        </section>
      )}
    </>
  )
}
