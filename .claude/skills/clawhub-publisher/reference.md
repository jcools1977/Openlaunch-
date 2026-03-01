# ClawHub Publishing Reference

## SKILL.md Format

Every skill needs a `SKILL.md` with YAML frontmatter:

```yaml
---
name: skill-identifier          # lowercase, hyphens, max 64 chars
description: What it does        # max 1024 chars, required for ClawHub
version: 1.0.0                  # semver
disable-model-invocation: true  # prevent auto-invocation
user-invocable: true            # show in /slash menu
allowed-tools: Read, Grep       # restrict tool access
context: fork                   # run in isolated subagent
agent: Explore                  # subagent type when forked
argument-hint: [args]           # shown in autocomplete
metadata:
  openclaw:
    requires:
      env: [API_KEY]            # required env vars
      bins: [curl]              # required binaries
    primaryEnv: API_KEY
---

Markdown instructions follow here...
```

## ClawHub CLI Commands

| Command | Description |
|---------|-------------|
| `clawhub login` | Authenticate via GitHub OAuth |
| `clawhub whoami` | Show current user |
| `clawhub publish <path>` | Publish skill to registry |
| `clawhub install <slug>` | Install a skill locally |
| `clawhub inspect <slug>` | View skill details |
| `clawhub search <query>` | Vector search for skills |
| `clawhub list` | List installed skills |
| `clawhub update --all` | Update all skills |
| `clawhub delete <slug>` | Soft-delete a skill |

## Best Practices Checklist

1. Keep SKILL.md under 500 lines
2. Always include `name` and `description` in frontmatter
3. Use lowercase-hyphenated names (max 64 chars)
4. Write clear, specific descriptions for discoverability
5. Include numbered steps for task-type skills
6. Move detailed reference to supporting files
7. No hardcoded paths or secrets
8. No destructive commands without clear warnings
9. Use `allowed-tools` to restrict access for task skills
10. Reference supporting files from SKILL.md
11. Use `$ARGUMENTS` placeholders when accepting input
12. Use `context: fork` for heavy/isolated tasks
13. Audit third-party skills before enabling them

## Security Notes

- All skills published to ClawHub are scanned by VirusTotal
- Read SKILL.md and any scripts before installing third-party skills
- Use sandboxing when running untrusted skills
- Monitor for unexpected network calls or file access
- Never publish skills containing secrets or credentials
