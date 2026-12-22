"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CircleHelp, LayoutGrid, LogOut, ArrowLeft, Plus, ChevronDown } from "lucide-react";
import { eventName, repository, team } from "@/lib/site";
import { api, describe } from "@/lib/api";
import type { Account, Session } from "@/lib/projects";
import { Brand } from "./shared";
import SignIn from "./auth/sign-in";
import Modal from "./modal";
import { usePathname } from "next/navigation";
import { LoadingPage, Pending } from "./loading";
import { Notifications } from "./navigation/notifications";
import { Commands } from "./navigation/commands";
import { Toasts } from "./navigation/toasts";

const WorkspaceContext = createContext<{ user: Account; ai: boolean } | null>(null);
export function useAccount() {
  const session = useContext(WorkspaceContext);
  if (!session) throw Error("Workspace is missing");
  return session;
}
function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const parts = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return parts
    .map((word) => Array.from(word)[0])
    .join("")
    .toUpperCase();
}

export default function Workspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [dialog, setDialog] = useState<"help" | "account" | null>(null);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    api
      .session(controller.signal)
      .then(setSession)
      .catch((err) => {
        if (!controller.signal.aborted) setError(describe(err));
      });
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => {
      controller.abort();
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  async function logout() {
    setLeaving(true);
    try {
      await api.logout();
      location.replace("/workspace");
    } catch (err) {
      setLeaving(false);
      setError(describe(err));
    }
  }
  return (
    <main className="workspace">
      <header className="sitebar">
        <Brand />
        {session?.user ? (
          <>
            <nav className="project-links" aria-label="Workspace">
              <a href="/workspace" aria-current={path === "/workspace" ? "page" : undefined}>
                <LayoutGrid size={16} /> Projects
              </a>
              {path !== "/workspace/new" && path !== "/workspace" && (
                <a className="quick-new" href="/workspace/new">
                  <Plus size={16} /> New project
                </a>
              )}
            </nav>
            <div className="workspace-links">
              <Commands />
              <Notifications />
              <button
                className="help-btn"
                aria-label="Help"
                title="Review guide"
                aria-haspopup="dialog"
                onClick={() => setDialog("help")}
              >
                <CircleHelp size={19} />
              </button>
              <button
                className="account-btn"
                aria-label="Account"
                aria-haspopup="dialog"
                title={session.user.name}
                onClick={() => setDialog("account")}
              >
                <span className="avatar">{initials(session.user.name)}</span>
                <span className="account-name">{session.user.name}</span>
                <ChevronDown size={14} />
              </button>
            </div>
          </>
        ) : (
          <a className="pill small" href="/">
            <ArrowLeft size={14} />
            Home
          </a>
        )}
      </header>
      {error && !session ? (
        <div className="workspace-state">
          <p role="alert">{error}</p>
          <button className="pill small" onClick={() => location.reload()}>
            Try again
          </button>
        </div>
      ) : !session ? (
        <LoadingPage label="Opening your workspace" />
      ) : !session.user ? (
        <SignIn
          initialRegister={path === "/workspace/new"}
          onSuccess={(user) => setSession({ ...session, user })}
        />
      ) : (
        <WorkspaceContext.Provider value={{ user: session.user, ai: session.ai }}>
          {children}
        </WorkspaceContext.Provider>
      )}
      <Toasts />
      {dialog === "account" && session?.user && (
        <Modal title="Your account" close={() => setDialog(null)}>
          <h3>{session.user.name}</h3>
          <p className="mt-1">{session.user.email}</p>
          <p className="my-5">
            Projects are saved to this account. Finish saving any outstanding edits before you sign out.
          </p>
          {error && <p role="alert">{error}</p>}
          <button className="pill small" disabled={leaving} aria-busy={leaving} onClick={logout}>
            {leaving ? (
              <Pending label="Signing out" />
            ) : (
              <>
                <LogOut size={15} /> Sign out
              </>
            )}
          </button>
        </Modal>
      )}
      {dialog === "help" && (
        <Modal title="Review guide" close={() => setDialog(null)}>
          <div className="guide">
            <p>
              <strong>Projects</strong> Save a draft or review a client request. Search, rename, archive
              or delete projects in your workspace.
            </p>
            <p>
              <strong>Breakdown</strong> Select a quote to locate it in the original. Check the details
              before quoting.
            </p>
            <p>
              <strong>Brief and checklist</strong> Changing a line in your brief also updates its task.
              Your edits save automatically. You can always return to the client’s original words.
            </p>
            <p>
              <strong>Reply</strong> Choose questions, then copy a message or create a link. Only the
              selected questions are shared. New answers appear in History and Notifications.
            </p>
            <p>
              <strong>Changes</strong> Paste a follow-up to compare requests. Check added work and
              conflicting details before you quote.
            </p>
            <p>
              <strong>Proposal</strong> Enter your fee, split payments across stages and print a
              statement of work. Your hourly rate and estimates stay private.
            </p>
            <p>Press Ctrl K or ⌘ K to find projects or switch review sections.</p>
            <p>
              <strong>About BriefReady</strong>
              {new Intl.ListFormat("en").format(team.members)} built BriefReady as {team.name} for the{" "}
              {eventName}.{" "}
              <a href={repository} className="amber" target="_blank" rel="noopener noreferrer">
                View on GitHub
              </a>
            </p>
          </div>
        </Modal>
      )}
    </main>
  );
}
