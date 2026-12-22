"use client";
import { useEffect, useState } from "react";
import Modal from "../modal";
import { ArrowLeft, Printer, Save, Plus, X, FileWarning } from "lucide-react";
import type { Project, Proposal } from "@/lib/projects";
import { activeTask, value, type Entry } from "@/lib/draft";
import { api, describe } from "@/lib/api";
import { Breadcrumbs } from "../navigation/breadcrumbs";
import { Pending } from "../loading";
import { notify } from "../navigation/toasts";

function cell(text: string) {
  const safe = /^\s*[=+@\-\t\r]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function downloadTasks(rows: Entry[], title: string) {
  const lines = [
    ["Task", "Status"],
    ...rows.filter(activeTask).map((row) => [value(row), row.checked ? "Done" : "Open"]),
  ];
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + lines.map((row) => row.map(cell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = title + " - checklist.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const stages = ["Kickoff", "Review on staging", "Launch"];
function initial(project: Project): Proposal {
  const detail = (field: string) =>
    project
      .review!.editor.rows.filter(
        (row) =>
          row.field === field &&
          !row.deleted &&
          !row.excluded &&
          row.status === "Confirmed" &&
          !row.risk &&
          !/unlimited (?:edits|changes|revisions)/i.test(value(row)),
      )
      .map(value)
      .join("\n");
  return (
    project.proposal ?? {
      provider: "",
      currency: "INR",
      amount: "",
      rate: "",
      hours: "",
      options: [],
      split: [40, 40, 20],
      timing: detail("Timeline"),
      approval: detail("Approval"),
      assumptions: "",
    }
  );
}
export function ProposalView({
  project,
  close,
  saved,
}: {
  project: Project;
  close: () => void;
  saved: (p: Project) => void;
}) {
  const [data, edit] = useState(() => initial(project));
  const [pending, wait] = useState<"save" | "print" | null>(null);
  const busy = pending !== null;
  const [error, fail] = useState("");
  const [dirty, mark] = useState(false);
  const rows = project.review!.editor.rows;
  const work = rows.filter(activeTask).map(value);
  const exclusions = rows.filter((row) => row.excluded && !row.deleted).map(value);
  const unresolved = project.review!.original.filter((row) => row.issue).length;
  const money = (n: number) =>
    new Intl.NumberFormat(undefined, { style: "currency", currency: data.currency }).format(n);
  function set(patch: Partial<Proposal>) {
    mark(true);
    edit({ ...data, ...patch });
    fail("");
  }
  const low = +data.hours + data.options.reduce((total, o) => total + (o.enabled ? +o.low : 0), 0);
  const high = +data.hours + data.options.reduce((total, o) => total + (o.enabled ? +o.high : 0), 0);
  const validRange = data.options.every(
    (o) => !o.enabled || (o.low !== "" && o.high !== "" && +o.high >= +o.low),
  );
  const valid =
    data.split.reduce((a, b) => a + b, 0) === 100 &&
    data.split.every((n) => Number.isInteger(n) && n >= 0);
  const amount = Math.round(Number(data.amount) * 100);
  const first = Math.round((amount * data.split[0]) / 100);
  const throughSecond = Math.round((amount * (data.split[0] + data.split[1])) / 100);
  const payments = [first, throughSecond - first, amount - throughSecond];
  const [discard, setDiscard] = useState(false);
  function back() {
    if (busy) return;
    if (dirty) setDiscard(true);
    else close();
  }
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function save(print = false) {
    if (!valid || !validRange || busy) return;
    wait(print ? "print" : "save");
    fail("");
    try {
      const result = await api.proposal(project.id, project.version, data);
      mark(false);
      if (print) window.print();
      saved(result);
      notify("Proposal saved.");
    } catch (err) {
      fail(describe(err));
    } finally {
      wait(null);
    }
  }
  const number = (label: string, v: string, onChange: (n: string) => void) => (
    <label>
      {label}
      <input
        inputMode="decimal"
        value={v}
        onChange={(e) => {
          if (/^\d{0,10}(?:\.\d{0,2})?$/.test(e.target.value)) onChange(e.target.value);
        }}
      />
    </label>
  );
  return (
    <div className="proposal-page">
      {discard && (
        <Modal
          icon={FileWarning}
          destructive
          title="Discard proposal changes?"
          close={() => setDiscard(false)}
        >
          <p>Changes since your last save will be lost.</p>
          <div className="actions justify-end mt-6">
            <button type="button" className="text-btn" onClick={() => setDiscard(false)}>
              Keep editing
            </button>
            <button type="button" className="pill small primary" onClick={close}>
              Discard changes
            </button>
          </div>
        </Modal>
      )}
      <div className="proposal-actions">
        <Breadcrumbs project={project.title} onProject={back} section="Proposal" />
        <div className="actions">
          <button className="text-btn" disabled={busy} onClick={back}>
            <ArrowLeft size={15} />
            Back
          </button>
          <button
            aria-busy={pending === "save"}
            disabled={!valid || busy || !validRange}
            className="pill small"
            onClick={() => save()}
          >
            {pending === "save" ? (
              <Pending label="Saving" />
            ) : (
              <>
                <Save size={15} /> Save
              </>
            )}
          </button>
          <button
            disabled={!valid || busy || !validRange}
            className="pill small primary"
            aria-busy={pending === "print"}
            onClick={() => save(true)}
          >
            {pending === "print" ? (
              <Pending label="Preparing PDF" />
            ) : (
              <>
                <Printer size={15} /> Print / Save PDF
              </>
            )}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      <div className="proposal-grid">
        <section className="proposal-fields form-stack" inert={busy}>
          <div>
            <h2>Prepare a proposal</h2>
            <p>
              Only the paper preview is printed. Check the terms before sending.
              {unresolved > 0 ? " " + unresolved + " details still need your attention." : ""}
            </p>
          </div>
          <label>
            Prepared by
            <input
              maxLength={160}
              value={data.provider}
              onChange={(e) => set({ provider: e.target.value })}
            />
          </label>
          {(["timing", "assumptions", "approval"] as const).map((k, i) => (
            <label key={k}>
              {["Timeline", "Assumptions and responsibilities", "Approval criteria"][i]}
              <textarea
                maxLength={k === "assumptions" ? 5000 : 3000}
                rows={3}
                value={data[k]}
                onChange={(e) => set({ [k]: e.target.value })}
              />
            </label>
          ))}
          <div className="price-row">
            <label>
              Currency
              <select value={data.currency} onChange={(e) => set({ currency: e.target.value })}>
                {["INR", "USD", "EUR", "GBP"].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            {number("Your quote", data.amount, (amount) => set({ amount }))}
          </div>
          <details className="estimate">
            <summary>Estimate extra work</summary>
            <p>
              Enter your own hours and rate. Toggle options to see what changes. These estimates stay
              private.
            </p>
            <div className="price-row">
              {number("Hourly rate", data.rate, (rate) => set({ rate }))}
              {number("Base hours", data.hours, (hours) => set({ hours }))}
            </div>
            {data.options.map((o, i) => {
              const change = (fields: Partial<typeof o>) =>
                set({
                  options: data.options.map((row, index) => (index === i ? { ...row, ...fields } : row)),
                });
              return (
                <div className="what-if" key={i}>
                  <div className="flex gap-2 items-center">
                    <input
                      aria-label={"Include option " + (i + 1)}
                      type="checkbox"
                      checked={o.enabled}
                      onChange={(e) => change({ enabled: e.target.checked })}
                    />
                    <input
                      aria-label={"Option " + (i + 1)}
                      maxLength={160}
                      placeholder="Describe the extra work"
                      value={o.label}
                      onChange={(e) => change({ label: e.target.value })}
                    />
                    <button
                      aria-label={"Remove option " + (i + 1)}
                      onClick={() => set({ options: data.options.filter((_, n) => i !== n) })}
                    >
                      <X size={17} />
                    </button>
                  </div>
                  <div className="price-row">
                    {number("Minimum hours", o.low, (low) => change({ low }))}
                    {number("Maximum hours", o.high, (high) => change({ high }))}
                  </div>
                </div>
              );
            })}
            <button
              className="text-btn"
              disabled={data.options.length >= 12}
              onClick={() =>
                set({ options: [...data.options, { label: "", enabled: true, low: "", high: "" }] })
              }
            >
              <Plus size={15} />
              Add an option
            </button>
            {validRange ? (
              <p>
                {low}–{high} hours{" "}
                {data.rate &&
                  " · " + money(low * Number(data.rate)) + " – " + money(high * Number(data.rate))}
              </p>
            ) : (
              <p>Enter both estimates with the higher number last.</p>
            )}
          </details>
          <h3>Payment split</h3>
          {stages.map((stage, i) => (
            <label key={i}>
              {stage} (%)
              <input
                type="number"
                min="0"
                max="100"
                value={data.split[i]}
                onChange={(e) =>
                  set({
                    split: data.split.map((v, index) => (i === index ? Number(e.target.value) : v)),
                  })
                }
              />
            </label>
          ))}
          {!valid && <p role="alert">The three percentages must add up to 100.</p>}
        </section>
        <article className="paper">
          <small>{data.provider || "Project proposal"}</small>
          <h1>Statement of work</h1>
          <h2>{project.title}</h2>
          {project.client && <p>Prepared for {project.client}</p>}
          <h3>Work included</h3>
          {work.length ? (
            <ul>
              {work.map((v, i) => (
                <li key={i}>{v}</li>
              ))}
            </ul>
          ) : (
            <p>To be agreed</p>
          )}
          <div className="outside">
            <h3>Out of scope · Confirmed exclusions</h3>
            {exclusions.length ? (
              exclusions.map((v, i) => <p key={i}>{v}</p>)
            ) : (
              <p>No exclusions confirmed.</p>
            )}
          </div>
          <h3>Timeline</h3>
          <p>{data.timing || "To be agreed"}</p>
          <h3>Assumptions and responsibilities</h3>
          <p>{data.assumptions || "To be agreed"}</p>
          <h3>Approval criteria</h3>
          <p>{data.approval || "To be agreed"}</p>
          <h3>Payment schedule</h3>
          <p>Total fee · {data.amount ? money(Number(data.amount)) : "To be agreed"}</p>
          {stages.map((stage, i) => (
            <div className="payment" key={i}>
              <span>{stage}</span>
              <b>{data.split[i]}%</b>
              {data.amount && <span>{money(payments[i] / 100)}</span>}
            </div>
          ))}
        </article>
      </div>
    </div>
  );
}
