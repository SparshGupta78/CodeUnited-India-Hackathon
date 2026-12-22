"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { api, describe } from "@/lib/api";
import { LoadingPage, Pending } from "./loading";
import { Brand } from "./shared";

function suggestions(question: string) {
  if (/should we include|included at launch/i.test(question)) return ["Include it", "Leave it out"];
  if (/who .*provide|who .*supply|who .*set up/i.test(question))
    return ["I’ll provide it", "Please include this in your quote"];
  if (/date|deadline|go live/i.test(question)) return ["Flexible deadline"];
  if (/revision rounds/i.test(question)) return ["One round", "Two rounds", "Three rounds"];
  if (/budget|spending/i.test(question)) return ["Flexible budget", "Please suggest options"];
  return [];
}
export default function ClientQuestions({ token }: { token: string }) {
  const [questions, set] = useState<string[] | null>(null);
  const [answers, write] = useState<string[]>([]);
  const [error, fail] = useState("");
  const [done, finish] = useState(false);
  const [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    api
      .shared(token)
      .then(({ questions }) => {
        if (active) {
          set(questions);
          write(questions.map(() => ""));
        }
      })
      .catch((e) => {
        if (active) fail(describe(e));
      });
    return () => {
      active = false;
    };
  }, [token]);
  function change(i: number, value: string) {
    write((previous) => previous.map((a, n) => (n === i ? value : a)));
  }
  if (!questions && !error) return <LoadingPage label="Opening your questions" />;
  return (
    <main className="answer-page">
      <header className="sitebar">
        <Brand />
        <span className="eyebrow">Client questions</span>
      </header>
      <div className="answer-wrap">
        {done ? (
          <div role="status">
            <CheckCircle2 size={38} className="amber mb-6" />
            <h1>
              Answers sent<span className="amber">.</span>
            </h1>
            <p>Thank you. The person who shared this link can now see your answers.</p>
          </div>
        ) : !questions ? (
          <div role="alert">
            <h1>Link unavailable</h1>
            <p>{error}</p>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              wait(true);
              fail("");
              try {
                await api.answer(token, answers);
                finish(true);
                window.scrollTo(0, 0);
              } catch (error) {
                fail(describe(error));
              } finally {
                wait(false);
              }
            }}
          >
            <div className="eyebrow section-label">
              {questions.length} {questions.length === 1 ? "question" : "questions"}
            </div>
            <h1>
              Let’s confirm the details<span className="amber">.</span>
            </h1>
            <p>
              Answer what you can. You can send this form once. Leave out passwords and private
              information.
            </p>
            {questions.map((q, i) => (
              <section key={i}>
                <label htmlFor={"q" + i}>
                  <small>{String(i + 1).padStart(2, "0")}</small>
                  {q}
                </label>
                <div className="answer-chips">
                  {[...suggestions(q), "Not sure yet"].map((choice) => (
                    <button
                      key={choice}
                      type="button"
                      disabled={busy}
                      aria-pressed={answers[i] === choice}
                      onClick={() => change(i, choice)}
                    >
                      {choice}
                    </button>
                  ))}
                </div>
                <textarea
                  id={"q" + i}
                  readOnly={busy}
                  maxLength={1000}
                  rows={3}
                  value={answers[i] || ""}
                  onChange={(e) => change(i, e.target.value)}
                  placeholder="Write your answer…"
                />
              </section>
            ))}
            {error && <p role="alert">{error}</p>}
            <button
              className="pill primary"
              aria-busy={busy}
              disabled={busy || !answers.some((a) => a.trim())}
            >
              {busy ? <Pending label="Sending answers" /> : "Send answers"}
              {!busy && <ArrowUpRight size={17} />}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
