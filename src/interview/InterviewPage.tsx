/**
 * The interview link (?interview): only the interview, over the whole screen. The person signs in
 * with the username and password the owner gave them, and Claude starts asking.
 */
import AgentPanel from '@/agent/AgentPanel';
import '@/styles/glass.css';

export default function InterviewPage() {
  return (
    <div className="app gk-layer">
      <div className="hud ui-hud">
        <AgentPanel solo />
      </div>
    </div>
  );
}
