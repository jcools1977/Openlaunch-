/**
 * Status Checker - Verifies skill publication and provides reports.
 * The "check back in" step of the bot workflow.
 */

import { inspectSkill, checkAuth, checkCli } from './publisher.js';

/**
 * Run a full status check on the publishing environment and a skill.
 */
export async function fullStatusCheck(slug) {
  const report = {
    timestamp: new Date().toISOString(),
    slug,
    environment: {},
    skill: {},
    overall: 'unknown',
  };

  // Check CLI
  const cli = await checkCli();
  report.environment.cli = cli;

  // Check auth
  const auth = await checkAuth();
  report.environment.auth = auth;

  // Check skill if slug provided
  if (slug) {
    const skill = await inspectSkill(slug);
    report.skill = skill;
  }

  // Determine overall status
  if (!cli.installed) {
    report.overall = 'cli-missing';
  } else if (!auth.authenticated) {
    report.overall = 'not-authenticated';
  } else if (slug && !report.skill.found) {
    report.overall = 'not-published';
  } else if (slug && report.skill.found) {
    report.overall = 'published';
  } else {
    report.overall = 'ready';
  }

  return report;
}

/**
 * Format a status report for display.
 */
export function formatStatus(report) {
  const lines = [
    '  ┌─────────────────────────────────────────────┐',
    '  │          STATUS CHECK REPORT                 │',
    '  └─────────────────────────────────────────────┘',
    '',
    `  Time: ${report.timestamp}`,
    '',
  ];

  // Environment
  lines.push('  ENVIRONMENT:');
  const cliStatus = report.environment.cli?.installed ? 'installed' : 'NOT FOUND';
  lines.push(`    ClawHub CLI: ${cliStatus}`);
  if (report.environment.cli?.version) {
    lines.push(`    Version:     ${report.environment.cli.version}`);
  }

  const authStatus = report.environment.auth?.authenticated ? 'authenticated' : 'NOT LOGGED IN';
  lines.push(`    Auth:        ${authStatus}`);
  if (report.environment.auth?.user) {
    lines.push(`    User:        ${report.environment.auth.user}`);
  }
  lines.push('');

  // Skill status
  if (report.slug) {
    lines.push('  SKILL:');
    lines.push(`    Slug: ${report.slug}`);
    if (report.skill.found) {
      lines.push('    Status: PUBLISHED');
      lines.push(`    Details:\n${indent(report.skill.details, 6)}`);
    } else {
      lines.push('    Status: NOT FOUND on ClawHub');
    }
    lines.push('');
  }

  // Overall
  const statusMap = {
    'cli-missing': '[!] ClawHub CLI not installed. Run: npm i -g @openclaw/cli',
    'not-authenticated': '[!] Not logged in. Run: clawhub login',
    'not-published': '[!] Skill not yet published on ClawHub',
    'published': '[OK] Skill is live on ClawHub!',
    'ready': '[OK] Environment ready for publishing',
  };

  lines.push(`  RESULT: ${statusMap[report.overall] || report.overall}`);

  return lines.join('\n');
}

function indent(text, spaces) {
  if (!text) return '';
  const pad = ' '.repeat(spaces);
  return text.split('\n').map(l => pad + l).join('\n');
}
