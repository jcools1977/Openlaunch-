/**
 * Skill Scanner - Finds SKILL.md files and .claude/commands/ in repositories.
 * Identifies publishable skills and gathers metadata about each one.
 */

import { readdir, stat, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const SKILL_FILENAME = 'SKILL.md';
const COMMANDS_DIR = '.claude/commands';
const SKILLS_DIR = '.claude/skills';

const IGNORE_DIRS = new Set([
  'node_modules', '.git', '.venv', 'venv', 'dist', 'build',
  '__pycache__', '.next', '.nuxt', 'coverage', '.cache',
]);

/**
 * Recursively scan a directory for SKILL.md files.
 */
async function walkForSkills(dir, rootDir, results = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;

    const fullPath = join(dir, entry.name);

    if (entry.isDirectory()) {
      await walkForSkills(fullPath, rootDir, results);
    } else if (entry.name === SKILL_FILENAME) {
      const content = await readFile(fullPath, 'utf-8');
      results.push({
        path: fullPath,
        relativePath: relative(rootDir, fullPath),
        dir: dir,
        content,
        type: 'skill',
      });
    } else if (entry.name.endsWith('.md') && dir.includes(COMMANDS_DIR)) {
      const content = await readFile(fullPath, 'utf-8');
      results.push({
        path: fullPath,
        relativePath: relative(rootDir, fullPath),
        dir: dir,
        content,
        type: 'command',
      });
    }
  }

  return results;
}

/**
 * List supporting files in a skill directory (non-SKILL.md files).
 */
async function listSupportingFiles(skillDir) {
  const files = [];
  try {
    const entries = await readdir(skillDir, { withFileTypes: true, recursive: true });
    for (const entry of entries) {
      if (!entry.isDirectory() && entry.name !== SKILL_FILENAME) {
        files.push(entry.name);
      }
    }
  } catch {
    // No supporting files
  }
  return files;
}

/**
 * Scan a repository path for all publishable skills.
 * Returns an array of skill descriptors with metadata.
 */
export async function scanRepo(repoPath) {
  const repoStat = await stat(repoPath).catch(() => null);
  if (!repoStat || !repoStat.isDirectory()) {
    throw new Error(`Not a valid directory: ${repoPath}`);
  }

  const rawSkills = await walkForSkills(repoPath, repoPath);

  const skills = await Promise.all(
    rawSkills.map(async (skill) => {
      const supportingFiles = skill.type === 'skill'
        ? await listSupportingFiles(skill.dir)
        : [];

      return {
        ...skill,
        supportingFiles,
        name: extractSkillName(skill),
        frontmatter: parseFrontmatter(skill.content),
      };
    })
  );

  return skills;
}

/**
 * Extract skill name from frontmatter or directory/filename.
 */
function extractSkillName(skill) {
  const fm = parseFrontmatter(skill.content);
  if (fm.name) return fm.name;

  if (skill.type === 'command') {
    return skill.path.split('/').pop().replace('.md', '');
  }

  // Use parent directory name
  const parts = skill.dir.split('/');
  return parts[parts.length - 1];
}

/**
 * Parse YAML frontmatter from a SKILL.md file.
 * Simple parser - handles the common fields without requiring a YAML library.
 */
export function parseFrontmatter(content) {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) return {};

  const yaml = match[1];
  const result = {};

  for (const line of yaml.split('\n')) {
    const kv = line.match(/^(\w[\w-]*):\s*(.+)$/);
    if (kv) {
      const [, key, value] = kv;
      // Handle booleans
      if (value === 'true') result[key] = true;
      else if (value === 'false') result[key] = false;
      else result[key] = value.replace(/^["']|["']$/g, '');
    }
  }

  return result;
}

/**
 * Get a summary of the repo's skill landscape.
 */
export async function getRepoSummary(repoPath) {
  const skills = await scanRepo(repoPath);

  return {
    totalSkills: skills.length,
    skillFiles: skills.filter(s => s.type === 'skill').length,
    commandFiles: skills.filter(s => s.type === 'command').length,
    withFrontmatter: skills.filter(s => Object.keys(s.frontmatter).length > 0).length,
    withSupportingFiles: skills.filter(s => s.supportingFiles.length > 0).length,
    skills,
  };
}
