#!/usr/bin/env node

/**
 * ClawhHub Skill Publisher Bot
 *
 * Interactive CLI bot that walks you through the full skill publishing lifecycle:
 *   1. Launch bot       - Start the interactive session
 *   2. Choose repo      - Pick a repository to scan for skills
 *   3. Publish skill    - Validate, review, and publish to ClawHub
 *   4. Check back in    - Verify publication status
 *
 * Usage:
 *   node src/index.js                    # Interactive mode
 *   node src/index.js --scan <path>      # Scan a repo for skills
 *   node src/index.js --validate <path>  # Validate skills in a repo
 *   node src/index.js --publish <path>   # Publish a skill directory
 *   node src/index.js --status <slug>    # Check publication status
 */

import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { stat } from 'node:fs/promises';
import { scanRepo, getRepoSummary } from './scanner.js';
import { validateSkill, validateAll, formatReport } from './validator.js';
import {
  checkCli, checkAuth, login,
  publishSkill, buildManifest, formatManifest,
} from './publisher.js';
import { fullStatusCheck, formatStatus } from './status.js';
import * as ui from './ui.js';

// ── Readline prompt helper ─────────────────────────────────────────

function createPrompt() {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const ask = (question) =>
    new Promise((resolve) => rl.question(question, resolve));

  const choose = async (question, options) => {
    console.log(`\n${question}\n`);
    options.forEach((opt, i) => {
      console.log(`  ${i + 1}. ${opt}`);
    });
    console.log();

    while (true) {
      const answer = await ask('  Enter choice (number): ');
      const num = parseInt(answer, 10);
      if (num >= 1 && num <= options.length) {
        return num - 1;
      }
      console.log(ui.warn('Invalid choice, try again.'));
    }
  };

  const confirm = async (question) => {
    const answer = await ask(`  ${question} (y/n): `);
    return answer.toLowerCase().startsWith('y');
  };

  const close = () => rl.close();

  return { ask, choose, confirm, close };
}

// ── STEP 1: Launch Bot ─────────────────────────────────────────────

async function launchBot(prompt) {
  console.log(ui.banner());
  console.log(ui.header(' STEP 1: LAUNCH BOT '));
  console.log(ui.info('Checking environment...\n'));

  // Check ClawHub CLI
  const cli = await checkCli();
  if (cli.installed) {
    console.log(ui.success(`ClawHub CLI found (${cli.version})`));
  } else {
    console.log(ui.warn('ClawHub CLI not found.'));
    console.log(ui.info('Install it with: npm i -g @openclaw/cli'));
    console.log(ui.info('Continuing in offline/dry-run mode...\n'));
  }

  // Check auth
  if (cli.installed) {
    const auth = await checkAuth();
    if (auth.authenticated) {
      console.log(ui.success(`Authenticated as: ${auth.user}`));
    } else {
      console.log(ui.warn('Not authenticated with ClawHub.'));
      const doLogin = await prompt.confirm('Would you like to login now?');
      if (doLogin) {
        console.log(ui.info('Starting login flow...'));
        const result = await login();
        if (result.success) {
          console.log(ui.success('Login successful!'));
        } else {
          console.log(ui.error(`Login failed: ${result.message}`));
          console.log(ui.info('You can still scan and validate skills offline.'));
        }
      }
    }
  }

  console.log(ui.success('Bot launched and ready!\n'));
}

// ── STEP 2: Choose Repo ────────────────────────────────────────────

async function chooseRepo(prompt) {
  console.log(ui.header(' STEP 2: CHOOSE REPO '));

  const repoPath = await prompt.ask('  Enter repo path (or "." for current directory): ');
  const resolved = resolve(repoPath.trim() || '.');

  // Validate path
  try {
    const s = await stat(resolved);
    if (!s.isDirectory()) {
      console.log(ui.error('Not a directory.'));
      return null;
    }
  } catch {
    console.log(ui.error(`Path not found: ${resolved}`));
    return null;
  }

  console.log(ui.info(`Scanning: ${resolved}\n`));

  // Scan for skills
  const summary = await getRepoSummary(resolved);

  if (summary.totalSkills === 0) {
    console.log(ui.warn('No skills found in this repository.'));
    console.log(ui.info('Looking for: SKILL.md files or .claude/commands/*.md files'));

    const createNew = await prompt.confirm('Would you like to create a new skill?');
    if (createNew) {
      return { path: resolved, skills: [], createNew: true };
    }
    return null;
  }

  // Display found skills
  console.log(ui.success(`Found ${summary.totalSkills} skill(s):\n`));
  console.log(ui.table([
    ['Skills (SKILL.md):', String(summary.skillFiles)],
    ['Commands (.md):',    String(summary.commandFiles)],
    ['With frontmatter:',  String(summary.withFrontmatter)],
    ['With extra files:',  String(summary.withSupportingFiles)],
  ]));
  console.log();

  console.log(ui.divider());
  summary.skills.forEach((skill, i) => {
    console.log(ui.skillCard(skill, i));
    if (i < summary.skills.length - 1) console.log();
  });
  console.log(ui.divider());

  return { path: resolved, skills: summary.skills, createNew: false };
}

// ── STEP 3: Publish Skill ──────────────────────────────────────────

async function publishFlow(prompt, repo) {
  console.log(ui.header(' STEP 3: PUBLISH SKILL '));

  let selectedSkill;

  if (repo.createNew) {
    console.log(ui.info('No existing skills found. Let\'s create one!\n'));
    console.log(ui.info('A new SKILL.md template will be generated.'));
    console.log(ui.info('After editing it, re-run the bot to publish.\n'));

    // Generate template path
    const name = await prompt.ask('  Skill name (lowercase, hyphens ok): ');
    const description = await prompt.ask('  Short description: ');

    const template = generateSkillTemplate(name.trim(), description.trim());
    const skillDir = resolve(repo.path, '.claude', 'skills', name.trim());

    console.log(ui.info(`\nTemplate generated! Create this file:\n`));
    console.log(`  ${skillDir}/SKILL.md\n`);
    console.log(ui.divider());
    console.log(template);
    console.log(ui.divider());

    return null;
  }

  // Select a skill to publish
  if (repo.skills.length === 1) {
    selectedSkill = repo.skills[0];
    console.log(ui.info(`Selected: ${selectedSkill.name}\n`));
  } else {
    const idx = await prompt.choose(
      'Which skill do you want to publish?',
      repo.skills.map(s => `${s.name} (${s.relativePath})`)
    );
    selectedSkill = repo.skills[idx];
  }

  // Validate
  console.log(ui.step(1, 3, 'Validating skill...\n'));
  const report = validateSkill(selectedSkill);
  console.log(formatReport(report));

  if (report.errors.length > 0) {
    console.log(ui.error('Skill has validation errors. Fix them before publishing.\n'));
    const proceed = await prompt.confirm('Publish anyway (not recommended)?');
    if (!proceed) return null;
  }

  // Build manifest
  console.log(ui.step(2, 3, 'Building publish manifest...\n'));
  const version = await prompt.ask('  Version (e.g., 1.0.0): ') || '1.0.0';
  const changelog = await prompt.ask('  Changelog message: ') || 'Initial release';

  const manifest = buildManifest(selectedSkill, {
    version: version.trim(),
    changelog: changelog.trim(),
  });
  console.log(formatManifest(manifest));

  // Confirm and publish
  console.log(ui.step(3, 3, 'Publishing...\n'));
  const doPublish = await prompt.confirm('Confirm publish to ClawHub?');

  if (!doPublish) {
    console.log(ui.info('Publication cancelled.'));
    console.log(ui.info(`To publish manually, run:\n  $ ${manifest.publishCommand}\n`));
    return manifest;
  }

  // Attempt publish
  const result = await publishSkill(selectedSkill.dir, {
    version: version.trim(),
    changelog: changelog.trim(),
  });

  if (result.success) {
    console.log(ui.success('Published successfully!'));
    if (result.warnings) console.log(ui.warn(result.warnings));
  } else {
    console.log(ui.error(`Publish failed: ${result.message}`));
    if (result.stderr) console.log(`  ${result.stderr}`);
    console.log(ui.info(`\nTo publish manually, run:\n  $ ${manifest.publishCommand}\n`));
  }

  return manifest;
}

// ── STEP 4: Check Back In ──────────────────────────────────────────

async function checkBackIn(prompt, manifest) {
  console.log(ui.header(' STEP 4: CHECK BACK IN '));

  const slug = manifest?.slug || await prompt.ask('  Skill slug to check: ');

  if (!slug?.trim()) {
    console.log(ui.warn('No slug provided. Skipping status check.'));
    return;
  }

  console.log(ui.info(`Checking status for: ${slug.trim()}\n`));
  const report = await fullStatusCheck(slug.trim());
  console.log(formatStatus(report));

  // Next steps
  console.log(ui.header(' NEXT STEPS '));
  console.log(`
  ${report.overall === 'published'
    ? ui.success('Your skill is live! Here\'s what you can do next:')
    : ui.info('Here are some helpful next steps:')}

  1. View on ClawHub:     https://clawhub.ai/skills/${slug.trim()}
  2. Install anywhere:    clawhub install ${slug.trim()}
  3. Update later:        clawhub publish "${manifest?.skillDir || '.'}" --version <next>
  4. Search for it:       clawhub search "${slug.trim()}"
  5. Share the link!
`);
}

// ── Skill Template Generator ───────────────────────────────────────

function generateSkillTemplate(name, description) {
  return `---
name: ${name || 'my-skill'}
description: ${description || 'A brief description of what this skill does'}
---

# ${name || 'My Skill'}

## What this skill does

Describe the purpose and behavior of this skill.

## Steps

1. First step the agent should take
2. Second step
3. Third step

## Guidelines

- Guideline for how the agent should behave
- Another guideline

## Examples

Example input: \`/\${name || 'my-skill'} some-argument\`

Expected behavior: Describe what should happen.
`;
}

// ── CLI Argument Handling ──────────────────────────────────────────

async function handleArgs(args) {
  if (args.includes('--scan')) {
    const path = args[args.indexOf('--scan') + 1] || '.';
    const summary = await getRepoSummary(resolve(path));
    console.log(JSON.stringify(summary, null, 2));
    return true;
  }

  if (args.includes('--validate')) {
    const path = args[args.indexOf('--validate') + 1] || '.';
    const skills = await scanRepo(resolve(path));
    const results = validateAll(skills);
    results.reports.forEach(r => {
      console.log(formatReport(r));
      console.log();
    });
    console.log(`\nOverall: ${results.passing}/${results.total} passing (avg score: ${results.averageScore})`);
    return true;
  }

  if (args.includes('--publish')) {
    const path = args[args.indexOf('--publish') + 1];
    if (!path) {
      console.log('Usage: --publish <skill-directory>');
      return true;
    }
    const result = await publishSkill(resolve(path));
    console.log(result.success ? `Published: ${result.message}` : `Failed: ${result.message}`);
    return true;
  }

  if (args.includes('--status')) {
    const slug = args[args.indexOf('--status') + 1];
    if (!slug) {
      console.log('Usage: --status <skill-slug>');
      return true;
    }
    const report = await fullStatusCheck(slug);
    console.log(formatStatus(report));
    return true;
  }

  return false;
}

// ── Main ───────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);

  // Handle CLI arguments
  if (args.length > 0) {
    const handled = await handleArgs(args);
    if (handled) return;
  }

  // Interactive mode
  const prompt = createPrompt();

  try {
    // Step 1: Launch
    await launchBot(prompt);

    // Step 2: Choose repo
    const repo = await chooseRepo(prompt);
    if (!repo) {
      console.log(ui.info('Exiting. Run again when ready!'));
      return;
    }

    // Step 3: Publish
    const manifest = await publishFlow(prompt, repo);

    // Step 4: Check back in
    if (manifest) {
      const doCheck = await prompt.confirm('\nCheck publication status?');
      if (doCheck) {
        await checkBackIn(prompt, manifest);
      }
    }

    console.log(ui.success('\nDone! Happy publishing.\n'));
  } finally {
    prompt.close();
  }
}

main().catch((err) => {
  console.error(ui.error(err.message));
  process.exit(1);
});
