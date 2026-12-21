"use client";

import { useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Check,
  CircleAlert,
  FileText,
  ListChecks,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  ScanText,
  Trash2,
} from "lucide-react";
import { readiness, fields, fieldLabel, unknownValue, type Field, type Finding } from "@/lib/model";
import {
  type Entry,
  type Question,
  value,
  userEdit,
  activeTask,
  resetRow,
  resetTasks,
  briefText,
  checklistText,
  questions,
  replyText,
} from "@/lib/draft";
import { Source, Citations, type Location, type Locate } from "./source";
import { CopyBar } from "./copy";
import Modal from "./modal";
import { Breadcrumbs } from "./navigation/breadcrumbs";
import { projectStatus } from "@/lib/projects";
import type { Project, Analysis, Editor, Confirmation } from "@/lib/projects";
import { useEditor } from "./projects/use-editor";

const tabs = ["Breakdown", "Brief", "Checklist", "Reply"] as const;
type Tab = (typeof tabs)[number];
const icons = [ScanText, FileText, ListChecks, MessageSquare];
type Props = {
  project: Project;
  analysis: Analysis;
  onSaved: (editor: Editor, version: number) => void;
  editRequest: () => void;
  confirm: (options: Confirmation) => void;
};
function tool(label: string, icon: React.ReactNode, run: () => void, disabled = false) {
  return (
    <button className="icon" aria-label={label} title={label} onClick={run} disabled={disabled}>
      {icon}
    </button>
  );
}

function Status({ item }: { item: Finding }) {
  return (
    <span className={"status " + item.status.toLowerCase()}>
      {item.excluded
        ? "Left out by the client"
        : item.issue?.priority === 0
          ? "Conflicting instructions"
          : item.status}
    </span>
  );
}

export default function Review({ project, analysis, onSaved, editRequest, confirm }: Props) {
  const { message: source } = project;
  const { original, mode } = analysis;
  const [tab, setTab] = useState<Tab>("Breakdown");
  const { rows, setRows, list, setList, tone, setTone, format, setFormat, state, error, flush } =
    useEditor(project.id, project.version, analysis.editor, onSaved);
  const [editing, edit] = useState("");
  const [manualSection, setManualSection] = useState(false);
  const [selection, select] = useState<Location | null>(null);
  const [drawer, showDrawer] = useState(false);
  const [filter, setFilter] = useState("All");
  const [adding, setAdding] = useState<"brief" | "task" | "question" | null>(null);
  const [addition, setAddition] = useState("");
  const [field, setField] = useState<Field>("Deliverables");
  const partial = mode === "Partial";
  const { open, blockers, label } = readiness(original, partial);
  const selectedCount = list.filter((q) => q.selected && (q.edited ?? q.prompt).trim()).length;
  const preview = replyText(list, tone, format);
  const tasks = rows.filter(activeTask);
  const done = tasks.filter((t) => t.checked).length;
  const statuses = ["Confirmed", "Unclear", "Missing"];
  const sorted = original
    .slice()
    .sort(
      (a, b) =>
        (a.issue?.priority === 0 ? -1 : statuses.indexOf(a.status)) -
        (b.issue?.priority === 0 ? -1 : statuses.indexOf(b.status)),
    );
  const change = (id: string, patch: Partial<Entry>) =>
    setRows((old) => old.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const updateQuestion = (key: string, patch: Partial<Question>) =>
    setList((old) => old.map((q) => (q.key === key ? { ...q, ...patch } : q)));
  const locate: Locate = (row, q) => {
    select({ id: row.id, start: q.start, end: q.end });
    if (matchMedia("(max-width: 850px)").matches) showDrawer(true);
  };
  function jump(row: Finding) {
    showDrawer(false);
    setTab("Breakdown");
    setFilter("All");
    edit("");
    requestAnimationFrame(() => {
      const el = document.getElementById(row.id);
      el?.focus({ preventScroll: true });
      el?.scrollIntoView({ block: "center" });
    });
  }
  function switchTab(next: Tab) {
    setTab(next);
    edit("");
    select(null);
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById("tab-" + next)?.focus({ preventScroll: true }));
  }
  const sourceView = <Source text={source} rows={original} selected={selection} jump={jump} />;
  function reset() {
    const reply = tab === "Reply";
    confirm({
      title: "Reset " + tab.toLowerCase() + "?",
      detail: reply
        ? "Restore the original questions and their order and selection."
        : "This restores the original " +
          tab.toLowerCase() +
          " and its linked entries, including any task edits.",
      label: "Reset",
      action: () => {
        if (reply) setList(questions(original));
        else setRows(tab === "Brief" ? original : resetTasks(rows));
        edit("");
      },
    });
  }
  function addItem() {
    if (!addition.trim()) return;
    const id = "manual-" + crypto.randomUUID();
    if (adding === "question")
      setList((old) => [
        ...old,
        {
          key: id,
          priority: 7,
          prompt: addition.trim(),
          reason: "Added by you",
          selected: true,
          added: true,
        },
      ]);
    else
      setRows((old) => [
        ...old,
        {
          id,
          field: adding === "task" ? "Deliverables" : field,
          name: adding === "task" ? "Custom task" : "Note",
          status: "Missing",
          quotes: [],
          value: addition.trim(),
          added: true,
          task: adding === "task",
        },
      ]);
    setAdding(null);
    setAddition("");
  }
  function reorder(i: number, direction: number) {
    const copy = [...list];
    [copy[i], copy[i + direction]] = [copy[i + direction], copy[i]];
    setList(copy);
  }
  function entry(r: Entry) {
    const check = tab === "Checklist";
    const openEditor = editing === r.id;
    return (
      <div className="edit-row" key={r.id}>
        {check && (
          <input
            aria-label={"Complete " + value(r)}
            type="checkbox"
            checked={!!r.checked}
            onChange={() => change(r.id, { checked: !r.checked })}
          />
        )}
        <div className="flex-1 min-w-0">
          <div className="line-meta">
            {!check && <span>{r.name}</span>}
            {!r.added && !check && <Status item={r} />}
            {userEdit(r) && <span className="amber">Edited by you</span>}
          </div>
          {openEditor ? (
            <textarea
              maxLength={10000}
              autoFocus
              rows={2}
              aria-label={"Edit " + r.name}
              placeholder={unknownValue}
              value={r.edited ?? (r.value === unknownValue ? "" : r.value)}
              onChange={(e) => change(r.id, { edited: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Escape") edit("");
              }}
            />
          ) : (
            <div
              className={
                "entry-value " +
                (r.checked && check
                  ? "line-through text-secondary"
                  : value(r) === unknownValue
                    ? "text-secondary"
                    : "")
              }
            >
              {value(r)}
            </div>
          )}
          <Citations row={r} locate={locate} />
        </div>
        <div className="tools">
          {openEditor
            ? tool("Done", <Check />, () => edit(""))
            : tool("Edit " + r.name, <Pencil />, () => {
                setManualSection(!!userEdit(r));
                edit(r.id);
              })}
          {!r.added &&
            (userEdit(r) || r.skipTask) &&
            tool("Reset " + r.name, <RotateCcw />, () => {
              setRows((old) => old.map((row) => (row.id === r.id ? resetRow(r) : row)));
              edit("");
            })}
          {tool("Remove " + r.name, <Trash2 />, () => {
            change(r.id, check ? { skipTask: true } : { deleted: true });
            edit("");
          })}
        </div>
      </div>
    );
  }
  const add = (kind: NonNullable<typeof adding>) => (
    <button
      className="text-btn"
      onClick={() => {
        setAdding(kind);
        setAddition("");
        setField("Deliverables");
      }}
    >
      <Plus size={16} />
      Add {kind === "brief" ? "entry" : kind}
    </button>
  );
  const controls = (
    <div className="editor-controls">
      {add(tab === "Reply" ? "question" : tab === "Brief" ? "brief" : "task")}
      <button className="text-btn" onClick={reset}>
        <RotateCcw size={14} />
        Reset {tab.toLowerCase()}
      </button>
    </div>
  );

  return (
    <div className="review-shell">
      <div className="save-row">
        <Breadcrumbs project={project.title} section={tab} onProject={() => switchTab("Breakdown")} />
        <div role="status" className="flex items-center gap-2">
          {state === "Saved" && <Check size={14} />}{" "}
          {state === "Saving" ? "Saving…" : state === "Conflict" ? "Newer changes found" : state}
        </div>
      </div>
      {error && (
        <div className="notice" role="alert">
          {error}{" "}
          {state === "Conflict" ? (
            <button className="underline" onClick={() => location.reload()}>
              Reload
            </button>
          ) : (
            <button className="underline" onClick={() => flush()}>
              Retry save
            </button>
          )}
        </div>
      )}
      <div className="review-heading">
        <div>
          <div className="section-label eyebrow">
            {mode === "AI assisted" ? "Reviewed with AI" : "Project review"}
          </div>
          <h1>
            {project.title}
            <span className="amber">.</span>
          </h1>
          {project.client && <p className="text-secondary mt-3">{project.client}</p>}
        </div>
        <div className="readiness">
          <strong>
            {blockers ? (
              <CircleAlert size={17} />
            ) : !open.length && !partial ? (
              <Check size={17} />
            ) : null}
            {projectStatus(label)}
          </strong>
          <span>
            {open.length
              ? open.length + (open.length === 1 ? " question" : " questions") + " to ask"
              : "No open questions"}
            {blockers > 0 ? " · " + blockers + " before pricing" : ""}
          </span>
        </div>
      </div>
      {partial && (
        <p role="alert" className="notice">
          The extra AI check couldn’t finish. You can still review the brief and edit your reply.
        </p>
      )}
      <div className="review-grid">
        <aside>
          <div className="aside-title">
            <h2>Original request</h2>
            <button className="text-btn" disabled={state !== "Saved"} onClick={editRequest}>
              <Pencil size={14} />
              Edit
            </button>
          </div>
          {sourceView}
          <p className="hint">Select an underlined phrase to see where it appears in your review.</p>
          <div className="source-meta">
            <span className="eyebrow">{open.length ? "What to ask first" : "Before you quote"}</span>
            <p>{open[0]?.prompt ?? "Check the details against anything you agreed on a call."}</p>
            {open.length > 0 && (
              <button className="text-btn" onClick={() => switchTab("Reply")}>
                Review questions <ArrowRight size={15} />
              </button>
            )}
          </div>
        </aside>
        <div className="review-body min-w-0">
          <div className="tabstrip">
            <div className="mobile-source">
              <button
                className="text-btn"
                onClick={() => {
                  select(null);
                  showDrawer(true);
                }}
              >
                <ScanText size={16} />
                View original request
              </button>
              <button className="text-btn" disabled={state !== "Saved"} onClick={editRequest}>
                <Pencil size={14} />
                Edit
              </button>
            </div>
            <div role="tablist" aria-label="Review sections" className="tabs">
              {tabs.map((name, i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={name}
                    role="tab"
                    id={"tab-" + name}
                    aria-selected={tab === name}
                    tabIndex={tab === name ? 0 : -1}
                    aria-controls="panel"
                    onClick={() => switchTab(name)}
                    onKeyDown={(e) => {
                      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
                        e.preventDefault();
                        switchTab(tabs[(i + (e.key === "ArrowLeft" ? 3 : 1)) % 4]);
                      }
                    }}
                  >
                    <Icon size={16} />
                    {name}
                  </button>
                );
              })}
            </div>
          </div>
          <div id="panel" role="tabpanel" aria-labelledby={"tab-" + tab}>
            {tab === "Breakdown" && (
              <>
                <div className="subheading">
                  <h2>Request breakdown</h2>
                  <p>Check what the client asked for and what still needs an answer.</p>
                </div>
                <div className="filters">
                  {["All", ...statuses].map((s) => (
                    <button key={s} aria-pressed={s === filter} onClick={() => setFilter(s)}>
                      {s}{" "}
                      <span>
                        {s === "All" ? original.length : original.filter((r) => r.status === s).length}
                      </span>
                    </button>
                  ))}
                </div>
                {sorted
                  .filter((r) => filter === "All" || r.status === filter)
                  .map((r) => (
                    <div key={r.id} id={r.id} tabIndex={-1} className="finding">
                      <div className="line-meta">
                        <span>{fieldLabel(r.field)}</span>
                        <Status item={r} />
                      </div>
                      <h3>{r.name}</h3>
                      {r.issue ? <p>{r.issue.prompt}</p> : <p>{r.value}</p>}
                      <Citations row={r} locate={locate} />
                      {r.issue && (
                        <div className="reason">
                          {r.issue.priority < 5 ? "Ask before pricing" : "Follow-up"} · {r.issue.reason}
                        </div>
                      )}
                    </div>
                  ))}
                {filter !== "All" && !original.some((r) => r.status === filter) && (
                  <p className="empty">No {filter.toLowerCase()} items.</p>
                )}
                <div className="next-row">
                  <button className="pill primary small" onClick={() => switchTab("Brief")}>
                    Edit brief <ArrowRight size={15} />
                  </button>
                </div>
              </>
            )}
            {tab === "Brief" && (
              <>
                <div className="subheading">
                  <h2>Draft brief</h2>
                  <p>
                    Edit the details below to update your task list. Your client’s original message stays
                    the same.
                  </p>
                </div>
                {controls}
                {fields.map((group) => {
                  const entries = rows.filter((r) => r.field === group && !r.deleted);
                  return (
                    entries.length > 0 && (
                      <div key={group}>
                        <h3 className="group-label">{fieldLabel(group)}</h3>
                        {entries.map(entry)}
                      </div>
                    )
                  );
                })}
                {!rows.some((r) => !r.deleted) && (
                  <p className="empty">No entries. Add an entry or reset the brief.</p>
                )}
                <CopyBar
                  name="brief"
                  text={rows.some((r) => !r.deleted) ? briefText(rows, format) : ""}
                  format={format}
                  change={setFormat}
                />
              </>
            )}
            {tab === "Checklist" && (
              <>
                <div className="subheading">
                  <h2>Task checklist</h2>
                  <p>
                    {done} of {tasks.length} complete. Your additions are listed separately from work the
                    client requested.
                  </p>
                </div>
                {controls}
                {[false, true].map((manual) => {
                  const section = rows.filter((r) =>
                    r.id === editing && r.task
                      ? manualSection === manual
                      : activeTask(r) && !!userEdit(r) === manual,
                  );
                  return (
                    section.length > 0 && (
                      <div key={String(manual)}>
                        <h3 className="group-label">{manual ? "Edited by you" : "Confirmed work"}</h3>
                        {section.map(entry)}
                      </div>
                    )
                  );
                })}
                {!tasks.length && !editing && (
                  <p className="empty">No tasks yet. Add a task or check the brief.</p>
                )}
                {rows.some((r) => r.excluded && !r.deleted) && (
                  <div>
                    <h3 className="group-label">Left out by the client</h3>
                    {rows
                      .filter((r) => r.excluded && !r.deleted)
                      .map((r) => (
                        <p key={r.id} className="excluded">
                          {value(r)} {userEdit(r) && <span className="amber"> · Edited by you</span>}
                        </p>
                      ))}
                  </div>
                )}
                <CopyBar
                  name="checklist"
                  text={
                    tasks.length || rows.some((r) => r.excluded && !r.deleted)
                      ? checklistText(rows, format)
                      : ""
                  }
                  format={format}
                  change={setFormat}
                />
              </>
            )}
            {tab === "Reply" && (
              <>
                <div className="subheading">
                  <h2>Client reply</h2>
                  <p>
                    {selectedCount} of {list.length} selected. Only selected questions appear in your
                    reply.
                  </p>
                </div>
                {controls}
                {!list.length && (
                  <p className="empty">No open questions found. Add your own if needed.</p>
                )}
                {list.map((q, i) => (
                  <div key={q.key} className="edit-row question">
                    <input
                      type="checkbox"
                      aria-label={"Include question " + (i + 1)}
                      checked={q.selected}
                      onChange={() => updateQuestion(q.key, { selected: !q.selected })}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="line-meta">
                        {q.priority === 0
                          ? "Conflict"
                          : q.priority < 5
                            ? "Ask before pricing"
                            : "Follow-up"}
                        {(q.added || q.edited !== undefined) && (
                          <span className="amber">Edited by you</span>
                        )}
                      </div>
                      {editing === q.key ? (
                        <textarea
                          maxLength={10000}
                          autoFocus
                          rows={3}
                          aria-label="Question text"
                          value={q.edited ?? q.prompt}
                          onChange={(e) => updateQuestion(q.key, { edited: e.target.value })}
                        />
                      ) : (
                        <p className={!q.selected ? "text-secondary" : ""}>
                          {(q.edited ?? q.prompt).trim() || "Empty question · omitted"}
                        </p>
                      )}
                      <div className="reason">{q.reason}</div>
                    </div>
                    <div className="tools">
                      {editing === q.key
                        ? tool("Done", <Check />, () => edit(""))
                        : tool("Edit question " + (i + 1), <Pencil />, () => edit(q.key))}
                      {tool("Move up", <ArrowUp />, () => reorder(i, -1), i === 0)}
                      {tool("Move down", <ArrowDown />, () => reorder(i, 1), i === list.length - 1)}
                      {q.added &&
                        tool("Remove question", <Trash2 />, () =>
                          setList((old) => old.filter((item) => item.key !== q.key)),
                        )}
                    </div>
                  </div>
                ))}
                <div className="preview-heading">
                  <h3>Reply preview</h3>
                  <div className="segmented">
                    {(["Chat", "Email"] as const).map((t) => (
                      <button key={t} aria-pressed={tone === t} onClick={() => setTone(t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="preview">{preview || "Select a question to preview a reply."}</div>
                <CopyBar name="reply" text={preview} format={format} change={setFormat} />
              </>
            )}
          </div>
        </div>
      </div>
      {drawer && (
        <Modal title="Original request" drawer close={() => showDrawer(false)}>
          {sourceView}
        </Modal>
      )}
      {adding && (
        <Modal title={"Add " + (adding === "brief" ? "entry" : adding)} close={() => setAdding(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addItem();
            }}
          >
            {adding === "brief" && (
              <select
                aria-label="Brief section"
                className="field-select"
                value={field}
                onChange={(e) => setField(e.target.value as Field)}
              >
                {fields.map((f) => (
                  <option key={f} value={f}>
                    {fieldLabel(f)}
                  </option>
                ))}
              </select>
            )}
            <textarea
              maxLength={10000}
              autoFocus
              aria-label="New text"
              placeholder={
                adding === "question" ? "What else would you like to ask?" : "Describe the work…"
              }
              rows={4}
              value={addition}
              onChange={(e) => setAddition(e.target.value)}
            />
            <div className="actions justify-end mt-5">
              <button type="button" className="text-btn" onClick={() => setAdding(null)}>
                Cancel
              </button>
              <button className="pill small primary" disabled={!addition.trim()}>
                Add
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
