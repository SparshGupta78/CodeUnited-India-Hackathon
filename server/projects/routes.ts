import { Router, type Response } from "express";
import type { Database } from "../core/database";
import { requireAccount } from "../auth/sessions";
import { HttpError, throttle } from "../core/http";
import { analyze, stats } from "../reviews/service";
import type { ProjectInput } from "../../lib/projects";
import { projectsFor, projectNotice } from "./repository";
import { applyEdits } from "./editor";
import {
  editorSchema,
  listSchema,
  metaSchema,
  projectId,
  removeSchema,
  requestSchema,
  updateSchema,
} from "./schemas";

async function contents(input: ProjectInput) {
  const { title, client, message } = input;
  const review = await analyze(input);
  return { title, client, message, review, ...stats(review) };
}

export function projectRoutes(db: Database) {
  const router = Router();
  const reviewLimit = throttle(15, 60_000);
  const repo = (res: Response) => projectsFor(db, res.locals.user.id);
  router.use(requireAccount(db));

  router.get("/", async (req, res) => {
    const { query, archived, page } = listSchema.parse(req.query);
    res.json(await repo(res).list(query, archived === "true", page));
  });
  router.post("/", reviewLimit, async (req, res) => {
    const data = await contents(requestSchema.parse(req.body));
    res.status(201).json(await repo(res).create(data));
  });
  router.get("/:id", async (req, res) => {
    res.json(await repo(res).read(projectId.parse(req.params.id)));
  });
  router.patch("/:id", async (req, res) => {
    const { version, ...patch } = metaSchema.parse(req.body);
    res.json(await repo(res).update(projectId.parse(req.params.id), version, patch));
  });
  router.put("/:id/request", reviewLimit, async (req, res) => {
    const id = projectId.parse(req.params.id);
    const { version, request } = updateSchema.parse(req.body);
    const projects = repo(res);
    await projects.read(id, version);
    res.json(await projects.replaceRequest(id, version, await contents(request)));
  });
  router.put("/:id/editor", async (req, res) => {
    const id = projectId.parse(req.params.id);
    const input = editorSchema.parse(req.body);
    const projects = repo(res);
    const { review, tasks, done } = await projects.read(id, input.version);
    if (!review) throw new HttpError(409, "Review this request before editing it.");
    review.editor = applyEdits(review.original, input);
    const counts = stats(review);
    const wasComplete = tasks > 0 && done === tasks;
    const complete = counts.tasks > 0 && counts.done === counts.tasks;
    const changed = complete !== wasComplete;
    const saved = await projects.update(id, input.version, {
      review,
      ...counts,
      ...(changed
        ? {
            notification: projectNotice(
              complete ? "complete" : review.mode === "Partial" ? "partial" : "review",
            ),
          }
        : {}),
    });
    res.json({ version: saved.version, updatedAt: saved.updatedAt, activityChanged: changed });
  });
  router.delete("/:id", async (req, res) => {
    const { version } = removeSchema.parse(req.body);
    await repo(res).remove(projectId.parse(req.params.id), version);
    res.status(204).end();
  });
  return router;
}
