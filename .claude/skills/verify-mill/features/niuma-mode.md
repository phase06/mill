# Run a task in niuma-mode

niuma-mode takes a task, picks a playbook, does the work, and reports what it proved.

## Sub-features

- `mode-adapter` reads the Claude Code adapter first.
- `mode-playbook` opens the playbook that fits the task.
- `mode-result` finishes the task and stays inside the user's limits.

## How to get to it (user POV)

- Type `/mill:niuma-mode` followed by a task.

## Driving it with mill.mjs

Preconditions: `doctor` passes. `--fixture` supplies the broken repository.

- **Fix a bug.** Run `node .claude/skills/verify-mill/scripts/mill.mjs drive --feature niuma-mode --fixture --budget 2 --seconds 280 --tools "Read,Glob,Grep,Edit,Write,Agent,Bash(node *),Bash(git *)" --prompt "/mill:niuma-mode sum([1,2,3]) returns 3 instead of 6. Fix sum.js so node --test passes. Do not commit or open a PR." --expect-read docs/harness/claude-code.md --expect-read playbooks/bug-fix.md`. The tests fail before the drive and pass after it.
- **Proof.** `change.diff` holds only the fix, and `tests-after.txt` shows no failures.

## Gotchas

- The bug is small, so the mode usually fixes it without starting an agent. This drive does not prove delegation. Use [the niuma agent](./niuma-agent.md) for that.
