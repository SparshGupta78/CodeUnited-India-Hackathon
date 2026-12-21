"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { CircleHelp, UserRound, LogOut, ArrowLeft, Plus } from "lucide-react";
import { api, describe } from "@/lib/api";
import type { Account, Session } from "@/lib/projects";
import { Brand } from "./shared";
import SignIn from "./auth/sign-in";
import Modal from "./modal";
import { usePathname } from "next/navigation";
import { LoadingPage } from "./loading";
import { Notifications } from "./navigation/notifications";
import { Toasts } from "./navigation/toasts";

const WorkspaceContext = createContext<{ user: Account; ai: boolean } | null>(null);
export function useAccount() {
  const session = useContext(WorkspaceContext);
  if (!session) throw Error("Workspace is missing");
  return session;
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
          <div className="workspace-links flex items-center gap-4">
            <a className="text-btn" href="/workspace">
              Projects
            </a>
            {path !== "/workspace/new" && path !== "/workspace" && (
              <a className="text-btn quick-new" href="/workspace/new">
                <Plus size={15} />
                New project
              </a>
            )}
            <Notifications />
            <button className="text-btn" aria-label="Help" onClick={() => setDialog("help")}>
              <CircleHelp size={16} />
              <span className="hidden sm:inline">Help</span>
            </button>
            <button
              className="pill small account-btn"
              aria-label="Account"
              onClick={() => setDialog("account")}
            >
              <UserRound size={15} />
              <span>{session.user.name}</span>
            </button>
          </div>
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
          <button className="pill small" disabled={leaving} onClick={logout}>
            <LogOut size={15} />
            Sign out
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
              <strong>Reply</strong> Edit the questions and copy the reply. Nothing goes to the client
              automatically.
            </p>
            <p>
              Reviews work best with English messages. Check the details and leave out anything private.
            </p>
          </div>
        </Modal>
      )}
    </main>
  );
}
