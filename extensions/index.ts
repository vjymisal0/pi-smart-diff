/**
 * pi-smart-diff - Official Extension Entrypoint for Pi Coding Agent
 */

import { getRawGitDiff, isGitRepository, getRepoBranch } from "../src/git-service.js";
import { parseUnifiedDiff } from "../src/diff-parser.js";
import { formatSummary, formatFullDiff, colors } from "../src/formatter.js";
import { checkSensitivePath, checkDiffContent, SecurityFinding } from "../src/security.js";

// Type definitions matching Pi ExtensionAPI interface
interface CommandContext {
  ui: {
    notify: (message: string, type?: "info" | "warning" | "error" | "success") => void;
    select?: (prompt: string, options: string[]) => Promise<string | null>;
    confirm?: (prompt: string) => Promise<boolean>;
    input?: (prompt: string) => Promise<string | null>;
  };
}

interface ToolDefinition {
  name: string;
  label?: string;
  description: string;
  parameters: any;
  execute: (toolCallId: string, params: any) => Promise<{ content: Array<{ type: string; text: string }> }>;
}

interface ExtensionAPI {
  registerCommand: (name: string, definition: { description: string; handler: (args: string, ctx: CommandContext) => Promise<void> | void }) => void;
  registerTool: (definition: ToolDefinition) => void;
  on?: (event: string, handler: (eventData: any, ctx: CommandContext) => Promise<void> | void) => void;
}

export default function (pi: ExtensionAPI) {
  // 1. Slash Command: /diff
  pi.registerCommand("diff", {
    description: "Display a smart colorized git diff of uncommitted changes",
    handler: async (args: string, ctx: CommandContext) => {
      if (!isGitRepository()) {
        ctx.ui.notify("Current directory is not a git repository.", "warning");
        return;
      }

      const raw = getRawGitDiff({ path: args.trim() || undefined });
      if (!raw || raw.trim().length === 0) {
        ctx.ui.notify("No uncommitted changes in working tree.", "info");
        return;
      }

      const parsed = parseUnifiedDiff(raw);
      const findings = scanSecurity(parsed);

      const summaryText = formatSummary(parsed, findings);
      const diffText = formatFullDiff(parsed, { showLineNumbers: true });

      console.log(summaryText);
      console.log(diffText);

      ctx.ui.notify(`Smart Diff rendered for ${parsed.totalFiles} changed file(s).`, "info");
    },
  });

  // 2. Slash Command: /diff-staged
  pi.registerCommand("diff-staged", {
    description: "Display a smart colorized git diff of staged changes",
    handler: async (_args: string, ctx: CommandContext) => {
      if (!isGitRepository()) {
        ctx.ui.notify("Current directory is not a git repository.", "warning");
        return;
      }

      const raw = getRawGitDiff({ staged: true });
      if (!raw || raw.trim().length === 0) {
        ctx.ui.notify("No staged changes found (use `git add` to stage files).", "info");
        return;
      }

      const parsed = parseUnifiedDiff(raw);
      const findings = scanSecurity(parsed);

      console.log(formatSummary(parsed, findings));
      console.log(formatFullDiff(parsed, { showLineNumbers: true }));

      ctx.ui.notify(`Staged Diff rendered for ${parsed.totalFiles} file(s).`, "info");
    },
  });

  // 3. Slash Command: /diff-summary
  pi.registerCommand("diff-summary", {
    description: "Show high-level metrics, changed functions, and secret scans without raw diff",
    handler: async (_args: string, ctx: CommandContext) => {
      if (!isGitRepository()) {
        ctx.ui.notify("Current directory is not a git repository.", "warning");
        return;
      }

      const raw = getRawGitDiff();
      const parsed = parseUnifiedDiff(raw);
      const findings = scanSecurity(parsed);

      console.log(formatSummary(parsed, findings));
      ctx.ui.notify(`Summary: +${parsed.totalAdditions} / -${parsed.totalDeletions} across ${parsed.totalFiles} files.`, "info");
    },
  });

  // 4. Slash Command: /diff-help
  pi.registerCommand("diff-help", {
    description: "Show pi-smart-diff usage guide and command reference",
    handler: async (_args: string, ctx: CommandContext) => {
      console.log(`
${colors.bold}${colors.cyan}pi-smart-diff Command Reference:${colors.reset}
  ${colors.bold}/diff [path]${colors.reset}       - Colorized diff of working tree changes
  ${colors.bold}/diff-staged${colors.reset}       - Colorized diff of staged changes
  ${colors.bold}/diff-summary${colors.reset}      - High-level files, additions, deletions, & secret audit
  ${colors.bold}/diff-help${colors.reset}         - Display this help message

${colors.bold}AI Tool:${colors.reset}
  The ${colors.green}smart_diff${colors.reset} tool is available to the model for semantic diff review.
      `);
      ctx.ui.notify("pi-smart-diff v1.0.0 ready.", "info");
    },
  });

  // 5. Register AI Tool for the LLM
  pi.registerTool({
    name: "smart_diff",
    label: "Smart Diff Inspector",
    description: "Inspect git repository changes with structural file stats, modified functions, and secret checks",
    parameters: {
      type: "object",
      properties: {
        target: {
          type: "string",
          enum: ["working_tree", "staged"],
          description: "Target changes to inspect (default: 'working_tree')",
        },
        path: {
          type: "string",
          description: "Optional specific file or folder path to filter",
        },
        summaryOnly: {
          type: "boolean",
          description: "If true, returns only the structural summary and file metrics without raw diff",
        },
      },
    },
    execute: async (_toolCallId: string, params: any) => {
      if (!isGitRepository()) {
        return {
          content: [{ type: "text", text: "Error: current workspace is not a Git repository." }],
        };
      }

      const staged = params?.target === "staged";
      const pathFilter = params?.path;
      const summaryOnly = params?.summaryOnly ?? false;

      const raw = getRawGitDiff({ staged, path: pathFilter });
      const parsed = parseUnifiedDiff(raw);
      const findings = scanSecurity(parsed);

      const branch = getRepoBranch();
      const payload: Record<string, any> = {
        branch,
        totalFiles: parsed.totalFiles,
        totalAdditions: parsed.totalAdditions,
        totalDeletions: parsed.totalDeletions,
        securityFindings: findings,
        files: parsed.files.map((f) => ({
          path: f.newPath,
          status: f.status,
          additions: f.additions,
          deletions: f.deletions,
          isLockfile: f.isLockfile,
          modifiedSymbols: f.symbols,
        })),
      };

      if (!summaryOnly) {
        payload.diff = formatFullDiff(parsed, {
          maxLinesPerFile: 150,
          collapseLockfiles: true,
          showLineNumbers: false,
        });
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(payload, null, 2),
          },
        ],
      };
    },
  });

  // 6. Lifecycle Event: notify on load
  if (pi.on) {
    pi.on("session_start", async (_data: any, ctx: CommandContext) => {
      ctx.ui.notify("✨ pi-smart-diff active. Type /diff or /diff-summary to inspect changes.", "info");
    });
  }
}

function scanSecurity(parsed: { files: any[] }): SecurityFinding[] {
  const findings: SecurityFinding[] = [];

  for (const file of parsed.files) {
    const pathFinding = checkSensitivePath(file.newPath);
    if (pathFinding) findings.push(pathFinding);

    const addedLines: { lineNum: number; content: string }[] = [];
    for (const hunk of file.hunks) {
      for (const l of hunk.lines) {
        if (l.type === "add") {
          addedLines.push({ lineNum: l.newLineNumber || 0, content: l.content });
        }
      }
    }

    const contentFindings = checkDiffContent(file.newPath, addedLines);
    findings.push(...contentFindings);
  }

  return findings;
}
