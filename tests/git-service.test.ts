import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getRawGitDiff, getRepoBranch, isGitRepository } from "../src/git-service.js";

function withRepo(run: (cwd: string) => void): void {
  const cwd = mkdtempSync(join(tmpdir(), "pi-smart-diff-"));
  const git = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], { cwd, stdio: "ignore" });
  try {
    git("init", "-b", "main");
    writeFileSync(join(cwd, "my file.txt"), "one\n");
    writeFileSync(join(cwd, "other.txt"), "one\n");
    git("add", ".");
    git("commit", "-m", "first", "--no-gpg-sign");
    writeFileSync(join(cwd, "my file.txt"), "two\n");
    writeFileSync(join(cwd, "other.txt"), "two\n");
    run(cwd);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test("a path with spaces limits the diff to that file", () => {
  withRepo((cwd) => {
    const diff = getRawGitDiff({ cwd, path: "my file.txt" });
    assert.match(diff, /my file\.txt/);
    assert.doesNotMatch(diff, /other\.txt/);
  });
});

test("shell characters in a path are not run", () => {
  withRepo((cwd) => {
    for (const path of ["x & echo hi > made.txt", "x; echo hi > made.txt", "$(echo hi > made.txt)"]) {
      getRawGitDiff({ cwd, path });
      assert.equal(existsSync(join(cwd, "made.txt")), false, path);
    }
  });
});

test("a ref is compared, and is never read as an option", () => {
  withRepo((cwd) => {
    assert.match(getRawGitDiff({ cwd, ref: "HEAD" }), /\+two/);
    getRawGitDiff({ cwd, ref: "--output=made.txt" });
    assert.equal(existsSync(join(cwd, "made.txt")), false);
  });
});

test("reads the repository state", () => {
  withRepo((cwd) => {
    assert.equal(isGitRepository(cwd), true);
    assert.equal(getRepoBranch(cwd), "main");
  });
});
