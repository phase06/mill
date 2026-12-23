# Get help

Help answers a question about mill, gives the user a command they can type in Claude Code, and links the file the answer came from. It does not start the work.

## Sub-features

- `help-answer` names the right skill for the question.
- `help-command` gives the command with its `/mill:` prefix.
- `help-link` links only files that exist.

## How to get to it (user POV)

- Type `/mill:niuma-help` followed by a question.

## Driving it with mill.mjs

Preconditions: `doctor` passes.

- **Ask about models.** Run `node .claude/skills/verify-mill/scripts/mill.mjs drive --feature help --prompt "/mill:niuma-help how do i pick which models mill uses?" --expect-text "/mill:setup-mill"`. The reply gives `/mill:setup-mill`, and `linked mill files exist` passes.
- **Proof.** Read the reply in `transcript.md`. It answers the question and starts no work.

## Gotchas

- Help may answer without opening the adapter, because the skill states the prefix rule itself. Judge the reply, not the reads.
- Smaller models are likelier to drop the `/mill:` prefix. Add `--model haiku` for a harder test.
- The link check looks for the file in this checkout. A link to a file that is not pushed yet passes the check, but its URL does not open.
