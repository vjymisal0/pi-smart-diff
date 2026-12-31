# 🔍 pi-smart-diff

> **Smart colorized diff viewer, structural change summarizer, and commit safety reviewer for the [Pi Coding Agent](https://pi.dev) (`@earendil-works/pi-coding-agent`).**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Pi Package](https://img.shields.io/badge/pi--package-ready-blueviolet.svg)](https://pi.dev/packages)

---

## ✨ Features

- 🎨 **Colorized Terminal Diffs**: Clean, syntax-highlighted ANSI color display with line numbers and gutters.
- 📊 **Structural Summaries**: File-by-file visual progress bars (`■■■■···· +24 -6`), insertion/deletion metrics, and affected function/method badges.
- 🛡️ **Secret & Leak Detection**: Proactively detects and alerts on committed API keys, tokens (`ghp_`, `AKIA`, Stripe, Slack), and sensitive files (`.env`, `.pem`, `credentials.json`).
- ⚡ **Lockfile Collapse**: Automatically suppresses noisy 5,000-line diffs from `package-lock.json`, `pnpm-lock.yaml`, and `Cargo.lock`.
- 🤖 **AI Tool for the LLM**: Exposes a `smart_diff` tool to Pi so the agent can inspect structured git diffs without blowing through token context limits.
- 🚀 **Zero Heavy Dependencies**: Written in pure, modern TypeScript with minimal overhead.

---

## 📦 Installation

Install directly into Pi using the package manager:

```bash
pi install git:github.com/vjymisal0/pi-smart-diff
```

### Try Without Installing
You can test the extension on-the-fly for your current session:

```bash
pi -e https://github.com/vjymisal0/pi-smart-diff
```

---

## 💻 Slash Commands

| Command | Description |
| :--- | :--- |
| `/diff [path]` | Display formatted colorized git diff of all uncommitted working tree changes (or filter by specific file). |
| `/diff-staged` | Display colorized git diff of staged changes (`git diff --staged`). |
| `/diff-summary` | View a high-level table of modified files, addition/deletion ratios, and secret scanning alerts. |
| `/diff-help` | Display command usage, options, and shortcut guide. |

---

## 🤖 LLM Tool: `smart_diff`

When `pi-smart-diff` is installed, Pi gains access to the `smart_diff` tool. The agent can invoke this tool during workflows (such as pre-commit checks, code reviews, or remediation tasks):

```json
{
  "target": "working_tree",
  "path": "src/services/",
  "summaryOnly": false
}
```

The tool returns structured metadata:
- Total additions & deletions
- List of modified functions/methods (`modifiedSymbols`)
- Security alerts for suspicious credentials
- Truncated readable diff chunks

---

## 🛠️ Development & Building

```bash
# 1. Clone repository
git clone https://github.com/vjymisal0/pi-smart-diff.git
cd pi-smart-diff

# 2. Install dependencies
npm install

# 3. Build TypeScript
npm run build

# 4. Run tests
npm test
```

GitHub Actions runs the build and tests on every pull request and push to `main`.

### Releasing

The package is installed from this repository, not from npm, so `main` is what people get. For a version, raise `version` in `package.json`, merge to `main` once CI passes, then create a GitHub release with a `vX.Y.Z` tag.

---

## 📄 License

MIT © [Vijay Misal](https://github.com/vjymisal0)
