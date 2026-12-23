# mill verification map

This directory is the maintained source for verifying mill's user-facing behavior in Claude Code. Read this index, then use the matching feature file as the recipe.

## Baseline preconditions

- Run from the repository root.
- `node .claude/skills/verify-mill/scripts/mill.mjs doctor` exits `0`.

## Driving conventions

- Treat every command as literal.
- Use only `mill.mjs`. It isolates the working folder and checks that the user's real `mill-models` files did not change.
- The user's own `~/.claude/rules/` still loads in a drive, so role models and the current budget come from there.

## Proof and skip reporting

- Name the feature ID and evidence folder with every claim.
- Report an entry point you did not drive as unverified, with the reason.

## Feature entry contract

Each file starts with an H1 and one paragraph, then uses four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with mill.mjs`, `Gotchas`.

## Features

- [Get help](./help.md) covers questions to `/mill:niuma-help`.
- [Run a task in niuma-mode](./niuma-mode.md) covers a bug fix from prompt to passing tests.
- [Delegate to the niuma agent](./niuma-agent.md) covers starting `mill:niuma` and the model it runs on.
- [Choose models](./setup-mill.md) covers `/mill:setup-mill` up to its first question.

Not mapped yet: the other skills, and the `watch-pr` and `statechart` scripts, which have their own tests.
