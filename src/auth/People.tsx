/**
 * The owner's list of people: add someone with a job title, an access role (and a site manager's
 * projects), a username and a password to give them; change a username or password (a new password
 * signs them out), or turn someone off.
 */
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { people, ROLE_NAME, useMe, type Person, type Role } from './useMe';

export default function People({ projects, onClose }: { projects: { id: string; name: string }[]; onClose?: () => void }) {
  const me = useMe((x) => x.me);
  const [list, setList] = useState<Person[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState<Role>('site');
  const [mine, setMine] = useState<string[]>([]);
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState('');
  /** The person whose username or password is being changed. */
  const [edit, setEdit] = useState<{ id: string; login: string; pass: string } | null>(null);
  const load = () => people.list().then(setList, (e: Error) => setError(e.message));
  useEffect(() => void load(), []);
  const run = async (f: () => Promise<unknown>) => {
    setError(null);
    try {
      await f();
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const projectNames = (ids: string[]) => (ids.length ? ids.map((id) => projects.find((x) => x.id === id)?.name ?? id).join(', ') : 'ყველა პროექტი');
  return (
    <div className="pop people">
      <div className="phead"><h1>ხალხი</h1>{onClose && <button type="button" className="icon" aria-label="დახურვა" onClick={onClose}><X size={16} /></button>}</div>
      <p className="lead">თითოეულს მიეცით მომხმარებელი და პაროლი. ამით შევა თავის სამუშაოზე.</p>
      <div className="plist">
        {list?.map((p) => (
          <div key={p.id} className={`person${p.active ? '' : ' off'}`}>
            <div><b>{p.name}{p.id === me?.id ? ' (თქვენ)' : ''}</b><small>{p.title ? `${p.title} · ` : ''}{ROLE_NAME[p.role]}{p.role === 'site' ? ` · ${projectNames(p.projects)}` : ''}{p.active ? '' : ' · გამორთულია'}</small></div>
            <small className="fine">{p.login ? `მომხმარებელი: ${p.login}` : 'მომხმარებელი ჯერ არ აქვს'}</small>
            {edit?.id === p.id && (
              <form className="padd" onSubmit={(e) => { e.preventDefault(); void run(async () => { await people.change(p.id, { ...(edit.login.trim() && edit.login.trim() !== p.login ? { login: edit.login.trim() } : {}), ...(edit.pass ? { password: edit.pass } : {}) }); setEdit(null); }); }}>
                <input className="inp" aria-label={`${p.name}: მომხმარებელი`} placeholder="მომხმარებელი" autoComplete="off" value={edit.login} onChange={(e) => setEdit({ ...edit, login: e.target.value })} />
                <input className="inp" aria-label={`${p.name}: ახალი პაროლი`} placeholder="ახალი პაროლი (მინიმუმ 6)" autoComplete="new-password" value={edit.pass} onChange={(e) => setEdit({ ...edit, pass: e.target.value })} />
                <div className="dacts"><button type="submit" className="primary sm" disabled={!edit.login.trim()}>შენახვა</button><button type="button" className="quiet sm" onClick={() => setEdit(null)}>გაუქმება</button></div>
              </form>
            )}
            <div className="dacts">
              {p.active && edit?.id !== p.id && <button type="button" className="ghost sm" onClick={() => setEdit({ id: p.id, login: p.login, pass: '' })}>{p.login ? 'მომხმარებელი და პაროლი' : 'მიეცით მომხმარებელი'}</button>}
              {p.id !== me?.id && <button type="button" className="quiet sm" onClick={() => void run(() => people.change(p.id, { active: !p.active }))}>{p.active ? 'გამორთვა' : 'ჩართვა'}</button>}
            </div>
          </div>
        ))}
      </div>
      <form className="padd" onSubmit={(e) => { e.preventDefault(); if (name.trim() && login.trim() && pass) void run(async () => { await people.add({ name: name.trim(), role, title: title.trim(), projects: role === 'site' ? mine : [], login: login.trim(), password: pass }); setName(''); setTitle(''); setLogin(''); setPass(''); setMine([]); }); }}>
        <div className="slabel">ახალი ადამიანი</div>
        <input className="inp" aria-label="სახელი" placeholder="სახელი" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="inp" aria-label="თანამდებობა" placeholder="თანამდებობა (მაგ. დამფუძნებელი, პროექტის მენეჯერი)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input className="inp" aria-label="მომხმარებელი" placeholder="მომხმარებელი (მაგ. giorgi)" autoComplete="off" value={login} onChange={(e) => setLogin(e.target.value)} />
        <input className="inp" aria-label="პაროლი" placeholder="პაროლი (მინიმუმ 6)" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
        <div className="slabel">წვდომა</div>
        <div className="seg">{(['factory', 'site', 'ceo'] as const).map((r) => <button key={r} type="button" className={role === r ? 'on' : ''} onClick={() => setRole(r)}>{ROLE_NAME[r]}</button>)}</div>
        {role === 'site' && projects.length > 0 && (
          <div className="checks">
            {projects.map((x) => <label key={x.id}><input type="checkbox" checked={mine.includes(x.id)} onChange={(e) => setMine(e.target.checked ? [...mine, x.id] : mine.filter((y) => y !== x.id))} />{x.name}</label>)}
            <small className="fine">არცერთი: ყველა პროექტი. რასაც თვითონ დაამატებს, მისი იქნება.</small>
          </div>
        )}
        <button type="submit" className="primary" disabled={!name.trim() || !login.trim() || !pass}>დამატება</button>
      </form>
      {error && <p className="err">{error}</p>}
    </div>
  );
}
