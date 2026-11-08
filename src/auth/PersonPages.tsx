/**
 * The pages about people, inside the main app under the same top bar: your interview, your
 * profile (the avatar), and for the owner, People: everyone (add, usernames, passwords) beside
 * their interviews and the people the interviews named.
 */
import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import People from './People';
import Profile from './Profile';
import { useMe } from './useMe';
import '@/flow/flow.css';
import '@/interview/interview.css';

const Chat = lazy(() => import('@/interview/InterviewApp'));
const Overview = lazy(() => import('@/interview/InterviewApp').then((m) => ({ default: m.Overview })));

export default function PersonPages({ tab, projects }: { tab: 'people' | 'interview' | 'me'; projects: { id: string; name: string }[] }) {
  const me = useMe((x) => x.me);
  const wait = <p className="gk-wait"><Loader2 size={18} className="gk-spin" /></p>;
  if (tab === 'interview') return <Suspense fallback={wait}><Chat /></Suspense>;
  if (tab === 'me') return <div className="iv ivin ivpage"><Profile /></div>;
  if (me?.role !== 'ceo') return null;
  return (
    <div className="gk-peoplepage">
      <div className="fl"><People projects={projects} /></div>
      <div className="iv ivin ivpage"><Suspense fallback={wait}><Overview /></Suspense></div>
    </div>
  );
}
