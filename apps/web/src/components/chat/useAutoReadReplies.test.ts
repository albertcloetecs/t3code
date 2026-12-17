import { MessageId, RunId } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import type { TimelineEntry } from "../../session-logic";
import { finalReplyOfRun } from "./useAutoReadReplies";

const run = RunId.make("run-1");
const otherRun = RunId.make("run-0");

function message(
  id: string,
  options: { role?: "user" | "assistant"; runId?: RunId; text?: string; streaming?: boolean } = {},
): TimelineEntry {
  return {
    id,
    kind: "message",
    createdAt: "2026-12-15T12:00:00.000Z",
    message: {
      id: MessageId.make(id),
      role: options.role ?? "assistant",
      text: options.text ?? `text of ${id}`,
      runId: options.runId ?? run,
      streaming: options.streaming ?? false,
      createdAt: "2026-12-15T12:00:00.000Z",
      updatedAt: "2026-12-15T12:00:00.000Z",
    },
  };
}

describe("finalReplyOfRun", () => {
  it("picks the run's last assistant reply over the steps narrated before it", () => {
    const entries = [message("step"), message("final", { text: "All done." })];
    expect(finalReplyOfRun(entries, run)).toEqual({ id: "final", text: "All done." });
  });

  it("waits while the last reply is still streaming or empty", () => {
    expect(finalReplyOfRun([message("final", { streaming: true })], run)).toBeNull();
    expect(finalReplyOfRun([message("final", { text: "  " })], run)).toBeNull();
  });

  it("ignores user messages and replies from other runs", () => {
    const entries = [message("old", { runId: otherRun }), message("question", { role: "user" })];
    expect(finalReplyOfRun(entries, run)).toBeNull();
  });
});
