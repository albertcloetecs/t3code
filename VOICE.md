# Voice mode for T3 Code (work in progress)

This fork experiments with a hands-free, voice-first way of working with coding agents in
T3 Code. You talk to an agent and hear its answers, without watching the screen. You might be
in the middle of something else and just want to think out loud, give instructions and hear
back what happened.

## The idea

- **Voice when you want it, text when you don't.** The chat keeps every reply in full, so you
  can read it later. Only a short spoken version is read aloud.
- **The agent writes its own spoken version.** An agent asked to do so ends each reply with a
  `Voice:` paragraph: one to three plain sentences written for listening, with no code, paths or
  tables. Auto-read speaks only that part.
- **One voice project, not every project.** Replies without a `Voice:` line stay silent. A single
  "voice orchestrator" project, whose instructions ask for the Voice line, does the talking. All
  other projects behave exactly as before, even with auto-read switched on.
- **Local first.** It uses T3 Code's existing Read aloud feature, so the voice can be a small
  local model such as Kokoro or Piper running on your own machine, or any hosted provider T3 Code
  supports.

## What is in this branch

`voice-auto-read` adds a **Read replies automatically** switch to Settings → Read aloud. When it
is on and an agent finishes a turn, the `Voice:` section of its final reply is read aloud.
Messages from the middle of a turn and thread history are never read. Most of the logic is in
`apps/web/src/components/chat/useAutoReadReplies.ts`, with tests beside it.

The same switch is in the mobile app (Settings → Read aloud), so the voice loop also works away
from the desk: dictate to an agent from the phone and hear its Voice line when the turn finishes.
The mobile hook is `apps/mobile/src/features/read-aloud/useAutoReadReplies.ts`; both apps share the
`Voice:` parser in `@t3tools/shared/read-aloud`.

## Starter instructions for the voice project

`voice/orchestrator-AGENTS.md` is a starting point for the voice orchestrator project's own
instructions: it asks the agent to end each reply with a short `Voice:` paragraph. Its rules
(under 40 words, result first, spoken-style numbers, no reflexive "Want me to…?" offers) came
from testing real replies and judging how each would sound read aloud.

## Planned next

- Try it on real hardware alongside other work, and check how much CPU the local voice uses.
- An orchestrator project that hands tasks to other projects and reports back by voice.
- Possibly a fallback that summarizes replies with a small fast model for agents that don't
  write a `Voice:` line.
- If it proves useful, offer the auto-read switch upstream as a pull request. This file is
  only here to explain the fork and would not be part of that pull request.
