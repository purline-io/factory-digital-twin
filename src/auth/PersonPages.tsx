/**
 * The pages about people, inside the main app under the same top bar: your profile (the avatar),
 * and for the owner, People: one list of everyone, each with their interview and account. Your own interview is in Claude's panel.
 */
import PeoplePage from './PeoplePage';
import Profile from './Profile';
import { useMe } from './useMe';
import '@/flow/flow.css';
import '@/interview/interview.css';

export default function PersonPages({ tab, projects }: { tab: 'people' | 'me'; projects: { id: string; name: string }[] }) {
  const me = useMe((x) => x.me);
  if (tab === 'me') return <div className="iv ivin ivpage"><Profile /></div>;
  if (me?.role !== 'ceo') return null;
  return <PeoplePage projects={projects} />;
}
