# ClawhHub Skill Publisher Bot

A CLI bot that walks you through the full skill publishing lifecycle for [ClawHub](https://clawhub.ai) — the skill registry for OpenClaw and Claude Code.

```
Launch Bot ➜ Choose Repo ➜ Publish Skill ➜ Check Back In
```

## Quick Start

```bash
# Interactive mode — the full 4-step flow
node src/index.js
```

## What It Does

| Step | Action | Description |
|------|--------|-------------|
| 1 | **Launch Bot** | Checks your environment (ClawHub CLI, authentication) |
| 2 | **Choose Repo** | Scans a repo for SKILL.md files and .claude/commands |
| 3 | **Publish Skill** | Validates, builds manifest, publishes to ClawHub |
| 4 | **Check Back In** | Verifies the skill is live on the registry |

## CLI Modes

```bash
# Scan a repo for skills
node src/index.js --scan /path/to/repo

# Validate skills against best practices
node src/index.js --validate /path/to/repo

# Publish a skill directory
node src/index.js --publish /path/to/skill-dir

# Check publication status
node src/index.js --status my-skill-slug
```

## Validation

The bot validates skills on a 100-point scale:

- **Frontmatter** — YAML presence, name format, description quality
- **Content** — Body depth, step structure, length limits
- **Security** — No hardcoded paths, secrets, or destructive commands
- **Best practices** — allowed-tools, $ARGUMENTS usage, supporting files

Grades: A+ (95+), A (90+), B+ (85+), B (80+), C (70+), D (60+), F (<60)

## Project Structure

```
├── src/
│   ├── index.js        # Main CLI entry point & interactive flow
│   ├── scanner.js       # Finds SKILL.md files in repositories
│   ├── validator.js     # Validates skills against best practices
│   ├── publisher.js     # Handles ClawHub publishing workflow
│   ├── status.js        # Verifies publication status
│   └── ui.js            # Terminal formatting utilities
├── templates/
│   └── SKILL.md.template  # Template for creating new skills
├── .claude/skills/
│   └── clawhub-publisher/
│       ├── SKILL.md       # This bot as a Claude Code skill
│       └── reference.md   # ClawHub publishing reference
└── package.json
```

## Prerequisites

- **Node.js** 18+
- **ClawHub CLI** (optional): `npm i -g @openclaw/cli`
- **GitHub account** for ClawHub authentication

## How Skills Work

Skills are markdown files (SKILL.md) with YAML frontmatter that teach AI agents how to perform tasks. They follow the [Agent Skills](https://agentskills.io) open standard, compatible with Claude Code, OpenClaw, Codex CLI, and more.

```yaml
---
name: my-skill
description: What this skill does
---

Instructions for the agent...
```

## License

MIT
