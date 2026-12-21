import { ArrowDown, ArrowUp, ArrowUpRight, Plus, ShieldCheck, PanelTop } from "lucide-react";
import { Motion } from "@/components/landing";
import { SiteHeader } from "@/components/navigation/site-header";
import { Preview } from "@/components/preview";
import "./landing.css";
import "./service.css";

const steps = [
  [
    "01",
    "Bring the conversation",
    "Paste the client’s words from a chat or email. Include dates, budget and any promises you’ve already made.",
  ],
  [
    "02",
    "See what’s missing",
    "Check what’s confirmed and what needs a question. Select a quote to see exactly where your client mentioned it.",
  ],
  [
    "03",
    "Send a clear reply",
    "Pick the questions you need answered before you give a price. Copy a chat reply or a more formal email and send it yourself.",
  ],
];
const faq = [
  [
    "Can I try it before signing up?",
    "Yes. Paste a message into the preview to see a brief, a task list and a reply. Create an account when you want to save a project or edit the results.",
  ],
  [
    "What kinds of requests work well?",
    "BriefReady works best with English messages about websites, apps and design projects. It can miss unusual wording and anything agreed on a call, so check the draft against your own notes.",
  ],
  [
    "What happens to my client’s message?",
    "Previews aren’t saved. When you save a project, the message and edits stay in your account until you delete it. Archiving just moves it out of your active list.",
  ],
  [
    "Can I change the suggested work?",
    "Yes. Edit the brief, add tasks or remove questions you plan to ask on a call. You can always see the client’s original message and reset your changes.",
  ],
  [
    "Does BriefReady tell me what to charge?",
    "You set the price. BriefReady helps you spot decisions that could change it, such as who writes the copy or whether a booking needs to be confirmed online.",
  ],
  [
    "Will my client see my notes?",
    "No. Your brief and checklist stay in your account. You choose what to copy and where to send it.",
  ],
];
export default function Home() {
  return (
    <main id="top">
      <Motion />
      <SiteHeader />
      <section className="portal" aria-label="BriefReady">
        <div className="stage">
          <div className="inside" aria-hidden="true" />
          <div className="wash" />
          <div className="veil" />
          <div className="door left-door" />
          <div className="door right-door" />
          <div className="hero-content">
            <div className="hero-kicker eyebrow">
              <i />
              For freelancers &amp; studios
              <i />
            </div>
            <h1 aria-label="BriefReady">
              <span>Brief</span>
              <span>
                Ready<b>.</b>
              </span>
            </h1>
            <div className="intro">
              <p>
                Turn a client message into a project brief, a task list
                <br className="desktop-break" /> and the questions to ask before you quote.
              </p>
              <div className="actions">
                <a className="pill primary" href="/workspace/new">
                  Start a review <ArrowUpRight size={19} />
                </a>
                <a className="pill projects-link" href="#preview">
                  <PanelTop size={17} />
                  Try it now
                </a>
              </div>
            </div>
          </div>
          <div className="hero-base eyebrow">
            <a href="#how" className="flex items-center gap-3">
              <span className="down">
                <ArrowDown size={17} />
              </span>
              How it works
            </a>
            <span className="flex items-center gap-2">
              <ShieldCheck size={16} />
              Private by default
            </span>
          </div>
        </div>
      </section>
      <section id="how" className="statement fold">
        <div className="orbit" aria-hidden="true">
          <svg viewBox="0 0 500 500" fill="none">
            {Array.from({ length: 34 }, (_, i) => (
              <ellipse
                key={i}
                cx="250"
                cy="250"
                rx={200 - i * 1.4}
                ry={64 + i * 2.6}
                transform={"rotate(" + i * 5 + " 250 250)"}
                stroke={i < 19 ? "#e8913c" : "#6aa4a8"}
                strokeWidth=".8"
              />
            ))}
          </svg>
        </div>
        <div className="wrap">
          <div className="section-label eyebrow">How it works</div>
          <h2 data-reveal>
            Know what you’re agreeing to <em>before you quote.</em>
          </h2>
          <p className="how-detail" data-reveal>
            A client asks for a booking form. Do they need a simple way to request a time, or a calendar
            that confirms each appointment? That one answer can change the whole job.
          </p>
          <div className="steps">
            {steps.map(([n, title, desc]) => (
              <div key={n} data-reveal>
                <span className="numeral">{n}</span>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <Preview />
      <section className="fold" id="faq">
        <div className="wrap faq">
          <div>
            <div className="section-label eyebrow">FAQ</div>
            <h2>
              Good to
              <br />
              know<span className="amber">.</span>
            </h2>
          </div>
          <div>
            {faq.map(([q, a], i) => (
              <details key={q} data-reveal>
                <summary>
                  <span className="eyebrow amber">0{i + 1}</span>
                  {q}
                  <Plus size={22} />
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
      <footer className="fold">
        <div className="wrap flex flex-wrap justify-between items-center gap-8">
          <div>
            <h2>
              Got a message<span className="amber">?</span>
            </h2>
            <p>Keep each client’s brief, tasks and reply together.</p>
          </div>
          <a className="pill primary" href="/workspace/new">
            Start a review <ArrowUpRight size={19} />
          </a>
          <div className="footer-line eyebrow">
            <span>BriefReady &copy; {new Date().getFullYear()}</span>
            <a href="#top" className="flex items-center gap-2">
              Back to top <ArrowUp size={15} />
            </a>
          </div>
        </div>
        <div className="endmark" aria-hidden="true">
          BriefReady<span className="amber">.</span>
        </div>
      </footer>
    </main>
  );
}
