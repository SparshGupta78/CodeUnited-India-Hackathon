import type {
  Account,
  Editor,
  Project,
  ProjectInfo,
  ProjectInput,
  ProjectList,
  Session,
  Inbox,
  Proposal,
} from "./projects";

import type { Finding } from "./model";
import { editorChanges } from "./projects";

export class RequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export function describe(error: unknown) {
  return error instanceof RequestError ? error.message : "Check your connection and try again.";
}

async function request<T>(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch("/api" + path, {
    method,
    credentials: "same-origin",
    cache: "no-store",
    headers: data === undefined ? {} : { "Content-Type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(24000)]) : AbortSignal.timeout(24000),
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json();
  if (!res.ok)
    throw new RequestError(res.status, body.error || "Something went wrong. Please try again.");
  return body as T;
}
export const api = {
  aiCheck: (id: string, version: number, consent: boolean) =>
    request<Project>("/projects/" + encodeURIComponent(id) + "/ai-check", "POST", { version, consent }),
  share: (id: string, version: number) =>
    request<{ token: string; expires: string }>("/projects/" + id + "/share", "POST", { version }),
  closeShare: (id: string) => request<void>("/projects/" + id + "/share", "DELETE", {}),
  shared: (token: string) => request<{ questions: string[] }>("/share/" + encodeURIComponent(token)),
  answer: (token: string, answers: string[]) =>
    request<void>("/share/" + encodeURIComponent(token), "POST", { answers }),
  activity: (id: string) =>
    request<{ id?: string; version: number; kind?: string }>("/projects/" + id + "/activity"),
  followup: (id: string, version: number, text: string) =>
    request<Project>("/projects/" + id + "/replies", "POST", { version, text }),
  proposal: (id: string, version: number, proposal: Proposal) =>
    request<Project>("/projects/" + id + "/proposal", "PUT", { version, proposal }),
  preview: (message: string) => request<{ findings: Finding[] }>("/preview", "POST", { message }),
  notifications: (signal?: AbortSignal) => request<Inbox>("/notifications", "GET", undefined, signal),
  markRead: (data: { id: string } | { through: string }) =>
    request<void>("/notifications", "PATCH", data),
  session: (signal?: AbortSignal) => request<Session>("/session", "GET", undefined, signal),
  authenticate: (data: { email: string; password: string; name?: string }) =>
    request<{ user: Account }>(data.name !== undefined ? "/auth/register" : "/auth/login", "POST", data),
  logout: () => request<void>("/auth/logout", "POST", {}),
  projects: (query: string, archived: boolean, page: number, signal: AbortSignal) => {
    const params = new URLSearchParams({ query, archived: String(archived), page: String(page) });
    return request<ProjectList>("/projects?" + params, "GET", undefined, signal);
  },
  create: (input: ProjectInput) => request<Project>("/projects", "POST", input),
  project: (id: string, signal: AbortSignal) =>
    request<Project>("/projects/" + encodeURIComponent(id), "GET", undefined, signal),
  update: (id: string, version: number, patch: Partial<ProjectInfo> & { archived?: boolean }) =>
    request<Project>("/projects/" + id, "PATCH", { version, ...patch }),
  revise: (id: string, version: number, input: ProjectInput) =>
    request<Project>("/projects/" + id + "/request", "PUT", { version, request: input }),
  saveEditor: (id: string, version: number, editor: Editor) =>
    request<{ version: number; updatedAt: string; activityChanged: boolean }>(
      "/projects/" + id + "/editor",
      "PUT",
      {
        version,
        ...editorChanges(editor),
      },
    ),
  remove: (id: string, version: number) => request<void>("/projects/" + id, "DELETE", { version }),
};
