/**
 * Git Execution & Service Wrapper
 */

import { execSync } from "node:child_process";

export interface GitDiffOptions {
  staged?: boolean;
  ref?: string;
  path?: string;
  cwd?: string;
}

export function isGitRepository(cwd = process.cwd()): boolean {
  try {
    execSync("git rev-parse --is-inside-work-tree", {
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

  const args = ["diff"];
  if (staged) {
    args.push("--staged");
  } else if (ref) {
    args.push(ref);
  }

  // Preserve unified format with context
  args.push("-U3");

  if (path) {
    args.push("--", path);
  }

  try {
    const cmd = `git ${args.join(" ")}`;
    return execSync(cmd, {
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
    return execSync("git rev-parse --abbrev-ref HEAD", {
      cwd,
      encoding: "utf-8",
      windowsHide: true,
    }).trim();
  } catch {
    return "unknown";
  }
}
