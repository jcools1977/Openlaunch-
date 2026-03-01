---
name: clawhub-publisher
description: Scan a repo for publishable skills, validate them against ClawHub best practices, and publish to the ClawHub registry. Use when the user wants to publish, validate, or inspect Claude Code skills for ClawHub.
disable-model-invocation: true
argument-hint: [repo-path]
---

# ClawHub Skill Publisher

Publish skills to the ClawHub registry. This skill walks through the full lifecycle:
scan, validate, publish, and verify.

## Workflow

1. **Scan** the target repo for SKILL.md files and .claude/commands/*.md files
2. **Validate** each skill against ClawHub best practices (frontmatter, naming, security)
3. **Publish** the selected skill with version and changelog
4. **Verify** the publication succeeded by checking status on ClawHub

## How to run

```bash
# Interactive mode (recommended)
node src/index.js

# Scan only
node src/index.js --scan $ARGUMENTS

# Validate only
node src/index.js --validate $ARGUMENTS

# Publish a skill directory
node src/index.js --publish $ARGUMENTS

# Check status of a published skill
node src/index.js --status $ARGUMENTS
```

## Validation checks

The validator scores skills on a 100-point scale checking for:
- YAML frontmatter presence and correctness
- Name format (lowercase, hyphens, max 64 chars)
- Description quality and length
- Content depth and structure
- Security concerns (hardcoded paths, secrets, destructive commands)
- Best practice adherence (allowed-tools, argument placeholders, supporting file references)

## Prerequisites

- **ClawHub CLI**: `npm i -g @openclaw/cli`
- **Authentication**: `clawhub login` (uses GitHub OAuth)
- Skills must follow the [Agent Skills](https://agentskills.io) open standard

## Reference

For ClawHub publishing details, see [reference.md](reference.md).
