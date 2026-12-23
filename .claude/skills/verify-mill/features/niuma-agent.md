# Delegate to the niuma agent

A session can hand a task to `mill:niuma`, which reads mill's instructions before it works and runs on a Claude model.

## Sub-features

- `agent-start` starts `mill:niuma`.
- `agent-model` runs it on a Claude model when the caller names none.
- `agent-reads` has it read the adapter and then `niuma-mode`.

## How to get to it (user POV)

- Ask Claude to use the `mill:niuma` agent.
- Run `/mill:niuma-mode` on a task large enough to delegate.

## Driving it with mill.mjs

Preconditions: `doctor` passes.

- **Ask for the agent.** Run `node .claude/skills/verify-mill/scripts/mill.mjs drive --feature niuma-agent --tools "Read,Glob,Grep,Agent" --prompt "Start the mill:niuma agent, without passing a model. Its task: report the level-one heading of the niuma-mode SKILL.md it reads. Wait for it, then repeat its answer." --expect-agent mill:niuma --expect-read docs/harness/claude-code.md --expect-read skills/niuma-mode/SKILL.md --expect-text "Niuma mode"`. The agent answers `# Niuma mode`.
- **Proof.** In `transcript.md` the two reads are marked `(subagent)`. The model is named in the check output.

## Gotchas

- Claude Code loads `agents-claude/niuma.md`. Cursor loads `agents/niuma.md`, which this drive does not test.
- Delegation from inside `/mill:niuma-mode` is not driven here.
