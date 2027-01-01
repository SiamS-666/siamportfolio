export {Snippets} from './Snippets'
import { useState, useEffect } from 'react'
import { ArchiveRestore, Download, HardDrive, Trash2, CalendarClock } from 'lucide-react'
import { useUI, api } from './widgets'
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
