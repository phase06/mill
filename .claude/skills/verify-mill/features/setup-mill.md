# Choose models

Setup shows the models available, asks for a reasoning budget, confirms the roles, and saves the choices for new sessions.

## Sub-features

- `setup-adapter` uses the Claude Code file and model names.
- `setup-budget` offers the three budgets and names the current one.
- `setup-write` saves the confirmed choices.

## How to get to it (user POV)

- Type `/mill:setup-mill`.

## Driving it with mill.mjs

Preconditions: `doctor` passes.

- **Reach the first question.** Run `node .claude/skills/verify-mill/scripts/mill.mjs drive --feature setup-mill --prompt "/mill:setup-mill" --expect-read docs/harness/claude-code.md --expect-text "xhigh reasoning" --expect-text "medium reasoning"`. The reply asks for a budget and stops.
- **Proof.** `transcript.md` names `~/.claude/rules/mill-models.md`, not a Cursor path, and `your real model settings unchanged` passes.

## Gotchas

- `setup-write` is not driven. It saves to the user's real `~/.claude/rules/mill-models.md`, and a drive cannot redirect that. Never allow `Write` or `Bash` in this drive.
- `claude -p` has no question dialog, so setup asks in plain text.
