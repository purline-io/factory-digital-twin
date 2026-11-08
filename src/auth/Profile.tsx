/**
 * Your own page (the avatar, top right): who you are, your username, a new password, signing out.
 */
import { useState } from 'react';
import { Check, LogOut } from 'lucide-react';
import { changePassword, ROLE_NAME, useMe } from './useMe';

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
      <div className="ivlist">
        <section className="ivwho"><span className="ivav">{me.name.slice(0, 1)}</span><div><b>{me.name}</b><small>{me.title || ROLE_NAME[me.role]}</small></div></section>
        <section>
          <div className="ivcard ivplain">
            <div className="ivrow"><span>თანამდებობა</span><small>{me.title || '—'}</small></div>
            <div className="ivrow"><span>წვდომა</span><small>{ROLE_NAME[me.role]}</small></div>
            <div className="ivrow"><span>მომხმარებელი</span><small>{me.login || '—'}</small></div>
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
  );
}
