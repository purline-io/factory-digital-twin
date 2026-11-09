/**
 * The owner's people page: one list of everyone on the left (with how far their interview is), the
 * chosen person on the right: what their interview found, and their account (job, access, username,
 * password, on or off). People the interviews named wait at the top of the list for a yes or no.
 */
import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Check, Link2, Loader2, Plus, X } from 'lucide-react';
import { all, answerSuggestion, type Interview, type Suggestion } from '@/interview/api';
import { Picture } from '@/interview/InterviewApp';
import { people, ROLE_NAME, useMe, type Person, type Role } from './useMe';
import './people.css';

type Status = 'done' | 'going' | 'not';
const STATUS: Record<Status, string> = { done: 'დასრულდა', going: 'მიმდინარეობს', not: 'არ დაუწყია' };
const TONES = ['#2f6bff', '#111317', '#1f9d55', '#a86400', '#8a5cf6', '#c2383a'];
const tone = (id: string) => TONES[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
/** The first letter; Latin ones capital (Georgian has no capitals to use here). */
const initial = (name: string) => { const c = name.trim()[0] ?? ''; return /[a-z]/.test(c) ? c.toUpperCase() : c; };
const link = () => `${window.location.origin}${window.location.pathname}?interview`;

export default function PeoplePage({ projects }: { projects: { id: string; name: string }[] }) {
  const me = useMe((x) => x.me);
  const [list, setList] = useState<Person[] | null>(null);
  const [ivs, setIvs] = useState<Interview[]>([]);
  const [asks, setAsks] = useState<Suggestion[]>([]);
  const [pick, setPick] = useState<string | 'new' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showOff, setShowOff] = useState(false);

  const load = async () => {
    try {
      const [u, a] = await Promise.all([people.list(), all()]);
      setList(u);
      setIvs(a.interviews);
      setAsks(a.suggestions.filter((s) => s.status === 'ask'));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  useEffect(() => {
    void load();
    const t = window.setInterval(() => void load(), 15_000);
    return () => window.clearInterval(t);
  }, []);

  const iv = useMemo(() => new Map(ivs.map((i) => [i.user, i])), [ivs]);
  const statusOf = (id: string): Status => iv.get(id)?.status ?? 'not';
  const sorted = useMemo(() => [...(list ?? [])].sort((a, b) => Number(b.active) - Number(a.active)), [list]);
  const chosen = pick && pick !== 'new' ? sorted.find((p) => p.id === pick) : pick === 'new' ? null : sorted.find((p) => p.active);
  const on = sorted.filter((p) => p.active);
  const doneN = on.filter((p) => statusOf(p.id) === 'done').length;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(link());
    }
  };
  const answer = async (s: Suggestion, add: boolean) => {
    try {
      const r = await answerSuggestion(s.id, add);
      await load();
      if (r.user) setPick(r.user.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!list) return <div className="pp"><p className="pp-wait"><Loader2 size={18} className="gk-spin" />{error ?? ''}</p></div>;
  return (
    <div className={clsx('pp', pick && 'has-pick')}>
      <section className="pp-list">
        <header className="pp-lhead">
          <div>
            <h1>ხალხი</h1>
            <small>{on.length} ადამიანი · ინტერვიუ {doneN} / {on.length}</small>
          </div>
          <button type="button" className="pp-btn" onClick={() => void copy()} title="ინტერვიუს ბმული: გაუგზავნეთ, შევა და მხოლოდ ინტერვიუს ნახავს">
            {copied ? <Check size={14} /> : <Link2 size={14} />}
            {copied ? 'დაკოპირდა' : 'ბმული'}
          </button>
          <button type="button" className="pp-btn is-dark" onClick={() => setPick('new')}>
            <Plus size={14} />
            დამატება
          </button>
        </header>
        {asks.length > 0 && (
          <div className="pp-asks">
            <small>ინტერვიუებში დასახელდნენ</small>
            {asks.map((s) => (
              <div key={s.id} className="pp-ask">
                <div>
                  <b>{s.name}</b>
                  <span>{s.title}{s.note ? ` · ${s.note}` : ''}</span>
                </div>
                <button type="button" className="pp-btn is-dark" onClick={() => void answer(s, true)}>დამატება</button>
                <button type="button" className="pp-icon" aria-label={`გამოტოვება: ${s.name}`} title="გამოტოვება" onClick={() => void answer(s, false)}><X size={14} /></button>
              </div>
            ))}
          </div>
        )}
        <div className="pp-rows">
          {sorted.filter((p) => p.active || showOff || p.id === pick).map((p) => {
            const st = statusOf(p.id);
            return (
              <button key={p.id} type="button" className={clsx('pp-row', chosen?.id === p.id && 'is-on', !p.active && 'is-off')} onClick={() => setPick(p.id)}>
                <Avatar p={p} />
                <span className="pp-name">
                  <b>{p.name}{p.id === me?.id ? ' (თქვენ)' : ''}</b>
                  <small>{p.title || ROLE_NAME[p.role]}{p.active ? '' : ' · გამორთულია'}</small>
                </span>
                <span className={`pp-st is-${st}`}>{STATUS[st]}</span>
              </button>
            );
          })}
        </div>
        {sorted.length > on.length && (
          <button type="button" className="pp-more" onClick={() => setShowOff(!showOff)}>
            {showOff ? 'გამორთულების დამალვა' : `გამორთულები (${sorted.length - on.length})`}
          </button>
        )}
        {error && <p className="pp-err">{error}</p>}
      </section>
      <section className="pp-detail">
        {pick === 'new' ? (
          <NewPerson projects={projects} onDone={async (id) => { await load(); setPick(id); }} onCancel={() => setPick(null)} />
        ) : chosen ? (
          <Detail key={chosen.id} p={chosen} iv={iv.get(chosen.id)} self={chosen.id === me?.id} projects={projects} onSaved={load} onBack={() => setPick(null)} />
        ) : (
          <p className="pp-empty">აირჩიეთ ადამიანი.</p>
        )}
      </section>
    </div>
  );
}

function Avatar({ p, big = false }: { p: Pick<Person, 'id' | 'name'>; big?: boolean }) {
  return <span className={clsx('pp-av', big && 'is-big')} style={{ background: tone(p.id) }}>{initial(p.name)}</span>;
}

function Detail({ p, iv, self, projects, onSaved, onBack }: { p: Person; iv?: Interview; self: boolean; projects: { id: string; name: string }[]; onSaved: () => Promise<void>; onBack: () => void }) {
  const [tab, setTab] = useState<'interview' | 'account'>('interview');
  const st: Status = iv?.status ?? 'not';
  const r = iv?.result ?? {};
  const confirmed = r.report?.filter((f) => f.state === 'confirmed' || f.state === 'new').length ?? 0;
  return (
    <div className="pp-card">
      <button type="button" className="pp-back" onClick={onBack}>← ხალხი</button>
      <header className="pp-dhead">
        <Avatar p={p} big />
        <div>
          <h2>{p.name}</h2>
          <small>{p.title ? `${p.title} · ` : ''}{ROLE_NAME[p.role]}</small>
        </div>
        <span className={`pp-st is-${st}`}>ინტერვიუ: {STATUS[st]}</span>
      </header>
      <div className="pp-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'interview'} className={clsx(tab === 'interview' && 'is-on')} onClick={() => setTab('interview')}>ინტერვიუ</button>
        <button type="button" role="tab" aria-selected={tab === 'account'} className={clsx(tab === 'account' && 'is-on')} onClick={() => setTab('account')}>ანგარიში</button>
      </div>
      {tab === 'interview' ? (
        st === 'not' ? (
          <div className="pp-hint">
            <b>ჯერ არ დაუწყია.</b>
            <span>{p.login ? `გაუგზავნეთ ინტერვიუს ბმული. შევა როგორც „${p.login}“.` : 'ჯერ მიეცით მომხმარებელი და პაროლი (ანგარიში), მერე გაუგზავნეთ ბმული.'}</span>
          </div>
        ) : (
          <>
            <div className="pp-kv">
              <div><small>გუნდი</small><b>{r.team?.length ? `${r.team.length} ადამიანი` : '—'}</b></div>
              <div><small>დღის რეპორტი</small><b>{r.report?.length ? `${confirmed} / ${r.report.length} ველი` : '—'}</b></div>
              <div><small>სად იკარგება დრო</small><b>{r.problems?.[0] ?? '—'}</b></div>
            </div>
            <div className="iv pp-pic"><Picture r={r} /></div>
          </>
        )
      ) : (
        <Account p={p} self={self} projects={projects} onSaved={onSaved} />
      )}
    </div>
  );
}

function Account({ p, self, projects, onSaved }: { p: Person; self: boolean; projects: { id: string; name: string }[]; onSaved: () => Promise<void> }) {
  const [title, setTitle] = useState(p.title);
  const [role, setRole] = useState<Role>(p.role);
  const [mine, setMine] = useState<string[]>(p.projects);
  const [login, setLogin] = useState(p.login);
  const [pass, setPass] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const save = async (patch: Parameters<typeof people.change>[1], ok: string) => {
    setMsg(null);
    try {
      await people.change(p.id, patch);
      setPass('');
      setMsg({ ok: true, text: ok });
      await onSaved();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    }
  };
  const changed = title.trim() !== p.title || role !== p.role || login.trim() !== p.login || !!pass || mine.join() !== p.projects.join();
  return (
    <form
      className="pp-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save({ title: title.trim(), ...(self ? {} : { role }), projects: role === 'site' ? mine : [], ...(login.trim() && login.trim() !== p.login ? { login: login.trim() } : {}), ...(pass ? { password: pass } : {}) }, pass && !self ? 'შენახულია. ახალი პაროლით შევა.' : 'შენახულია.');
      }}
    >
      <label>თანამდებობა<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="მაგ. პროექტის მენეჯერი" /></label>
      {!self && (
        <div className="pp-field">
          <span>წვდომა</span>
          <div className="pp-seg">{(['factory', 'site', 'ceo'] as const).map((x) => <button key={x} type="button" className={clsx(role === x && 'is-on')} onClick={() => setRole(x)}>{ROLE_NAME[x]}</button>)}</div>
        </div>
      )}
      {role === 'site' && projects.length > 0 && (
        <div className="pp-field">
          <span>პროექტები <small>(არცერთი: ყველა)</small></span>
          <div className="pp-checks">{projects.map((x) => <label key={x.id}><input type="checkbox" checked={mine.includes(x.id)} onChange={(e) => setMine(e.target.checked ? [...mine, x.id] : mine.filter((y) => y !== x.id))} />{x.name}</label>)}</div>
        </div>
      )}
      <div className="pp-two">
        <label>მომხმარებელი<input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="off" placeholder="მაგ. giorgi" /></label>
        <label>ახალი პაროლი<input value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" placeholder="მინიმუმ 6" /></label>
      </div>
      {msg && <p className={msg.ok ? 'pp-ok' : 'pp-err'}>{msg.text}</p>}
      <div className="pp-acts">
        <button type="submit" className="pp-btn is-dark" disabled={!changed}>შენახვა</button>
        <span className="pp-grow" />
        {!self && (
          <button type="button" className="pp-btn" onClick={() => void save({ active: !p.active }, p.active ? 'გამორთულია.' : 'ჩართულია.')}>
            {p.active ? 'გამორთვა' : 'ჩართვა'}
          </button>
        )}
      </div>
    </form>
  );
}

function NewPerson({ projects, onDone, onCancel }: { projects: { id: string; name: string }[]; onDone: (id: string) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<Role>('site');
  const [mine, setMine] = useState<string[]>([]);
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState('');
  const [error, setError] = useState<string | null>(null);
  const ok = name.trim() && login.trim() && pass.length >= 6;
  return (
    <div className="pp-card">
      <button type="button" className="pp-back" onClick={onCancel}>← ხალხი</button>
      <header className="pp-dhead">
        <span className="pp-av is-big is-new"><Plus size={22} /></span>
        <div>
          <h2>ახალი ადამიანი</h2>
          <small>მიეცით მომხმარებელი და პაროლი, მერე ინტერვიუს ბმული.</small>
        </div>
      </header>
      <form
        className="pp-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!ok) return;
          setError(null);
          try {
            const u = await people.add({ name: name.trim(), role, title: title.trim(), projects: role === 'site' ? mine : [], login: login.trim(), password: pass });
            await onDone(u.id);
          } catch (err) {
            setError((err as Error).message);
          }
        }}
      >
        <div className="pp-two">
          <label>სახელი<input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
          <label>თანამდებობა<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="მაგ. პროექტის მენეჯერი" /></label>
        </div>
        <div className="pp-field">
          <span>წვდომა</span>
          <div className="pp-seg">{(['factory', 'site', 'ceo'] as const).map((x) => <button key={x} type="button" className={clsx(role === x && 'is-on')} onClick={() => setRole(x)}>{ROLE_NAME[x]}</button>)}</div>
        </div>
        {role === 'site' && projects.length > 0 && (
          <div className="pp-field">
            <span>პროექტები <small>(არცერთი: ყველა)</small></span>
            <div className="pp-checks">{projects.map((x) => <label key={x.id}><input type="checkbox" checked={mine.includes(x.id)} onChange={(e) => setMine(e.target.checked ? [...mine, x.id] : mine.filter((y) => y !== x.id))} />{x.name}</label>)}</div>
          </div>
        )}
        <div className="pp-two">
          <label>მომხმარებელი<input value={login} onChange={(e) => setLogin(e.target.value)} autoComplete="off" placeholder="მაგ. giorgi" /></label>
          <label>პაროლი<input value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" placeholder="მინიმუმ 6" /></label>
        </div>
        {error && <p className="pp-err">{error}</p>}
        <div className="pp-acts">
          <button type="submit" className="pp-btn is-dark" disabled={!ok}>დამატება</button>
          <button type="button" className="pp-btn" onClick={onCancel}>გაუქმება</button>
        </div>
      </form>
    </div>
  );
}
