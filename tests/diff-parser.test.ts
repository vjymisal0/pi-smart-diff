import test from "node:test";
import assert from "node:assert/strict";
import { parseUnifiedDiff, isLockfile } from "../src/diff-parser.js";
import { checkSensitivePath, checkDiffContent } from "../src/security.js";

const SAMPLE_DIFF = `diff --git a/src/math.ts b/src/math.ts
index 1111111..2222222 100644
--- a/src/math.ts
+++ b/src/math.ts
@@ -1,5 +1,6 @@ function calculateArea(width: number, height: number)
 const factor = 1.0;
-const legacy = 0;
+const result = width * height * factor;
+return result;
 }
diff --git a/new-file.txt b/new-file.txt
new file mode 100644
index 0000000..3333333
--- /dev/null
+++ b/new-file.txt
@@ -0,0 +1,2 @@
+Hello world
+Second line
`;

test("parseUnifiedDiff parses files, additions, and deletions", () => {
  const parsed = parseUnifiedDiff(SAMPLE_DIFF);

  assert.equal(parsed.totalFiles, 2);
  assert.equal(parsed.totalAdditions, 4);
  assert.equal(parsed.totalDeletions, 1);

  const file1 = parsed.files[0];
  assert.equal(file1.newPath, "src/math.ts");
  assert.equal(file1.status, "modified");
  assert.equal(file1.additions, 2);
  assert.equal(file1.deletions, 1);
  assert.deepEqual(file1.symbols, ["function calculateArea(width: number, height: number)"]);

  const file2 = parsed.files[1];
  assert.equal(file2.newPath, "new-file.txt");
  assert.equal(file2.status, "added");
  assert.equal(file2.additions, 2);
  assert.equal(file2.deletions, 0);
});

test("isLockfile detects standard package manager lockfiles", () => {
  assert.equal(isLockfile("package-lock.json"), true);
  assert.equal(isLockfile("pnpm-lock.yaml"), true);
  assert.equal(isLockfile("yarn.lock"), true);
  assert.equal(isLockfile("Cargo.lock"), true);
  assert.equal(isLockfile("src/index.ts"), false);
});

test("security checks flag credentials and API secrets", () => {
  const envFinding = checkSensitivePath(".env.production");
  assert.ok(envFinding);
  assert.equal(envFinding?.severity, "high");

  const safeFinding = checkSensitivePath("src/app.ts");
  assert.equal(safeFinding, null);

  const secretFindings = checkDiffContent("config.ts", [
    { lineNum: 10, content: "const token = 'ghp_123456789012345678901234567890123456';" },
  ]);
  assert.equal(secretFindings.length, 1);
  assert.match(secretFindings[0].reason, /GitHub Personal Access Token/);
});
