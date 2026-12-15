// Steering chat (website-v2-story M3, R-J05e; DW-003/DW-010/DW-021;
// ADR-021/028/035). A simulated owner ↔ architect ↔ worker steering
// conversation, typed out with a caret at a readable speed, with a
// skip-animation control and a replay control. Content mirrors the real
// R-K15 steering run (docs/research/evidence/steering-e2e-2026-12-14/
// README.md): the S1 case — an owner note posted while a task was still
// draft was delivered at attempt launch and acted on. The honest
// caveat from R-K15 finding F3 is kept in the caption: a note posted
// mid-run waits for the worker's next checkpoint, so delivery is not
// instant. Under prefers-reduced-motion the module starts in its
// fully-shown end state with no typing. No network, no media, no
// third-party logos — tools are named in text only.
import { useEffect, useState } from 'react';

type ChatRole = 'Owner' | 'Architect' | 'Worker' | 'System';

interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
}

const MESSAGES: readonly ChatMessage[] = [
  {
    id: 'system-lease',
    role: 'System',
    text: 'Task s1 leased to a worker on its own branch.',
  },
  {
    id: 'owner-note',
    role: 'Owner',
    text: 'Please make divide safe: when the divisor is zero, return null instead of throwing.',
  },
  {
    id: 'system-delivered',
    role: 'System',
    text: 'Operator note delivered at attempt launch.',
  },
  {
    id: 'worker-done',
    role: 'Worker',
    text: 'divide.js now exports safeDivide(a, b) { return b === 0 ? null : a / b; } — tests pass.',
  },
  {
    id: 'architect-review',
    role: 'Architect',
    text: 'Task awaiting review. Nothing merges until you say so.',
  },
];

const FULL_LENGTH = MESSAGES.reduce((sum, message) => sum + message.text.length, 0);
const TYPING_MS = 18;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function SteeringChat() {
  const [phase, setPhase] = useState<'typing' | 'shown'>('typing');
  const [typed, setTyped] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setPhase('shown');
      setTyped(FULL_LENGTH);
      return;
    }
    const timer = setInterval(() => {
      setTyped((current) => {
        if (current >= FULL_LENGTH) {
          clearInterval(timer);
          setPhase('shown');
          return current;
        }
        return current + 1;
      });
    }, TYPING_MS);
    return () => clearInterval(timer);
  }, []);

  const skip = () => {
    setPhase('shown');
    setTyped(FULL_LENGTH);
  };

  const replay = () => {
    if (prefersReducedMotion()) {
      setPhase('shown');
      setTyped(FULL_LENGTH);
      return;
    }
    setPhase('typing');
    setTyped(0);
  };

  let budget = typed;
  const visible: { message: ChatMessage; text: string }[] = [];
  for (const message of MESSAGES) {
    if (budget <= 0) break;
    const take = Math.min(budget, message.text.length);
    visible.push({ message, text: message.text.slice(0, take) });
    budget -= take;
  }

  const typing = phase === 'typing';

  return (
    <figure className="steering-chat app-frame" data-steering-chat data-phase={phase}>
      <div className="steering-bar" aria-hidden="true">
        <span className="steering-title">Steering — one task, three voices</span>
        <span className="steering-status">illustration</span>
      </div>

      <ol className="steering-transcript" aria-label="Steering conversation transcript">
        {visible.map((entry) => (
          <li
            className={`steering-bubble steering-bubble-${entry.message.role.toLowerCase()}`}
            key={entry.message.id}
            data-role={entry.message.role}
          >
            <span className="steering-role">{entry.message.role}</span>
            <span className="steering-text">{entry.text}</span>
          </li>
        ))}
        {typing ? (
          <li className="steering-bubble steering-bubble-typing" aria-hidden="true">
            <span className="steering-caret" aria-hidden="true" />
          </li>
        ) : null}
      </ol>

      <div className="steering-controls" role="group" aria-label="Steering animation controls">
        <button
          type="button"
          className="steering-btn"
          data-steering-skip
          onClick={skip}
          disabled={!typing}
        >
          Skip animation
        </button>
        <button type="button" className="steering-btn" data-steering-replay onClick={replay}>
          Replay
        </button>
      </div>

      <figcaption>
        <span className="module-illustration-label">Illustration</span> — Recreated from a real run (evidence: docs/research/evidence/steering-e2e-2026-12-14/README.md). A note posted
        while a task is running waits for the worker's next checkpoint, so steering is not
        instant.
      </figcaption>
    </figure>
  );
}
