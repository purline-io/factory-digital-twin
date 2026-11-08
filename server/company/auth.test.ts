import { describe, expect, it } from 'vitest';
import { CompanyStore } from './store';
import { hashPass, passOk } from './auth';

describe('usernames and passwords', () => {
  it('checks a password against its hash', () => {
    const h = hashPass('secret1');
    expect(passOk('secret1', h)).toBe(true);
    expect(passOk('secret2', h)).toBe(false);
    expect(passOk('secret1', null)).toBe(false);
  });

  it('finds a person by username in any case, keeps the password when they change, and never lists it', () => {
    const s = new CompanyStore(':memory:');
    const u = { id: 'a1', name: 'გიორგი', role: 'ceo' as const, title: 'დამფუძნებელი', projects: [], token: 't1', login: 'Giorgi', active: true, at: '2026-11-08' };
    s.saveUser(u);
    s.setPass('a1', hashPass('secret1'));
    s.saveUser({ ...u, title: 'Founder' });
    const f = s.userByLogin('giorgi');
    expect(f?.user.title).toBe('Founder');
    expect(passOk('secret1', f!.pass)).toBe(true);
    expect(s.loginTaken('GIORGI', 'b2')).toBe(true);
    expect(s.loginTaken('giorgi', 'a1')).toBe(false);
    expect(JSON.stringify(s.users())).not.toContain('pass');
    s.saveUser({ ...u, active: false });
    expect(s.userByLogin('giorgi')).toBeNull();
  });
});
