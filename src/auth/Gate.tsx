/**
 * Nothing shows until someone is signed in: with their username and password (or a personal link),
 * or, the first time, the owner makes their own.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { useMe } from './useMe';
import '@/flow/flow.css';

export default function Gate({ children }: { children: ReactNode }) {
  const { ready, setup, me, error } = useMe();
  const [name, setName] = useState('');
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState('');
  const can = login.trim() && pass;
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const token = q.get('login');
    if (token) {
      // The link is used once on this device; the address bar no longer holds it.
      q.delete('login');
      window.history.replaceState(null, '', `?${q.toString()}`);
      void useMe.getState().login(token);
    } else void useMe.getState().load();
  }, []);
  if (me) return <>{children}</>;
  return (
    <div className="fl">
      <div className="gate">
        {!ready && <Loader2 size={18} />}
        {ready && setup && (
          <form onSubmit={(e) => { e.preventDefault(); if (name.trim() && can) void useMe.getState().start(name.trim(), login.trim(), pass); }}>
            <h1>მოგესალმებით</h1>
            <p className="lead">ჯერ არავინ არის დამატებული. თქვენ იქნებით ხელმძღვანელი და დაამატებთ სხვებს.</p>
            <input className="inp" aria-label="სახელი" placeholder="თქვენი სახელი" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <input className="inp" aria-label="მომხმარებელი" placeholder="მომხმარებელი" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} />
            <input className="inp" type="password" aria-label="პაროლი" placeholder="პაროლი (მინიმუმ 6)" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
            <button type="submit" className="primary" disabled={!name.trim() || !can}>დაწყება</button>
            {error && <p className="err">{error}</p>}
          </form>
        )}
        {ready && !setup && (
          <form onSubmit={(e) => { e.preventDefault(); if (can) void useMe.getState().signin(login.trim(), pass); }}>
            <h1>შესვლა</h1>
            <input className="inp" aria-label="მომხმარებელი" placeholder="მომხმარებელი" autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} autoFocus />
            <input className="inp" type="password" aria-label="პაროლი" placeholder="პაროლი" autoComplete="current-password" value={pass} onChange={(e) => setPass(e.target.value)} />
            <button type="submit" className="primary" disabled={!can}>შესვლა</button>
            {error && <p className="err">{error}</p>}
            <p className="fine">მომხმარებელს და პაროლს გაძლევთ ხელმძღვანელი.</p>
          </form>
        )}
        {!ready && error && <p className="err">{error}</p>}
      </div>
    </div>
  );
}
