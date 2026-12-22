import type { Entry, Format, Question, Tone } from "./draft";
import type { Finding, Suggestion } from "./model";

export type Account = { id: string; name: string; email: string };
export type Session = { user: Account | null; ai: boolean };
export type Editor = { rows: Entry[]; list: Question[]; tone: Tone; format: Format };
export type AiCheck = {
  checkedAt: string;
  sourceLength: number;
  items: Suggestion[];
};
export type Analysis = {
  thread?: string;
  aiCheck?: AiCheck;
  mode: "Standard" | "AI assisted" | "Partial";
  original: Finding[];
  editor: Editor;
};
export type ActivityKind = "draft" | "review" | "partial" | "complete" | "answers" | "reply";
export type Activity = {
  id: string;
  projectId: string;
  title: string;
  kind: ActivityKind;
  date: string;
  read: boolean;
  open: number;
};
export type Inbox = { items: Activity[]; unread: number; asOf: string };
export type ProjectInfo = { title: string; client: string };
export type ProjectInput = ProjectInfo & {
  message: string;
  mode: "draft" | "standard" | "ai";
  consent?: boolean;
};
export type ProjectStats = {
  state: string;
  tasks: number;
  done: number;
  open: number;
};
export type ProjectSummary = ProjectInfo &
  ProjectStats & {
    id: string;
    version: number;
    archived: boolean;
    createdAt: string;
    updatedAt: string;
  };
export type Proposal = {
  assumptions: string;
  approval: string;
  timing: string;
  currency: string;
  amount: string;
  split: number[];
  provider: string;
  hours: string;
  rate: string;
  options: { label: string; low: string; high: string; enabled: boolean }[];
};
export type Project = ProjectSummary & {
  message: string;
  review: Analysis | null;
  history?: import("./progress").Revision[];
  shareUntil?: string;
  proposal?: Proposal;
};
export type ProjectList = { items: ProjectSummary[]; total: number; page: number; pages: number };
export type Confirmation = { title: string; detail: string; label: string; action: () => void };

// Only editable values cross the write boundary. Evidence, priorities and
// source-backed tasks are reconstructed from the stored review on the server.
export function editorChanges(editor: Editor) {
  const { rows, list, tone, format } = editor;
  return {
    tone,
    format,
    rows: rows.map((r) => ({
      id: r.id,
      edited: r.edited,
      checked: r.checked,
      deleted: r.deleted,
      skipTask: r.skipTask,
      ...(r.added ? { custom: { field: r.field, task: !!r.task, value: r.value } } : {}),
    })),
    list: list.map((q) => ({
      key: q.key,
      selected: q.selected,
      edited: q.edited,
      ...(q.added ? { custom: q.prompt } : {}),
    })),
  };
}

export function projectStatus(status: string) {
  if (status === "Ready to scope") return "Ready to plan";
  if (status === "Needs clarification") return "A few details to check";
  return status;
}
