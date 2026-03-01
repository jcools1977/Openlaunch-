/**
 * Skill Validator - Checks SKILL.md files against ClawHub best practices.
 * Produces a validation report with errors, warnings, and suggestions.
 */

import { stat, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseFrontmatter } from './scanner.js';

const MAX_SKILL_LINES = 500;
const MAX_NAME_LENGTH = 64;
const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;

/**
 * Validate a single skill and return a report.
 */
export function validateSkill(skill) {
  const report = {
    name: skill.name,
    path: skill.relativePath,
    errors: [],
    warnings: [],
    suggestions: [],
    score: 100,
  };

  validateFrontmatter(skill, report);
  validateContent(skill, report);
  validateStructure(skill, report);
  validateBestPractices(skill, report);

  // Calculate score: -15 per error, -5 per warning, -2 per suggestion
  report.score = Math.max(
    0,
    100 - report.errors.length * 15 - report.warnings.length * 5 - report.suggestions.length * 2
  );

  report.grade = scoreToGrade(report.score);

  return report;
}

function validateFrontmatter(skill, report) {
  const fm = skill.frontmatter;

  // Must have frontmatter
  if (!skill.content.startsWith('---')) {
    report.errors.push('Missing YAML frontmatter (--- markers at top of file)');
    return;
  }

  // Name validation
  if (fm.name) {
    if (fm.name.length > MAX_NAME_LENGTH) {
      report.errors.push(`Name exceeds ${MAX_NAME_LENGTH} characters: "${fm.name}"`);
    }
    if (!NAME_PATTERN.test(fm.name)) {
      report.errors.push(
        `Name must be lowercase letters, numbers, and hyphens only: "${fm.name}"`
      );
    }
  } else {
    report.warnings.push('No "name" field in frontmatter (will use directory name)');
  }

  // Description is strongly recommended
  if (!fm.description) {
    report.errors.push(
      'Missing "description" field - ClawHub requires a description for discoverability'
    );
  } else if (fm.description.length < 20) {
    report.warnings.push('Description is very short - add more detail for better search results');
  } else if (fm.description.length > 300) {
    report.warnings.push('Description is very long - keep under 300 characters');
  }
}

function validateContent(skill, report) {
  const content = skill.content;
  const lines = content.split('\n');

  // Check length
  if (lines.length > MAX_SKILL_LINES) {
    report.warnings.push(
      `SKILL.md has ${lines.length} lines (recommended max: ${MAX_SKILL_LINES}). ` +
      'Move detailed reference to supporting files.'
    );
  }

  // Check for empty content after frontmatter
  const bodyMatch = content.match(/^---[\s\S]*?---\s*\n([\s\S]*)$/);
  if (bodyMatch) {
    const body = bodyMatch[1].trim();
    if (!body) {
      report.errors.push('Skill body is empty - add instructions for the agent to follow');
    } else if (body.length < 50) {
      report.warnings.push('Skill body is very short - add more detailed instructions');
    }
  }

  // Check for numbered steps (good practice for task skills)
  if (content.includes('disable-model-invocation: true')) {
    if (!/\d+\.\s/.test(content)) {
      report.suggestions.push(
        'Task skills benefit from numbered steps (1. Do X, 2. Do Y...)'
      );
    }
  }
}

function validateStructure(skill, report) {
  // For skill-type entries, check supporting files
  if (skill.type === 'skill' && skill.supportingFiles.length > 0) {
    // Good - has supporting files
    const hasReference = skill.content.includes('.md)') || skill.content.includes('.md]');
    if (!hasReference) {
      report.suggestions.push(
        'Supporting files found but not referenced in SKILL.md - add links so the agent knows about them'
      );
    }
  }
}

function validateBestPractices(skill, report) {
  const fm = skill.frontmatter;
  const content = skill.content;

  // Check for security-sensitive patterns
  if (content.includes('rm -rf') || content.includes('--force')) {
    report.warnings.push(
      'Contains potentially destructive commands (rm -rf, --force) - ensure these are intentional'
    );
  }

  // Check for hardcoded paths
  if (/\/Users\/\w+|\/home\/\w+|C:\\Users/i.test(content)) {
    report.errors.push('Contains hardcoded user paths - use relative paths or variables');
  }

  // Check for secrets patterns
  if (/(?:api[_-]?key|secret|password|token)\s*[:=]\s*\S+/i.test(content)) {
    report.errors.push(
      'Possible hardcoded secret detected - use environment variable references instead'
    );
  }

  // Suggest allowed-tools for task skills
  if (fm['disable-model-invocation'] === true && !fm['allowed-tools']) {
    report.suggestions.push(
      'Consider adding "allowed-tools" to restrict tool access for this task skill'
    );
  }

  // Check for $ARGUMENTS usage when it looks like args are expected
  if (fm['argument-hint'] && !content.includes('$ARGUMENTS') && !content.includes('$0')) {
    report.warnings.push(
      'Has argument-hint but no $ARGUMENTS or $N placeholder in content'
    );
  }

  // Suggest context: fork for heavy tasks
  if (content.length > 3000 && !fm.context) {
    report.suggestions.push(
      'This is a large skill - consider "context: fork" to run in an isolated subagent'
    );
  }
}

function scoreToGrade(score) {
  if (score >= 95) return 'A+';
  if (score >= 90) return 'A';
  if (score >= 85) return 'B+';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

/**
 * Validate all skills in a batch and return summary.
 */
export function validateAll(skills) {
  const reports = skills.map(validateSkill);

  const summary = {
    total: reports.length,
    passing: reports.filter(r => r.errors.length === 0).length,
    failing: reports.filter(r => r.errors.length > 0).length,
    averageScore: Math.round(
      reports.reduce((sum, r) => sum + r.score, 0) / (reports.length || 1)
    ),
    reports,
  };

  return summary;
}

/**
 * Format a validation report as a readable string.
 */
export function formatReport(report) {
  const lines = [];

  lines.push(`  Skill: ${report.name}`);
  lines.push(`  Path:  ${report.path}`);
  lines.push(`  Grade: ${report.grade} (${report.score}/100)`);
  lines.push('');

  if (report.errors.length > 0) {
    lines.push('  ERRORS:');
    report.errors.forEach(e => lines.push(`    [x] ${e}`));
    lines.push('');
  }

  if (report.warnings.length > 0) {
    lines.push('  WARNINGS:');
    report.warnings.forEach(w => lines.push(`    [!] ${w}`));
    lines.push('');
  }

  if (report.suggestions.length > 0) {
    lines.push('  SUGGESTIONS:');
    report.suggestions.forEach(s => lines.push(`    [~] ${s}`));
    lines.push('');
  }

  if (report.errors.length === 0 && report.warnings.length === 0) {
    lines.push('  All checks passed!');
  }

  return lines.join('\n');
}
