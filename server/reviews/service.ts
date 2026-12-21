import { activeTask, questions } from "../../lib/draft";
import { readiness } from "../../lib/model";
import type { Analysis, ProjectInput, ProjectStats } from "../../lib/projects";
import { env } from "../core/config";
import { HttpError } from "../core/http";
import { scan } from "./scan";
import { extract, requestBody } from "./provider";

export async function analyze(input: ProjectInput): Promise<Analysis | null> {
  if (input.mode === "draft") return null;
  let mode: Analysis["mode"] = "Standard";
  let original = scan(input.message);
  if (input.mode === "ai") {
    requestBody.parse({ message: input.message, consent: input.consent });
    if (!env.OPENAI_API_KEY)
      throw new HttpError(503, "The AI check is unavailable. Choose Standard to continue.");
    try {
      const evidence = await extract(input.message, env.OPENAI_API_KEY);
      original = scan(input.message, evidence);
      mode = "AI assisted";
    } catch {
      mode = "Partial";
    }
  }
  return {
    mode,
    original,
    editor: { rows: original, list: questions(original), tone: "Chat", format: "Plain text" },
  };
}

export function stats(review: Analysis | null): ProjectStats {
  if (!review) return { state: "Draft", open: 0, tasks: 0, done: 0 };
  const tasks = review.editor.rows.filter(activeTask);
  const assessment = readiness(review.original, review.mode === "Partial");
  return {
    state: assessment.label,
    open: assessment.open.length,
    tasks: tasks.length,
    done: tasks.filter((r) => r.checked).length,
  };
}
