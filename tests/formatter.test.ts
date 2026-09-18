import test from "node:test";
import assert from "node:assert/strict";
import { parseUnifiedDiff } from "../src/diff-parser.js";
import { formatSummary, formatFullDiff, renderProgressBar, stripAnsi } from "../src/formatter.js";

const TEST_DIFF = `diff --git a/index.ts b/index.ts
index 0101010..0202020 100644
--- a/index.ts
+++ b/index.ts
@@ -10,3 +10,4 @@
-const old = true;
+const current = true;
+const added = "hello";
`;

test("renderProgressBar renders graphical additions and deletions", () => {
  const bar = renderProgressBar(10, 10, 10);
  assert.ok(bar.length > 0);
  assert.ok(bar.includes("■"));
});

test("formatSummary includes files and counts", () => {
  const parsed = parseUnifiedDiff(TEST_DIFF);
  const summary = stripAnsi(formatSummary(parsed));

  assert.ok(summary.includes("SMART DIFF SUMMARY"));
  assert.ok(summary.includes("Total Files Changed: 1"));
  assert.ok(summary.includes("index.ts"));
});

test("formatFullDiff includes line numbers and changes", () => {
  const parsed = parseUnifiedDiff(TEST_DIFF);
  const full = formatFullDiff(parsed, { showLineNumbers: true });

  assert.ok(full.includes("+ const current = true;"));
  assert.ok(full.includes("- const old = true;"));
});
