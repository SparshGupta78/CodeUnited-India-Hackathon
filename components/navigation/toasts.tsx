"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";

export function notify(text: string) {
  window.dispatchEvent(new CustomEvent("workspace-notice", { detail: text }));
}
export function Toasts() {
  const [text, setText] = useState("");
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const show = (event: Event) => {
      clearTimeout(timeout);
      setText((event as CustomEvent<string>).detail);
      timeout = setTimeout(() => setText(""), 3500);
    };
    window.addEventListener("workspace-notice", show);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("workspace-notice", show);
    };
  }, []);
  return (
    <div className="toast-host" role="status">
      {text && (
        <div className="toast">
          <CheckCircle2 size={18} />
          {text}
          <button aria-label="Dismiss" type="button" onClick={() => setText("")}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
