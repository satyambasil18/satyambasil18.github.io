// "Take a brief": three made-up briefs, three design decisions each.
const BRIEFS = [
  { name: 'Invoices', ask: 'A finance team keys in 1,000 scanned invoices a day. Every figure must be traceable to the page it came from.', steps: [
    ['How do you read the pages?', [
      ['Send each page to a large language model', 1, 'It reads well, but it won’t reliably tell you where on the page a figure came from.'],
      ['Document AI first, then a language model', 2, 'Document AI returns fields with positions and confidence. The model handles what’s left.'],
      ['One fixed template per supplier', 0, 'This breaks every time a supplier changes its layout.']]],
    ['Where does it run?', [
      ['Serverless functions and containers', 2, 'Invoices arrive in bursts, so you pay for bursts and nothing in between.'],
      ['A GPU cluster that is always on', 0, 'You’d pay all night for a job that takes minutes.'],
      ['One large virtual machine', 1, 'It works on day one, then month-end arrives and the queue backs up.']]],
    ['What happens to doubtful results?', [
      ['Post them and fix errors later', 0, 'Wrong figures in the ledger cost more than the automation saves.'],
      ['A person checks every invoice', 1, 'It’s safe, but you’ve only moved the typing to a different screen.'],
      ['Only low-confidence fields go to a person', 2, 'People spend their time where the system is unsure.']]]] },
  { name: 'HR answers', ask: 'Staff in several countries ask HR the same policy questions all day. Policies change every month.', steps: [
    ['How does it know the policies?', [
      ['Fine-tune a model on the handbook', 0, 'The model would be out of date by next month, and it can’t cite a page.'],
      ['Search the policies, then answer from them', 2, 'Retrieval stays current when a policy changes, and each answer can show its source.'],
      ['Paste the handbook into every prompt', 1, 'Fine for ten pages. Slow and expensive for a thousand.']]],
    ['How do you know it’s right?', [
      ['Test against questions HR has already answered', 2, 'A golden set gives you a score before launch and after every change.'],
      ['Ask a few colleagues to try it', 1, 'Useful feedback, but not something you can measure twice.'],
      ['Wait for complaints', 0, 'People who get a wrong answer rarely write in. They just stop using it.']]],
    ['Someone asks about a colleague’s salary.', [
      ['Tell the model not to answer in the prompt', 0, 'A prompt is a request, not a lock.'],
      ['Block the word “salary”', 1, 'It also blocks the person asking when payday is.'],
      ['Search only what that person may see', 2, 'Access is checked before retrieval, so the model never holds the data.']]]] },
  { name: 'Agents', ask: 'A manufacturer wants agents that read an enquiry, check stock and draft a quote for the sales team.', steps: [
    ['How do you split the work?', [
      ['One agent with every tool', 1, 'It demos well, then picks the wrong tool and is hard to debug.'],
      ['Separate agents, each with a small job', 2, 'Each one can be tested, limited and replaced by itself.'],
      ['Twelve agents that debate each other', 0, 'Slow, costly, and nobody can say who decided the price.']]],
    ['How do agents reach the stock system?', [
      ['A shared admin account', 0, 'One leaked key opens everything, and the log can’t say who did what.'],
      ['Each agent has its own identity, through a gateway', 2, 'Every call is limited, logged and tied to one agent.'],
      ['A nightly export to a spreadsheet', 1, 'Safe, but the quote may promise stock that sold this morning.']]],
    ['Who sends the quote?', [
      ['The agent, straight to the customer', 0, 'A wrong price is now a commitment.'],
      ['A salesperson, after checking the draft', 2, 'The slow work is gone and a person still owns the price.'],
      ['The agent, for small orders from day one', 1, 'A good second phase, once the accuracy is proven.']]]] }
];

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

export function mountBriefs(host) {
  if (!host) return;
  let b = 0;
  const tabs = el('div', 'tabs'), stage = el('div', 'stage');
  tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Choose a brief');
  BRIEFS.forEach((x, i) => { const t = el('button', '', x.name); t.type = 'button'; t.onclick = () => { b = i; start(); }; tabs.append(t); });
  host.append(tabs, stage);

  function start() {
    [...tabs.children].forEach((t, i) => t.setAttribute('aria-pressed', i === b));
    stage.replaceChildren(el('p', 'ask', BRIEFS[b].ask)); step(0, 0);
  }
  function step(i, score) {
    const [question, options] = BRIEFS[b].steps[i], box = el('div', 'q');
    box.append(el('p', 'question', question));
    const list = el('div', 'opts'), say = el('p', 'say'); say.setAttribute('role', 'status');
    options.forEach(([text, pts, why]) => {
      const o = el('button', 'opt', text); o.type = 'button';
      o.onclick = () => {
        [...list.children].forEach(c => { c.disabled = true; }); o.classList.add(['bad', 'ok', 'good'][pts]);
        say.textContent = `${['That would hurt.', 'Workable.', 'Good call.'][pts]} ${why}`;
        const total = score + pts, last = i === BRIEFS[b].steps.length - 1, next = el('button', 'btn', last ? 'See the review' : 'Next decision'); next.type = 'button';
        next.onclick = () => { last ? finish(total) : swap(() => step(i + 1, total)); }; box.append(next); next.focus({ preventScroll: true });
      };
      list.append(o);
    });
    box.append(list, say); stage.querySelector('.q')?.remove(); stage.append(box);
  }
  const swap = f => { f(); stage.querySelector('.opt')?.focus({ preventScroll: true }); };
  function finish(s) {
    const box = el('div', 'q'), line = s === 6 ? 'Ready to build. That’s the design I’d put in front of a customer too.' : s >= 4 ? 'Close. One more review and it’s ready to build.' : 'Back to the drawing board. The good news is that paper is cheap.';
    box.append(el('p', 'score', `${s} of 6`), el('p', '', line));
    const again = el('button', 'btn', 'Try this brief again'); again.type = 'button'; again.onclick = start; box.append(again);
    stage.querySelector('.q')?.remove(); stage.append(box); again.focus({ preventScroll: true });
  }
  start();
}
