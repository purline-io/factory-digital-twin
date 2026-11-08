/**
 * ?me: the signed-in person's own page: who they are, their username, a new password, their
 * interview, and signing out. The owner also gets People and everyone's interviews.
 */
import { useState } from 'react';
import { Check, LogOut, MessagesSquare, Users } from 'lucide-react';
import { changePassword, ROLE_NAME, useMe } from './useMe';
import '@/interview/interview.css';

export default function Profile() {
  const me = useMe((x) => x.me)!;
  const [old, setOld] = useState('');
  const [pass, setPass] = useState('');
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async () => {
    setError(null);
    try {
      await changePassword(old, pass);
      setOld('');
      setPass('');
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <div className="iv ivall">
      <header className="ivtop">
        <div className="ivwho"><span className="ivav">{me.name.slice(0, 1)}</span><div><b>{me.name}</b><small>{me.title || ROLE_NAME[me.role]}</small></div></div>
        <a className="ivtag" href="./">აპი</a>
      </header>
      <div className="ivlist">
        <section>
          <h2>პროფილი</h2>
          <div className="ivcard ivplain">
            <div className="ivrow"><span>თანამდებობა</span><small>{me.title || '—'}</small></div>
            <div className="ivrow"><span>წვდომა</span><small>{ROLE_NAME[me.role]}</small></div>
            <div className="ivrow"><span>მომხმარებელი</span><small>{me.login || '—'}</small></div>
          </div>
        </section>
        <section>
          <h2>გვერდები</h2>
          <div className="ivacts">
            <a className="ivghost" href="?interview"><MessagesSquare size={14} /> ჩემი ინტერვიუ</a>
            {me.role === 'ceo' && <a className="ivghost" href="?flow&people"><Users size={14} /> ხალხი</a>}
            {me.role === 'ceo' && <a className="ivghost" href="?interview&all"><MessagesSquare size={14} /> ყველას ინტერვიუ</a>}
          </div>
        </section>
        {me.login && (
          <section>
            <h2>პაროლის შეცვლა</h2>
            <form className="ivcard ivplain ivform" onSubmit={(e) => { e.preventDefault(); if (pass) void save(); }}>
              <input type="password" aria-label="ძველი პაროლი" placeholder="ძველი პაროლი" autoComplete="current-password" value={old} onChange={(e) => setOld(e.target.value)} />
              <input type="password" aria-label="ახალი პაროლი" placeholder="ახალი პაროლი (მინიმუმ 6)" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} />
              <div className="ivacts"><button type="submit" className="ivprimary" disabled={!pass}>{saved ? <><Check size={14} /> შეიცვალა</> : 'შეცვლა'}</button></div>
            </form>
          </section>
        )}
        {error && <div className="iverr">{error}</div>}
        <section>
          <button type="button" className="ivghost" onClick={() => void useMe.getState().logout()}><LogOut size={14} /> გასვლა</button>
        </section>
      </div>
    </div>
  );
}
