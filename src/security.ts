/**
 * Sensitive File & Secret Detection for Git Diffs
 */

export interface SecurityFinding {
  severity: "high" | "medium" | "warning";
  file: string;
  line?: number;
  reason: string;
}

const SENSITIVE_FILE_PATTERNS = [
  /^\.env(\..+)?$/i,
  /\.pem$/i,
  /\.key$/i,
  /id_rsa(\.pub)?$/i,
  /id_ed25519(\.pub)?$/i,
  /credentials\.json$/i,
  /service-account.*\.json$/i,
  /secret.*\.ya?ml$/i,
  /htpasswd$/i,
];

const SECRET_PATTERNS = [
  { name: "AWS Access Key", pattern: /AKIA[0-9A-Z]{16}/ },
  { name: "GitHub Personal Access Token", pattern: /ghp_[0-9a-zA-Z]{36}/ },
  { name: "GitHub Fine-Grained PAT", pattern: /github_pat_[0-9a-zA-Z_]{82}/ },
  { name: "Slack Token", pattern: /xox[baprs]-[0-9a-zA-Z]{10,48}/ },
  { name: "Stripe API Key", pattern: /(sk|pk)_(test|live)_[0-9a-zA-Z]{24}/ },
  { name: "Generic Private Key", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "High-Entropy API Secret", pattern: /(api[_-]?key|secret[_-]?key|auth[_-]?token)\s*[:=]\s*['"][0-9a-zA-Z_\-]{20,}['"]/i },
];

export function checkSensitivePath(filePath: string): SecurityFinding | null {
  const fileName = filePath.split("/").pop() || filePath;
  for (const pattern of SENSITIVE_FILE_PATTERNS) {
    if (pattern.test(fileName)) {
      return {
        severity: "high",
        file: filePath,
        reason: `Sensitive credential file modified or added: '${fileName}'`,
      };
    }
  }
  return null;
}

export function checkDiffContent(filePath: string, addedLines: { lineNum: number; content: string }[]): SecurityFinding[] {
  const findings: SecurityFinding[] = [];

  for (const { lineNum, content } of addedLines) {
    for (const detector of SECRET_PATTERNS) {
      if (detector.pattern.test(content)) {
        findings.push({
          severity: "high",
          file: filePath,
          line: lineNum,
          reason: `Potential ${detector.name} detected on added line ${lineNum}`,
        });
      }
    }
  }

  return findings;
}
