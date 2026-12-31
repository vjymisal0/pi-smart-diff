/**
 * Git Execution & Service Wrapper
 */

import { execFileSync } from "node:child_process";

export interface GitDiffOptions {
  staged?: boolean;
  ref?: string;
  path?: string;
  cwd?: string;
}

export function isGitRepository(cwd = process.cwd()): boolean {
  try {
    execFileSync("git", ["rev-parse", "--is-inside-work-tree"], {
      cwd,
      stdio: "ignore",
      windowsHide: true,
    });
    return true;
  } catch {
    return false;
  }
}

export function getRawGitDiff(options: GitDiffOptions = {}): string {
  const { staged = false, ref, path, cwd = process.cwd() } = options;

  // Preserve unified format with context
  const args = ["diff", "-U3"];
  if (staged) {
    args.push("--staged");
  } else if (ref) {
    // A ref that starts with "-" must not be read as an option.
    args.push("--end-of-options", ref);
  }

  if (path) {
    args.push("--", path);
  }

  try {
    // No shell: the path and ref reach git as plain arguments.
    return execFileSync("git", args, {
      cwd,
      encoding: "utf-8",
      maxBuffer: 10 * 1024 * 1024, // 10MB buffer
      windowsHide: true,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    return `Error fetching git diff: ${message}`;
  }
}

export function getRepoBranch(cwd = process.cwd()): string {
  try {
    return execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd,
      encoding: "utf-8",
      windowsHide: true,
    }).trim();
  } catch {
    return "unknown";
  }
}
