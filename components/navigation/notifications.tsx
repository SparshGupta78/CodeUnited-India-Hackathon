"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bell, CheckCheck, CheckCircle2, FileText, ListChecks, X } from "lucide-react";
import { api, describe } from "@/lib/api";
import type { Activity, Inbox } from "@/lib/projects";
import { Pending, Skeleton } from "../loading";

const timeFormat = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
function message(item: Activity) {
  if (item.kind === "answers") return "Your client sent answers. See what changed.";
  if (item.kind === "reply") return "A reply was added. Review the changes.";
  if (item.kind === "draft") return "Draft saved. Finish your review when you’re ready.";
  if (item.kind === "complete") return "All tasks are checked off.";
  if (item.kind === "partial") return "Your brief is ready. The additional AI check didn’t finish.";
  if (!item.open) return "Your brief is ready to review.";
  return "Review ready. " + item.open + (item.open === 1 ? " question" : " questions") + " to consider.";
}
export function activityChanged() {
  window.dispatchEvent(new Event("projects-changed"));
}
export function Notifications() {
  const [data, setData] = useState<Inbox | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"all" | "project" | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const lastRequest = useRef<AbortController | null>(null);
  const refresh = useCallback(async () => {
    lastRequest.current?.abort();
    const controller = new AbortController();
    lastRequest.current = controller;
    try {
      const inbox = await api.notifications(controller.signal);
      if (!controller.signal.aborted) {
        setData(inbox);
        setError("");
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(describe(e));
    }
  }, []);
  useEffect(() => {
    void refresh();
    const update = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(update, 12000);
    window.addEventListener("focus", update);
    window.addEventListener("projects-changed", update);
    return () => {
      clearInterval(timer);
      lastRequest.current?.abort();
      window.removeEventListener("focus", update);
      window.removeEventListener("projects-changed", update);
    };
  }, [refresh]);
  async function read(item?: Activity) {
    if (!data || busy) return;
    setBusy(item ? "project" : "all");
    try {
      if (!item?.read) await api.markRead(item ? { id: item.id } : { through: data.asOf });
      await refresh();
      if (item) {
        dialog.current?.close();
        location.assign("/workspace/" + item.projectId);
      }
    } catch (e) {
      setError(describe(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className="nav-bell"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Notifications"
        title="Notifications"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
          void refresh();
        }}
      >
        <Bell size={18} />
        {!!data?.unread && <span className="unread-dot" title={data.unread + " unread"} />}
      </button>
      <dialog
        className="updates"
        ref={dialog}
        aria-labelledby="updates-title"
        onClose={() => {
          setOpen(false);
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <header>
            <h2 id="updates-title">Notifications</h2>
            <button
              type="button"
              className="nav-bell"
              aria-label="Close notifications"
              onClick={() => dialog.current?.close()}
            >
              <X size={18} />
            </button>
          </header>
          {error ? (
            <p role="alert" className="inbox-error">
              {error}{" "}
              <button className="amber" onClick={refresh}>
                Retry
              </button>
            </p>
          ) : !data ? (
            <Skeleton type="inbox" />
          ) : data.items.length ? (
            <>
              <div className="read-actions">
                <span aria-live="polite">
                  {busy ? (
                    <Pending
                      announce={false}
                      label={busy === "all" ? "Marking as read" : "Opening project"}
                    />
                  ) : data.unread ? (
                    data.unread + " unread"
                  ) : (
                    "You’re all caught up"
                  )}
                </span>
                {!!data.unread && (
                  <button type="button" disabled={!!busy} onClick={() => read()}>
                    <CheckCheck size={15} />
                    Mark all as read
                  </button>
                )}
              </div>
              <div className="update-stream">
                {data.items.map((item) => {
                  const Icon =
                    item.kind === "complete"
                      ? CheckCircle2
                      : item.kind === "draft"
                        ? FileText
                        : ListChecks;
                  return (
                    <button
                      key={item.id}
                      disabled={!!busy}
                      className="update-link"
                      type="button"
                      onClick={() => read(item)}
                    >
                      <Icon size={18} />
                      <span>
                        <strong>
                          {!item.read && <i aria-label="Unread" />}
                          {item.title}
                        </strong>
                        <span>{message(item)}</span>
                        <time dateTime={item.date}>{timeFormat.format(new Date(item.date))}</time>
                      </span>
                      <ArrowUpRight size={16} />
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="no-updates">
              <Bell size={26} />
              <h3>No updates yet</h3>
              <p>
                When you save a draft, review a message or finish a checklist, you’ll see the latest
                update here.
              </p>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
