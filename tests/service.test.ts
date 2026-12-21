import { afterEach, vi, expect, test } from "vitest";
import { analyze } from "../server/reviews/service";
import { env } from "../server/core/config";
import { samples } from "./fixtures";

vi.mock("../server/core/config", () => ({
  env: { OPENAI_API_KEY: "test-only", OPENAI_MODEL: "test-model" },
}));
afterEach(() => vi.unstubAllGlobals());

test("standard work never contacts an external provider, even when a key exists", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const input = { title: "Project", client: "", message: samples[0].message };
  const standard = await analyze({ ...input, mode: "standard" });
  expect(standard?.mode).toEqual("Standard");
  await expect(analyze({ ...input, mode: "ai" })).rejects.toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});

test("only consented source text is submitted and failures keep an editable review", async () => {
  const message = "Build a website. Respect our member loyalty scheme.";
  const data = { items: [{ field: "Constraints", quote: "member loyalty scheme", status: "Unclear" }] };
  const answer = {
    status: "completed",
    output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify(data) }] }],
  };
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(answer))
    .mockRejectedValueOnce(new Error("Unavailable"));
  vi.stubGlobal("fetch", fetcher);
  const input = {
    title: "Private title",
    client: "Private client",
    message,
    mode: "ai" as const,
    consent: true,
  };
  const ai = await analyze(input);
  expect(ai?.mode).toEqual("AI assisted");
  expect(ai?.original.some((f) => f.issue?.key === "extra-Constraints")).toBe(true);
  const body = JSON.parse(fetcher.mock.calls[0][1].body);
  expect(body.input).toBe(message);
  expect(body.model).toBe(env.OPENAI_MODEL);
  expect(JSON.stringify(body)).not.toContain("Private client");
  const fallback = await analyze(input);
  expect(fallback?.mode).toEqual("Partial");
  expect(fallback?.editor.rows.some((r) => r.task)).toBe(true);
});
