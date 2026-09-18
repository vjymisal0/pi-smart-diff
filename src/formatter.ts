/**
 * Terminal UI Color & Format Engine for Smart Diffs
 */

import { ParsedDiff, FileDiff } from "./diff-parser.js";
import { SecurityFinding } from "./security.js";

// ANSI Terminal Colors
export const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  italic: "\x1b[3m",
  underline: "\x1b[4m",

  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  gray: "\x1b[90m",

  bgRed: "\x1b[41m",
  bgGreen: "\x1b[42m",
  bgYellow: "\x1b[43m",
  bgDark: "\x1b[100m",
};

export function stripAnsi(str: string): string {
  return str.replace(/\x1b\[[0-9;]*m/g, "");
}

export interface FormatOptions {
  color?: boolean;
  maxLinesPerFile?: number;
  collapseLockfiles?: boolean;
  showLineNumbers?: boolean;
}

export function renderProgressBar(additions: number, deletions: number, maxWidth = 10): string {
  const total = additions + deletions;
  if (total === 0) return `${colors.gray}[0]${colors.reset}`;

  const addBlocks = Math.round((additions / total) * maxWidth);
  const delBlocks = Math.min(maxWidth - addBlocks, Math.round((deletions / total) * maxWidth));

  const greenPart = `${colors.green}${"■".repeat(addBlocks)}${colors.reset}`;
  const redPart = `${colors.red}${"■".repeat(delBlocks)}${colors.reset}`;
  const grayPart = `${colors.gray}${"·".repeat(Math.max(0, maxWidth - addBlocks - delBlocks))}${colors.reset}`;

  return `${greenPart}${redPart}${grayPart}`;
}

export function formatSummary(parsed: ParsedDiff, findings: SecurityFinding[] = []): string {
  const lines: string[] = [];

  lines.push(`${colors.bold}${colors.cyan}═══════════════════════════════════════════════════════════════${colors.reset}`);
  lines.push(`${colors.bold} 📊 SMART DIFF SUMMARY${colors.reset}`);
  lines.push(`${colors.bold}${colors.cyan}═══════════════════════════════════════════════════════════════${colors.reset}`);

  if (findings.length > 0) {
    lines.push("");
    lines.push(`${colors.bold}${colors.bgRed}${colors.white} ⚠️  SECURITY & SECRET ALERTS (${findings.length}) ${colors.reset}`);
    for (const f of findings) {
      const loc = f.line ? `:${f.line}` : "";
      lines.push(`  ${colors.red}• [${f.severity.toUpperCase()}] ${colors.bold}${f.file}${loc}${colors.reset}: ${f.reason}`);
    }
  }

  lines.push("");
  lines.push(`  ${colors.bold}Total Files Changed:${colors.reset} ${parsed.totalFiles}`);
  lines.push(`  ${colors.bold}Total Insertions:${colors.reset}   ${colors.green}+${parsed.totalAdditions}${colors.reset}`);
  lines.push(`  ${colors.bold}Total Deletions:${colors.reset}    ${colors.red}-${parsed.totalDeletions}${colors.reset}`);
  lines.push("");

  if (parsed.files.length === 0) {
    lines.push(`  ${colors.dim}Working directory is clean. No changes detected.${colors.reset}`);
    lines.push("");
    return lines.join("\n");
  }

  lines.push(`${colors.bold}Changed Files:${colors.reset}`);
  for (const file of parsed.files) {
    const statusColor =
      file.status === "added" ? colors.green :
      file.status === "deleted" ? colors.red :
      file.status === "renamed" ? colors.yellow : colors.cyan;

    const statusBadge = `[${file.status.toUpperCase()[0]}]`;
    const progress = renderProgressBar(file.additions, file.deletions, 8);
    const lockNote = file.isLockfile ? ` ${colors.gray}(lockfile)${colors.reset}` : "";
    const symbolNote = file.symbols.length > 0 ? ` ${colors.dim}ƒ: ${file.symbols.slice(0, 2).join(", ")}${file.symbols.length > 2 ? "..." : ""}${colors.reset}` : "";

    lines.push(
      `  ${statusColor}${statusBadge}${colors.reset} ` +
      `${colors.bold}${file.newPath}${colors.reset}${lockNote} ` +
      `${colors.green}+${file.additions}${colors.reset} ` +
      `${colors.red}-${file.deletions}${colors.reset} ` +
      `${progress}${symbolNote}`
    );
  }

  lines.push("");
  return lines.join("\n");
}

export function formatFullDiff(parsed: ParsedDiff, options: FormatOptions = {}): string {
  const {
    maxLinesPerFile = 200,
    collapseLockfiles = true,
    showLineNumbers = true,
  } = options;

  const lines: string[] = [];

  for (const file of parsed.files) {
    lines.push(`${colors.bold}${colors.blue}───────────────────────────────────────────────────────────────${colors.reset}`);
    const statusIcon =
      file.status === "added" ? "✨" :
      file.status === "deleted" ? "🗑️" :
      file.status === "renamed" ? "🔁" : "📝";

    lines.push(
      `${statusIcon} ${colors.bold}${file.newPath}${colors.reset} ` +
      `(${colors.green}+${file.additions}${colors.reset} / ${colors.red}-${file.deletions}${colors.reset})`
    );

    if (file.isLockfile && collapseLockfiles) {
      lines.push(`   ${colors.gray}* Lockfile diff collapsed (${file.additions + file.deletions} lines). Use /diff --all to expand.${colors.reset}\n`);
      continue;
    }

    let renderedLines = 0;
    let truncated = false;

    for (const hunk of file.hunks) {
      const scopeBadge = hunk.scopeSymbol ? ` ${colors.dim}» ${hunk.scopeSymbol}${colors.reset}` : "";
      lines.push(` ${colors.cyan}${hunk.header}${colors.reset}${scopeBadge}`);

      for (const line of hunk.lines) {
        if (renderedLines >= maxLinesPerFile) {
          truncated = true;
          break;
        }

        const oldNum = showLineNumbers && line.oldLineNumber ? String(line.oldLineNumber).padStart(4, " ") : "    ";
        const newNum = showLineNumbers && line.newLineNumber ? String(line.newLineNumber).padStart(4, " ") : "    ";
        const gutter = showLineNumbers ? `${colors.gray}${oldNum} ${newNum}${colors.reset} ` : "";

        if (line.type === "add") {
          lines.push(`${gutter}${colors.green}+ ${line.content}${colors.reset}`);
        } else if (line.type === "delete") {
          lines.push(`${gutter}${colors.red}- ${line.content}${colors.reset}`);
        } else {
          lines.push(`${gutter}${colors.gray}  ${line.content}${colors.reset}`);
        }

        renderedLines++;
      }

      if (truncated) {
        const remaining = file.hunks.reduce((acc, h) => acc + h.lines.length, 0) - renderedLines;
        lines.push(`   ${colors.yellow}... [Truncated ${remaining} more lines for readability]${colors.reset}`);
        break;
      }
    }
    lines.push("");
  }

  return lines.join("\n");
}
