import { useEffect, useRef } from "react";
import { useGT } from "gt-react-native";
import type { RunId } from "@t3tools/contracts";
import type {
  ThreadFeedEntry,
  ThreadFeedLatestRun,
} from "@t3tools/client-runtime/work-log/thread-feed";
import { voiceSection } from "@t3tools/shared/read-aloud";
import { alertReadAloudError } from "./ReadAloudButton";
import { readAloudController } from "./playback";
import { useReadAloudSettings } from "./useReadAloudSettings";

type ObservedRun = {
  readonly threadKey: string;
  readonly runId: RunId | undefined;
  readonly status: ThreadFeedLatestRun["status"] | undefined;
};

/** The run's last finished assistant reply, or null while none is ready to read. */
export function finalReplyOfRun(
  feed: ReadonlyArray<ThreadFeedEntry>,
  runId: RunId,
): { readonly id: string; readonly text: string } | null {
  for (let index = feed.length - 1; index >= 0; index--) {
    const entry = feed[index]!;
    if (entry.type !== "message") continue;
    const { message } = entry;
    if (message.runId !== runId || message.role !== "assistant") continue;
    if (message.streaming || !message.text.trim()) return null;
    return { id: message.id, text: message.text };
  }
  return null;
}

/**
 * Reads the `Voice:` section of a turn's final reply aloud once its run completes, when the
 * auto-read setting is on. Mirrors the web hook of the same name: only runs seen finishing on
 * this screen are read, so opening a thread never reads its history.
 */
export function useAutoReadReplies(input: {
  readonly threadKey: string;
  readonly latestRun: ThreadFeedLatestRun | null;
  readonly feed: ReadonlyArray<ThreadFeedEntry>;
}) {
  const { threadKey, latestRun, feed } = input;
  const settings = useReadAloudSettings();
  const gt = useGT();
  const observed = useRef<ObservedRun | null>(null);
  const pendingRunId = useRef<RunId | null>(null);

  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Speech is a side effect of a run finishing, which only shows up as a change in the latest run's status.
  useEffect(() => {
    const previous = observed.current;
    observed.current = { threadKey, runId: latestRun?.runId, status: latestRun?.status };

    if (previous?.threadKey !== threadKey) pendingRunId.current = null;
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
    const reply = finalReplyOfRun(feed, runId);
    if (!reply) return;
    pendingRunId.current = null;
    const spoken = voiceSection(reply.text);
    if (spoken === null) return;
    const id = `${threadKey}:voice:${reply.id}`;
    void readAloudController
      .start(id, spoken, settings)
      .then(() => alertReadAloudError(id, gt`Could not read aloud`));
  }, [threadKey, latestRun, feed, settings, gt]);
}
