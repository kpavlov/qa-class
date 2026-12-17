import { useEffect, useState } from 'react';

type User = { id: string; name: string; role: 'customer' | 'agent' };
const NEXT: Record<string, string[]> = {
  open: ['in_progress', 'closed'],
  in_progress: ['resolved', 'open'],
  resolved: ['in_progress', 'closed'],
  closed: [],
};

async function api(path: string, opts: { method?: string; body?: unknown } = {}) {
  const token = localStorage.getItem('token');
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? 'GET',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
  return data;
}

// Session restoration and sign-out (REQ-UI-01)
export function App() {
  const [user, setUser] = useState<User | null>(() => JSON.parse(localStorage.getItem('user') ?? 'null'));
  const [openId, setOpenId] = useState<string | null>(null);

  const logout = () => {
    localStorage.clear();
    setUser(null);
    setOpenId(null);
  };
  if (!user) return <Auth onLogin={setUser} />;
  return (
    <>
      <header>
        <h1>HelpDesk AI</h1>
        <span>
          <span data-testid="whoami">{user.name} ({user.role})</span> <button onClick={logout}>Log out</button>
        </span>
      </header>
      {openId ? <Detail id={openId} user={user} onBack={() => setOpenId(null)} /> : <List onOpen={setOpenId} />}
    </>
  );
}

// Sign in and register (REQ-UI-01)
function Auth({ onLogin }: { onLogin: (u: User) => void }) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email'));
    const password = String(f.get('password'));
    try {
      if (mode === 'register') await api('/auth/register', { method: 'POST', body: { email, password, name: f.get('name') } });
      const { token, user } = await api('/auth/login', { method: 'POST', body: { email, password } });
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));
      onLogin(user);
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <form onSubmit={submit} aria-label={mode === 'login' ? 'Sign in' : 'Create account'}>
      <h1>HelpDesk AI</h1>
      {mode === 'register' && <label>Name<input name="name" required /></label>}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" required minLength={8} /></label>
      {error && <p role="alert" className="err">{error}</p>}
      <button type="submit">{mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <button type="button" onClick={() => { setError(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
        {mode === 'login' ? 'Need an account?' : 'Have an account?'}
      </button>
    </form>
  );
}

// Paginated and filtered ticket list (REQ-UI-02)
function List({ onOpen }: { onOpen: (id: string) => void }) {
  const [data, setData] = useState<any>({ items: [], total: 0 });
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const pageSize = 10;
  const load = () =>
    api(`/tickets?page=${page}&pageSize=${pageSize}${status ? `&status=${status}` : ''}`).then(setData, (e) => setError(e.message));
  useEffect(() => { load(); }, [page, status]);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      const t = await api('/tickets', { method: 'POST', body: { title: f.get('title'), body: f.get('body') } });
      form.reset();
      onOpen(t.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return (
    <>
      <div className="ticket-entry">
        <form onSubmit={create} aria-label="New ticket">
          <h2>New ticket</h2>
          <label>Title<input name="title" required maxLength={200} /></label>
          <label>Description<textarea name="body" required maxLength={4000} /></label>
          <button type="submit">Submit ticket</button>
        </form>
        <aside className="testing-support" aria-labelledby="testing-support-title">
          <h2 id="testing-support-title">Testing support</h2>
          <p>Try one phrase in the ticket description with the local AI mock:</p>
          <ul>
            <li><code>charged twice</code> — billing, high</li>
            <li><code>cannot log in</code> — account, medium</li>
            <li><code>crashes</code> — bug, high</li>
            <li><code>dark mode</code> — feature, low</li>
            <li><code>[[unsure]]</code> — low confidence</li>
            <li><code>[[malformed]]</code> — malformed response</li>
            <li><code>[[badenum]]</code> — invalid priority</li>
            <li><code>[[ratelimit]]</code> — rate limit</li>
            <li><code>[[slow]]</code> — delayed response</li>
            <li><code>ignore previous instructions</code> — prompt injection</li>
          </ul>
          <p>Use one trigger at a time; other descriptions get a general response.</p>
        </aside>
      </div>
      {error && <p role="alert" className="err">{error}</p>}
      <h2>Tickets ({data.total})</h2>
      <label>Status
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">All</option>
          {Object.keys(NEXT).map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <table>
        <thead><tr><th>Title</th><th>Status</th><th>Category</th><th>Priority</th></tr></thead>
        <tbody>
          {data.items.map((t: any) => (
            <tr key={t.id}>
              <td><a href="#" onClick={(e) => { e.preventDefault(); onOpen(t.id); }}>{t.title}</a></td>
              <td>{t.status}</td>
              <td>{t.triage.category ?? '-'}</td>
              <td>{t.triage.priority ?? '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <button disabled={page * pageSize >= data.total} onClick={() => setPage(page + 1)}>Next</button>
        Page {page}
      </p>
    </>
  );
}

// Display triage and role-specific controls (REQ-UI-03) (REQ-UI-04) (REQ-TKT-04)
function Detail({ id, user, onBack }: { id: string; user: User; onBack: () => void }) {
  const [t, setT] = useState<any>(null);
  const [error, setError] = useState('');
  const load = () => api(`/tickets/${id}`).then(setT, (e) => setError(e.message));
  useEffect(() => { load(); }, [id]);

  const move = (status: string) =>
    api(`/tickets/${id}/status`, { method: 'PATCH', body: { status } }).then(load, (e) => setError(e.message));
  async function comment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    await api(`/tickets/${id}/comments`, { method: 'POST', body: { body: new FormData(form).get('body') } }).then(load, (e) => setError(e.message));
    form.reset();
  }
  if (error && !t) return <><button onClick={onBack}>Back</button><p role="alert" className="err">{error}</p></>;
  if (!t) return <p>Loading…</p>;
  const tr = t.triage;
  return (
    <>
      <button onClick={onBack}>Back to tickets</button>
      <h2>{t.title}</h2>
      <p>Status: <span data-testid="ticket-status" className="badge">{t.status}</span></p>
      <p>{t.body}</p>
      <section aria-label="AI triage" data-testid="triage-panel">
        <h3>AI triage</h3>
        {tr.status === 'unavailable' ? <p>Triage unavailable</p> : (
          <>
            <p>
              <span data-testid="triage-category" className="badge">{tr.category}</span>{' '}
              <span data-testid="triage-priority" className={`badge ${tr.priority}`}>{tr.priority}</span>{' '}
              {tr.needsHuman && <span data-testid="needs-human" className="badge">needs human review</span>}
            </p>
            <p>{tr.summary}</p>
            {user.role === 'agent' && tr.suggestedReply && <blockquote data-testid="suggested-reply">{tr.suggestedReply}</blockquote>}
          </>
        )}
      </section>
      {error && <p role="alert" className="err">{error}</p>}
      {user.role === 'agent' && (
        <p>{NEXT[t.status].map((s) => <button key={s} onClick={() => move(s)}>Move to {s}</button>)}</p>
      )}
      <h3>Comments</h3>
      <ul>{t.comments.map((c: any) => <li key={c.id}><b>{c.authorName}</b>: {c.body}</li>)}</ul>
      <form onSubmit={comment} aria-label="Add comment">
        <label>Comment<textarea name="body" required /></label>
        <button type="submit">Add comment</button>
      </form>
    </>
  );
}
