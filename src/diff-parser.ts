/**
 * Unified Git Diff Parser
 */

export interface DiffLine {
  type: "add" | "delete" | "context" | "header";
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface DiffHunk {
  header: string;
  scopeSymbol?: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface FileDiff {
  oldPath: string;
  newPath: string;
  status: "added" | "deleted" | "modified" | "renamed";
  isLockfile: boolean;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
  symbols: string[];
}

export interface ParsedDiff {
  files: FileDiff[];
  totalFiles: number;
  totalAdditions: number;
  totalDeletions: number;
}

const LOCKFILE_PATTERNS = [
  /package-lock\.json$/,
  /pnpm-lock\.yaml$/,
  /yarn\.lock$/,
  /Cargo\.lock$/,
  /Gemfile\.lock$/,
  /composer\.lock$/,
  /poetry\.lock$/,
  /flake\.lock$/,
];

export function isLockfile(path: string): boolean {
  return LOCKFILE_PATTERNS.some((p) => p.test(path));
}

export function parseUnifiedDiff(rawDiff: string): ParsedDiff {
  const files: FileDiff[] = [];
  const lines = rawDiff.split("\n");

  let currentFile: FileDiff | null = null;
  let currentHunk: DiffHunk | null = null;
  let oldLine = 0;
  let newLine = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // File header: diff --git a/... b/...
    if (line.startsWith("diff --git ")) {
      if (currentFile) {
        files.push(currentFile);
      }

      const match = line.match(/^diff --git a\/(.+) b\/(.+)$/);
      const oldPath = match ? match[1] : "unknown";
      const newPath = match ? match[2] : "unknown";

      currentFile = {
        oldPath,
        newPath,
        status: "modified",
        isLockfile: isLockfile(newPath),
        additions: 0,
        deletions: 0,
        hunks: [],
        symbols: [],
      };
      currentHunk = null;
      continue;
    }

    if (!currentFile) continue;

    // Detect new / deleted / renamed status
    if (line.startsWith("new file mode ")) {
      currentFile.status = "added";
      continue;
    } else if (line.startsWith("deleted file mode ")) {
      currentFile.status = "deleted";
      continue;
    } else if (line.startsWith("similarity index ") || line.startsWith("rename from ")) {
      currentFile.status = "renamed";
      continue;
    }

    // Skip index / --- / +++ metadata lines
    if (line.startsWith("index ") || line.startsWith("--- ") || line.startsWith("+++ ")) {
      continue;
    }

    // Hunk header: @@ -1,5 +1,6 @@ optionalFunctionHeader
    if (line.startsWith("@@ ")) {
      const hunkMatch = line.match(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/);
      if (hunkMatch) {
        const oldStart = parseInt(hunkMatch[1], 10);
        const oldLines = hunkMatch[2] ? parseInt(hunkMatch[2], 10) : 1;
        const newStart = parseInt(hunkMatch[3], 10);
        const newLines = hunkMatch[4] ? parseInt(hunkMatch[4], 10) : 1;
        const scope = (hunkMatch[5] || "").trim();

        oldLine = oldStart;
        newLine = newStart;

        currentHunk = {
          header: line,
          scopeSymbol: scope || undefined,
          oldStart,
          oldLines,
          newStart,
          newLines,
          lines: [],
        };

        if (scope && !currentFile.symbols.includes(scope)) {
          currentFile.symbols.push(scope);
        }

        currentFile.hunks.push(currentHunk);
      }
      continue;
    }

    // Process hunk lines
    if (currentHunk) {
      if (line.startsWith("+")) {
        currentFile.additions++;
        currentHunk.lines.push({
          type: "add",
          content: line.slice(1),
          newLineNumber: newLine++,
        });
      } else if (line.startsWith("-")) {
        currentFile.deletions++;
        currentHunk.lines.push({
          type: "delete",
          content: line.slice(1),
          oldLineNumber: oldLine++,
        });
      } else if (line.startsWith(" ") || line === "") {
        currentHunk.lines.push({
          type: "context",
          content: line.startsWith(" ") ? line.slice(1) : line,
          oldLineNumber: oldLine++,
          newLineNumber: newLine++,
        });
      }
    }
  }

  if (currentFile) {
    files.push(currentFile);
  }

  const totalAdditions = files.reduce((acc, f) => acc + f.additions, 0);
  const totalDeletions = files.reduce((acc, f) => acc + f.deletions, 0);

  return {
    files,
    totalFiles: files.length,
    totalAdditions,
    totalDeletions,
  };
}
