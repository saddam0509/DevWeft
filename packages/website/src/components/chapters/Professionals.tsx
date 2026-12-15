// Story chapter 6 — for professionals (website-v2-story task 2.2;
// design.md path 6): the subscriptions you already pay for become lanes
// feeding one queue, roles assigned by merit and availability. Real tools
// are named in text only — no third-party logos ship (DW-001/DW-024).
// The composer (M6) and steering chat (M3, R-J06 mounts) play the two
// halves of this chapter: tick your tools into one queue, then watch an
// owner steer a worker mid-run.
import { SteeringChat } from '../modules/SteeringChat.tsx';
import { SubscriptionsComposer } from '../modules/SubscriptionsComposer.tsx';

export function Professionals() {
  return (
    <section className="wrap story-chapter" data-story-chapter="professionals" aria-labelledby="professionals-title">
      <h2 id="professionals-title">For professionals: every subscription you pay for, one queue</h2>
      <p className="story-lede">
        You already pay for Claude Code, Codex, OpenCode, Gemini CLI and Grok — plus
        a gateway like OmniRoute and local models. DevWeft feeds all of them into one
        queue and assigns each task by merit and availability: the architect plans,
        coders build, a reviewer checks.
      </p>
      <ul className="story-lanes">
        <li><strong>Architect</strong> — plans the work from any of your connected tools</li>
        <li><strong>Coders</strong> — workers on different providers, building in parallel</li>
        <li><strong>Reviewer</strong> — checks each result before it reaches you</li>
      </ul>
      <SubscriptionsComposer />
      <SteeringChat />
      <p className="story-note">
        DevWeft does not pool or share accounts, and respects each provider&rsquo;s
        terms — it coordinates the tools you sign into; it is not a way around them.
      </p>
    </section>
  );
}
