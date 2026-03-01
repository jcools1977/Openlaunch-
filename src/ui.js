/**
 * UI Helpers - Terminal formatting and display utilities.
 * Provides consistent, colorful output for the bot's interactive flow.
 */

// ANSI color codes
const C = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
};

export function banner() {
  return `
${C.cyan}${C.bold}
    ╔══════════════════════════════════════════════════╗
    ║                                                  ║
    ║    CLAWHUB SKILL PUBLISHER BOT                   ║
    ║    ─────────────────────────────                  ║
    ║    Scan ➜ Validate ➜ Publish ➜ Verify            ║
    ║                                                  ║
    ╚══════════════════════════════════════════════════╝
${C.reset}`;
}

export function header(text) {
  return `\n${C.bgBlue}${C.white}${C.bold} ${text} ${C.reset}\n`;
}

export function success(text) {
  return `${C.green}${C.bold}[OK]${C.reset} ${text}`;
}

export function error(text) {
  return `${C.red}${C.bold}[ERROR]${C.reset} ${text}`;
}

export function warn(text) {
  return `${C.yellow}[WARN]${C.reset} ${text}`;
}

export function info(text) {
  return `${C.cyan}[INFO]${C.reset} ${text}`;
}

export function step(num, total, text) {
  return `${C.magenta}${C.bold}[${num}/${total}]${C.reset} ${text}`;
}

export function skillCard(skill, index) {
  const fm = skill.frontmatter;
  const files = skill.supportingFiles.length;
  const type = skill.type === 'command' ? 'CMD' : 'SKILL';

  return [
    `  ${C.bold}${index + 1}. ${skill.name}${C.reset} ${C.dim}(${type})${C.reset}`,
    `     ${C.dim}Path: ${skill.relativePath}${C.reset}`,
    fm.description ? `     ${fm.description}` : `     ${C.dim}(no description)${C.reset}`,
    files > 0 ? `     ${C.dim}+${files} supporting file(s)${C.reset}` : '',
  ].filter(Boolean).join('\n');
}

export function gradeColor(grade) {
  if (grade.startsWith('A')) return C.green;
  if (grade.startsWith('B')) return C.cyan;
  if (grade.startsWith('C')) return C.yellow;
  return C.red;
}

export function divider() {
  return `${C.dim}  ${'─'.repeat(48)}${C.reset}`;
}

export function table(rows) {
  const maxKey = Math.max(...rows.map(([k]) => k.length));
  return rows.map(([k, v]) => `  ${k.padEnd(maxKey)}  ${v}`).join('\n');
}
