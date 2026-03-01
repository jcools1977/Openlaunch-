/**
 * Publisher - Handles the ClawHub publishing workflow.
 * Wraps the `clawhub` CLI for authentication, publishing, and management.
 */

import { exec } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { promisify } from 'node:util';

const execAsync = promisify(exec);

const CLAWHUB_CLI = 'clawhub';

/**
 * Check if the clawhub CLI is installed and accessible.
 */
export async function checkCli() {
  try {
    const { stdout } = await execAsync(`${CLAWHUB_CLI} --version`);
    return { installed: true, version: stdout.trim() };
  } catch {
    return { installed: false, version: null };
  }
}

/**
 * Check authentication status with ClawHub.
 */
export async function checkAuth() {
  try {
    const { stdout } = await execAsync(`${CLAWHUB_CLI} whoami`);
    return { authenticated: true, user: stdout.trim() };
  } catch {
    return { authenticated: false, user: null };
  }
}

/**
 * Initiate the login flow via GitHub OAuth.
 */
export async function login() {
  try {
    const { stdout } = await execAsync(`${CLAWHUB_CLI} login`);
    return { success: true, message: stdout.trim() };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/**
 * Publish a skill directory to ClawHub.
 *
 * @param {string} skillDir - Path to the skill directory containing SKILL.md
 * @param {object} options - Publishing options
 * @param {string} options.version - Semantic version tag (e.g., "1.0.0")
 * @param {string} options.changelog - Changelog message for this version
 * @param {boolean} options.dryRun - If true, validate without publishing
 */
export async function publishSkill(skillDir, options = {}) {
  const { version, changelog, dryRun = false } = options;

  // Step 1: Validate the skill directory exists and has SKILL.md
  const skillMdPath = join(skillDir, 'SKILL.md');
  let skillContent;
  try {
    skillContent = await readFile(skillMdPath, 'utf-8');
  } catch {
    return {
      success: false,
      step: 'validate',
      message: `No SKILL.md found at ${skillMdPath}`,
    };
  }

  // Step 2: Build the publish command
  let cmd = `${CLAWHUB_CLI} publish "${skillDir}"`;
  if (version) cmd += ` --version ${version}`;
  if (changelog) cmd += ` --changelog "${changelog.replace(/"/g, '\\"')}"`;
  if (dryRun) cmd += ' --dry-run';

  // Step 3: Execute
  try {
    const { stdout, stderr } = await execAsync(cmd, { timeout: 60000 });
    return {
      success: true,
      step: 'publish',
      message: stdout.trim(),
      warnings: stderr ? stderr.trim() : null,
      dryRun,
    };
  } catch (err) {
    return {
      success: false,
      step: 'publish',
      message: err.message,
      stderr: err.stderr?.trim(),
    };
  }
}

/**
 * Check the status of a published skill on ClawHub.
 */
export async function inspectSkill(slug) {
  try {
    const { stdout } = await execAsync(`${CLAWHUB_CLI} inspect ${slug}`);
    return { found: true, details: stdout.trim() };
  } catch {
    return { found: false, details: null };
  }
}

/**
 * Search ClawHub for skills matching a query.
 */
export async function searchSkills(query) {
  try {
    const { stdout } = await execAsync(`${CLAWHUB_CLI} search "${query}"`);
    return { results: stdout.trim() };
  } catch (err) {
    return { results: null, error: err.message };
  }
}

/**
 * Build a publish manifest for review before publishing.
 * Creates a summary of what will be published.
 */
export function buildManifest(skill, options = {}) {
  const { version = '1.0.0', changelog = 'Initial release' } = options;
  const fm = skill.frontmatter;

  return {
    slug: fm.name || skill.name,
    version,
    changelog,
    description: fm.description || '(no description)',
    skillDir: skill.dir,
    skillPath: skill.path,
    supportingFiles: skill.supportingFiles,
    frontmatter: fm,
    publishCommand: `clawhub publish "${skill.dir}" --version ${version} --changelog "${changelog}"`,
  };
}

/**
 * Format a manifest for display.
 */
export function formatManifest(manifest) {
  const lines = [
    '  ┌─────────────────────────────────────────────┐',
    '  │         CLAWHUB PUBLISH MANIFEST             │',
    '  └─────────────────────────────────────────────┘',
    '',
    `  Slug:        ${manifest.slug}`,
    `  Version:     ${manifest.version}`,
    `  Description: ${manifest.description}`,
    `  Changelog:   ${manifest.changelog}`,
    '',
    `  Skill Path:  ${manifest.skillPath}`,
  ];

  if (manifest.supportingFiles.length > 0) {
    lines.push(`  Supporting:  ${manifest.supportingFiles.join(', ')}`);
  }

  lines.push('');
  lines.push('  Command:');
  lines.push(`    $ ${manifest.publishCommand}`);
  lines.push('');

  return lines.join('\n');
}
