import { useEffect, useRef } from "react";
import { useGT } from "gt-react";
import type { RunId } from "@t3tools/contracts";

import { useClientSettings } from "../../hooks/useSettings";
import type { TimelineEntry } from "../../session-logic";
import { readAloudController } from "../../speech/readAloud";
import type { TimelineLatestRun } from "./MessagesTimeline.logic";
import { toastReadAloudError } from "./ReadAloudButton";

type ObservedRun = {
  readonly threadKey: string;
  readonly runId: RunId | undefined;
  readonly status: TimelineLatestRun["status"] | undefined;
};

/** The run's last finished assistant reply, or null while none is ready to read. */
export function finalReplyOfRun(
  entries: ReadonlyArray<TimelineEntry>,
  runId: RunId,
): { readonly id: string; readonly text: string } | null {
  for (let index = entries.length - 1; index >= 0; index--) {
    const entry = entries[index]!;
    if (entry.kind !== "message") continue;
    const { message } = entry;
    if (message.runId !== runId || message.role !== "assistant") continue;
    if (message.streaming || !message.text.trim()) return null;
    return { id: message.id, text: message.text };
  }
  return null;
}

// A line that opens with `Voice:`, bold or not, such as `**Voice:** All three tests pass.`
const VOICE_MARKER = /^[ \t]*(?:\*\*|__)?voice:(?:\*\*|__)?[ \t]*/gim;

/**
 * The part of a reply written to be heard: everything after its last `Voice:` line, or null when
 * the reply has none. Only agents told to write one are read, so auto-read can stay on while
 * every other project's replies stay silent.
 */
export function voiceSection(markdown: string): string | null {
  let start = -1;
  for (const match of markdown.matchAll(VOICE_MARKER)) start = match.index + match[0].length;
  if (start === -1) return null;
  const spoken = markdown.slice(start).trim();
  return spoken || null;
}

/**
 * Reads the `Voice:` section of a turn's final reply aloud once its run completes, when the
 * auto-read setting is on.
 * Only runs seen finishing in this thread are read, so opening a thread never reads its history,
 * and the steps an agent narrates mid-turn are skipped in favor of the reply it ends on.
 */
export function useAutoReadReplies(input: {
  readonly routeThreadKey: string;
  readonly latestRun: TimelineLatestRun | null;
  readonly timelineEntries: ReadonlyArray<TimelineEntry>;
}) {
  const { routeThreadKey, latestRun, timelineEntries } = input;
  const settings = useClientSettings((current) => current.readAloud);
  const gt = useGT();
  const observed = useRef<ObservedRun | null>(null);
  const pendingRunId = useRef<RunId | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Speech is a side effect of a run finishing, which only shows up as a change in the latest run's status.
  useEffect(() => {
    const previous = observed.current;
    const current: ObservedRun = {
      threadKey: routeThreadKey,
      runId: latestRun?.runId,
      status: latestRun?.status,
    };
    observed.current = current;

    if (previous?.threadKey !== routeThreadKey) pendingRunId.current = null;
    else if (
      latestRun &&
      previous.runId === latestRun.runId &&
      previous.status === "running" &&
      latestRun.status === "completed"
    )
      pendingRunId.current = latestRun.runId;

    const runId = pendingRunId.current;
    if (runId === null) return;
    if (!settings.autoRead || settings.provider === "off") {
      pendingRunId.current = null;
      return;
    }
    // The run can complete a render before its reply stops streaming; wait for the reply.
    const reply = finalReplyOfRun(timelineEntries, runId);
    if (!reply) return;
    pendingRunId.current = null;
    const spoken = voiceSection(reply.text);
    if (spoken === null) return;
    // Its own id: the highlighter maps a message id's word offsets onto that whole message.
    const id = `${routeThreadKey}:voice:${reply.id}`;
    void readAloudController
      .start(id, spoken, settings)
      .then(() => toastReadAloudError(id, gt`Could not read aloud`));
  }, [routeThreadKey, latestRun, timelineEntries, settings, gt]);
}
