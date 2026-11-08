/**
 * The chat with Claude: a panel on the right, over everything, opened from the top bar. Two modes:
 * საუბარი (ask anything) and ინტერვიუ (Claude interviews you about your work; it opens there on
 * its own until your interview is done).
 * Claude works through Pourline's doors on the server; when it wants to change the company it
 * asks here first (an approval card: Yes / No). When it opens a screen or a draft, the app follows.
 */
import { Fragment, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { ArrowUp, BookOpen, Check, ChevronDown, Clock, Eye, ListChecks, Loader2, Paperclip, RotateCcw, ShieldQuestion, Sparkles, Sun, MessageSquare, ClipboardList, PanelRightOpen, PanelRightClose, Maximize2, Minimize2 } from 'lucide-react';
import { useMe } from '@/auth/useMe';
import { useGrafikUi } from '@/grafik/useGrafikUi';
import { uploadFile, useGrafik } from '@/grafik/useGrafik';
import { THINKING, useAgent, type ChatMessage } from './useAgent';
import './agent.css';

const Interview = lazy(() => import('@/interview/InterviewApp'));

const STARTERS = [
  { text: 'დილის მიმოხილვა', icon: Sun, tone: 'blue' },
  { text: 'რომელი პროექტი აგვიანებს?', icon: Clock, tone: 'red' },
  { text: 'დღევანდელი შეჯამება', icon: ListChecks, tone: 'green' },
  { text: 'ჩვენი ჟურნალი ნახე: როგორ ვმუშაობთ?', icon: BookOpen, tone: 'amber' },
] as const;

const PLACE: Record<string, string> = { map: 'პროექტები', factory: 'საწარმო', site: 'პროექტები', plant: 'ქარხანა', people: 'ხალხი', me: 'პროფილი' };

/** Claude's mark: a dark tile with a light spark; it breathes while Claude works. */
export function ClaudeMark({ busy = false, big = false }: { busy?: boolean; big?: boolean }) {
  return (
    <span className={clsx('agent-mark', busy && 'is-busy', big && 'is-big')} aria-hidden>
      <Sparkles size={big ? 22 : 15} />
    </span>
  );
}

/** solo: the interview link; only the interview, over the whole screen. */
export default function AgentPanel({ solo = false }: { solo?: boolean }) {
  const open = useAgent((s) => s.open) || solo;
  const full = useAgent((s) => s.full) || solo;
  const messages = useAgent((s) => s.messages);
  const busy = useAgent((s) => s.busy);
  const storedMode = useAgent((s) => s.mode);
  const mode = solo ? 'interview' : storedMode;
  const doing = useAgent((s) => s.doing);
  const me = useMe((s) => s.me);
  const tab = useGrafikUi((s) => s.tab);
  const focus = useGrafikUi((s) => s.focus);
  const focusName = useGrafik((s) => s.state?.projects.find((p) => p.id === focus)?.name);
  const place = tab === 'site' && focusName ? focusName : PLACE[tab];
  const { send, setOpen, setMode, setFull, reset } = useAgent.getState();
  const [draft, setDraft] = useState('');
  const [attaching, setAttaching] = useState(false);
  const [files, setFiles] = useState<{ name: string; id: string }[]>([]);
  const attach = async (f: File) => {
    setAttaching(true);
    try {
      const up = await uploadFile(f);
      setFiles((x) => [...x, { name: up.name, id: up.file }]);
      input.current?.focus();
    } catch (err) {
      useGrafik.getState().say(`ფაილი ვერ აიტვირთა: ${(err as Error).message}`);
    } finally {
      setAttaching(false);
    }
  };
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [messages, doing, open]);
  useEffect(() => {
    if (open && mode === 'chat') input.current?.focus();
  }, [open, mode]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !solo && (useAgent.getState().full ? setFull(false) : setOpen(false));
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen, setFull, solo]);

  if (!open)
    return (
      <aside className="agent-rail" aria-label="Claude">
        <button type="button" className="agent-rail-open" onClick={() => setOpen(true)} title="Claude-ის გაშლა" aria-label="Claude-ის გაშლა">
          <ClaudeMark busy={busy} />
        </button>
        <button type="button" className={clsx('agent-rail-btn', mode === 'chat' && 'is-on')} onClick={() => (setMode('chat'), setOpen(true))} title="საუბარი" aria-label="საუბარი">
          <MessageSquare size={17} />
        </button>
        <button type="button" className={clsx('agent-rail-btn', mode === 'interview' && 'is-on')} onClick={() => (setMode('interview'), setOpen(true))} title="ინტერვიუ" aria-label="ინტერვიუ">
          <ClipboardList size={17} />
        </button>
        <span className="agent-grow" />
        <button type="button" className="agent-rail-btn" onClick={() => setOpen(true)} title="გაშლა" aria-label="გაშლა">
          <PanelRightOpen size={17} />
        </button>
      </aside>
    );
  const submit = (text = draft) => {
    if ((!text.trim() && !files.length) || busy) return;
    void send(`${files.map((f) => `[მიმაგრებული ფაილი: ${f.name}, id=${f.id}]\n`).join('')}${text}`);
    setDraft('');
    setFiles([]);
  };
  const first = me?.name.split(/\s+/)[0];
  const lastId = messages[messages.length - 1]?.id;
  return (
    <aside className={clsx('agent', full && 'is-full', solo && 'is-solo')} aria-label="Claude">
      <header className="agent-head">
        <ClaudeMark busy={busy} />
        <div className="agent-who">
          <b>Claude</b>
          <span className={clsx('agent-state', busy && 'is-busy')}>
            <i />
            {busy ? (doing ?? 'მუშაობს') : 'მზადაა'}
          </span>
        </div>
        {!solo && (
          <>
        <div className="agent-modes" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'chat'} className={clsx(mode === 'chat' && 'is-on')} onClick={() => setMode('chat')}>საუბარი</button>
          <button type="button" role="tab" aria-selected={mode === 'interview'} className={clsx(mode === 'interview' && 'is-on')} onClick={() => setMode('interview')}>ინტერვიუ</button>
        </div>
        <button type="button" className="ui-icon-btn agent-full-btn" onClick={() => setFull(!full)} aria-label={full ? 'პატარა' : 'მთელ ეკრანზე'} title={full ? 'პატარა' : 'მთელ ეკრანზე'}>
          {full ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
        {mode === 'chat' && messages.length > 0 && (
          <button type="button" className="ui-icon-btn" onClick={reset} aria-label="ახალი საუბარი" title="ახალი საუბარი">
            <RotateCcw size={15} />
          </button>
        )}
        <button type="button" className="ui-icon-btn" onClick={() => (setFull(false), setOpen(false))} aria-label="ჩაკეცვა" title="ჩაკეცვა (Esc)">
          <PanelRightClose size={16} />
        </button>
          </>
        )}
      </header>
      {mode === 'interview' ? (
        <Suspense fallback={<div className="agent-step is-on"><Loader2 size={14} className="agent-spin" />იტვირთება</div>}>
          <Interview compact />
        </Suspense>
      ) : (
        <>
          <div className="agent-list" ref={list} aria-live="polite">
            {messages.length === 0 && (
              <div className="agent-empty">
                <div className="agent-hello">
                  <h3>გამარჯობა{first ? `, ${first}` : ''}</h3>
                  <p>ვხედავ პროექტებს, საწარმოს და ჟურნალს. ვაანალიზებ და ვგეგმავ; ვცვლი მხოლოდ თქვენი თანხმობით.</p>
                </div>
                <div className="agent-starters">
                  {STARTERS.map((s) => (
                    <button key={s.text} type="button" onClick={() => submit(s.text)}>
                      <em className={`is-${s.tone}`}><s.icon size={16} /></em>
                      {s.text}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) =>
              m.role === 'approval' ? (
                <Approval key={m.id} m={m} />
              ) : m.role === 'user' ? (
                <div key={m.id} className="agent-msg is-user">
                  {m.text.replace(/\[მიმაგრებული ფაილი: (.+?), id=[^\]]+\]/g, 'ფაილი: $1')}
                </div>
              ) : (
                <Fragment key={m.id}>
                  {(!!m.steps?.length || (busy && m.id === lastId)) && <Steps steps={m.steps ?? []} live={busy && m.id === lastId} />}
                  {m.text && (
                    <div className={clsx('agent-msg is-bot', m.failed && 'is-failed')}>
                      <Rich text={m.text} />
                    </div>
                  )}
                </Fragment>
              ),
            )}
          </div>
          <form
            className="agent-input"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {files.length > 0 && (
              <div className="agent-files">
                {files.map((f) => (
                  <span key={f.id}>
                    <Paperclip size={13} /> {f.name}
                    <button type="button" onClick={() => setFiles((x) => x.filter((y) => y.id !== f.id))} aria-label={`მოხსნა: ${f.name}`}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <textarea
              id="agent-input"
              ref={input}
              rows={1}
              value={draft}
              placeholder="ჰკითხეთ ან დაავალეთ Claude-ს…"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  submit();
                }
              }}
              aria-label="თქვენი კითხვა"
            />
            <div className="agent-input-row">
              <label className="agent-attach" title="ფაილის მიმაგრება">
                <input
                  type="file"
                  aria-label="ფაილის მიმაგრება"
                  disabled={busy || attaching}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void attach(f);
                  }}
                />
                {attaching ? <Loader2 size={14} className="agent-spin" /> : <Paperclip size={14} />}
                ფაილი
              </label>
              {place && (
                <span className="agent-sees" title="Claude ხედავს, რა გაქვთ ეკრანზე">
                  <Eye size={14} />
                  {place}
                </span>
              )}
              <span className="agent-grow" />
              <button type="submit" className="agent-send" disabled={busy || (!draft.trim() && !files.length)} aria-label="გაგზავნა">
                {busy ? <Loader2 size={17} className="agent-spin" /> : <ArrowUp size={17} />}
              </button>
            </div>
          </form>
        </>
      )}
    </aside>
  );
}

/** What Claude did for an answer: live while it works, then folded into one line. */
function Steps({ steps, live }: { steps: string[]; live: boolean }) {
  const [unfold, setUnfold] = useState(false);
  const shown = live || unfold;
  const rows = live && !steps.length ? [THINKING] : steps;
  return (
    <div className={clsx('agent-steps', live && 'is-live')}>
      {!live && (
        <button type="button" className="agent-steps-sum" aria-expanded={unfold} onClick={() => setUnfold(!unfold)}>
          <Check size={13} />
          {steps.length} ნაბიჯი
          <ChevronDown size={13} className={clsx(unfold && 'is-up')} />
        </button>
      )}
      {shown &&
        rows.map((s, i) => {
          const now = live && i === rows.length - 1;
          return (
            <div key={i} className={clsx('agent-step', now && 'is-on')}>
              {now ? <Loader2 size={13} className="agent-spin" /> : <Check size={13} />}
              {s}
            </div>
          );
        })}
    </div>
  );
}

/** Claude wants to change the company: the user says yes or no. */
function Approval({ m }: { m: ChatMessage }) {
  const a = m.approval!;
  const { answer } = useAgent.getState();
  return (
    <div className={clsx('agent-approve', a.answer === 'yes' && 'is-yes', a.answer === 'no' && 'is-no')} role="group" aria-label="დადასტურება">
      <span className="agent-approve-k">
        <ShieldQuestion size={14} />
        {a.answer === 'yes' ? ('დადასტურდა') : a.answer === 'no' ? ('არ გაკეთდა') : 'Claude გეკითხებათ'}
      </span>
      <b>{a.title}</b>
      {a.detail && <p>{a.detail}</p>}
      {(a.answer === 'ask' || a.answer === 'sending') && (
        <div className="agent-approve-btns">
          <button type="button" className="ui-btn" onClick={() => void answer(a.id, false)} disabled={a.answer === 'sending'}>
            {'არა'}
          </button>
          <button type="button" className="ui-btn ui-btn-primary" onClick={() => void answer(a.id, true)} disabled={a.answer === 'sending'}>
            <Check size={15} />
            {'კი, გავაკეთოთ'}
          </button>
        </div>
      )}
    </div>
  );
}

const LIST_LINE = /^\s*([-*•]|\d+\.)\s+/;

/** Plain text with paragraphs, "- " lists, "| a | b |" tables and **bold**: what the agent writes. */
function Rich({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/);
  return (
    <>
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines.length > 1 && lines.every((l) => l.trim().startsWith('|'))) return <Table key={i} lines={lines} />;
        // Lines before the list (its title) are a paragraph of their own.
        const first = lines.findIndex((l) => LIST_LINE.test(l));
        const text = first < 0 ? lines : lines.slice(0, first);
        const items = first < 0 ? [] : lines.slice(first);
        return (
          <Fragment key={i}>
            {text.length > 0 && <p>{text.map((l, j) => (j ? [<br key={j} />, bold(l)] : bold(l)))}</p>}
            {items.length > 0 && (
              <ul>
                {items.map((l, j) => (
                  <li key={j}>{bold(l.replace(LIST_LINE, ''))}</li>
                ))}
              </ul>
            )}
          </Fragment>
        );
      })}
    </>
  );
}

function Table({ lines }: { lines: string[] }) {
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const rows = lines.filter((l) => !/^[\s|:-]+$/.test(l)).map(cells);
  const [head, ...body] = rows;
  return (
    <table className="agent-table">
      <thead>
        <tr>
          {head?.map((c, j) => (
            <th key={j}>{bold(c)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {body.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j}>{bold(c)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function bold(s: string): ReactNode[] {
  return s.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
}
