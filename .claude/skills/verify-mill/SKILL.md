---
name: verify-mill
description: Drives the mill plugin in real, isolated Claude Code sessions the way a user does, and saves evidence. Use after changing mill's skills, agents, manifests, or Claude Code adapter, or when asked to verify, smoke-test, or prove that mill works.
---

# Verify mill

mill is a plugin: its surface is what happens when a user types `/mill:<skill>` in Claude Code. `claude -p` runs that same path without a person. Every command below runs from the repository root and needs `claude`, `node` 20 or later, and `git` on `PATH`.

Cursor is the plugin's other surface. This skill does not cover it. Report Cursor behavior as unverified.

## Launch

There is no server and nothing to build. Each drive starts its own short-lived session in a new temporary folder, with `--plugin-dir` pointing at this checkout, so it tests the files on disk and not an installed copy. mill is ready when `doctor` passes.

## Doctor

```
node .claude/skills/verify-mill/scripts/mill.mjs doctor
```

Run it first, and again after any surprising failure. It checks the login, that the three manifests agree, that mill loads from this checkout with every skill in `skills/`, and that `mill:niuma` resolves to a Claude model. It stops each session at startup. Exit code `0` means drive.

`logged in` can pass with an expired session. If a drive reports `Failed to authenticate`, ask the user to run `claude` and then `/login`.

## Drive

```
node .claude/skills/verify-mill/scripts/mill.mjs drive --feature <id> --prompt "<what the user types>" [options]
```

| Option | Meaning |
| --- | --- |
| `--expect-read <path>` | A file with this path ending was opened with `Read`. Repeatable. |
| `--expect-text <regex>` | The main session's reply matches, ignoring case. Repeatable. |
| `--expect-agent <type>` | This agent was started and answered on a Claude model. Repeatable. |
| `--fixture` | Seeds a git repository whose `sum.js` has a bug. The drive then requires its tests to pass with the test file unchanged. |
| `--tools <list>` | Tools allowed without a prompt. Default `Read,Glob,Grep`. Anything else is refused. |
| `--model`, `--budget`, `--seconds` | Defaults `sonnet`, `1` US dollar, `240` seconds. |

Exact commands are in the [feature map](./features/README.md). Drives are isolated from each other, so start several at once. A drive uses the account's Claude usage.

## Evidence

Each drive writes to `.claude/skills/verify-mill/evidence/<run>/<feature>/`, which git ignores:

- `command.json`, the exact command.
- `events.jsonl`, the full session, and `transcript.md`, the prompt, tool calls, and reply.
- `checks.json`, each check, the model, and the reported cost.
- `tests-before.txt`, `tests-after.txt`, and `change.diff` for a fixture drive.

Proof standards:

- Send the prompt a user would type. Do not paste a skill's text into the prompt.
- Read `transcript.md` before you call a drive proven. A check can pass on a wrong answer.
- Report each failed check as it is. Never loosen an expectation to get a pass.
- Name what you did not drive.

## Cleanup

```
node .claude/skills/verify-mill/scripts/mill.mjs clean
```

Each drive removes its own temporary folder and stops only the session it started. `clean` removes what an interrupted drive left behind. Run it only when no drive is running. It never touches the evidence.
