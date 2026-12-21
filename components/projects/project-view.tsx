"use client";

import { useEffect, useState } from "react";
import { api, describe } from "@/lib/api";
import type { Project, Confirmation } from "@/lib/projects";
import { Skeleton } from "../loading";
import Review from "../review";
import Modal from "../modal";
import Composer from "./composer";

export default function ProjectView({ id }: { id: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<Confirmation | null>(null);
  useEffect(() => {
    const cancel = new AbortController();
    api
      .project(id, cancel.signal)
      .then(setProject)
      .catch((err) => {
        if (!cancel.signal.aborted) setError(describe(err));
      });
    return () => cancel.abort();
  }, [id]);
  if (error)
    return (
      <div className="workspace-state">
        <p role="alert">{error}</p>
        <a href="/workspace" className="pill small">
          My projects
        </a>
      </div>
    );
  if (!project) return <Skeleton type="review" />;
  if (!project.review || editing)
    return <Composer project={project} cancel={project.review ? () => setEditing(false) : undefined} />;
  return (
    <>
      <Review
        project={project}
        analysis={project.review}
        onSaved={(editor, version) =>
          setProject((prev) =>
            prev?.review ? { ...prev, version, review: { ...prev.review, editor } } : prev,
          )
        }
        editRequest={() => {
          setEditing(true);
          window.scrollTo(0, 0);
        }}
        confirm={setConfirm}
      />
      {confirm && (
        <Modal title={confirm.title} close={() => setConfirm(null)}>
          <p>{confirm.detail}</p>
          <div className="actions mt-7 justify-end">
            <button className="pill small" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              className="pill primary small"
              onClick={() => {
                confirm.action();
                setConfirm(null);
              }}
            >
              {confirm.label}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
