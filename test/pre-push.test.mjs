import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const zero = "0".repeat(40);
const oldSha = "1".repeat(40);
const newSha = "2".repeat(40);
const refMatrix = [
  ["branch create", `refs/heads/feat/5-add-search ${newSha} refs/heads/feat/5-add-search ${zero}`],
  ["branch update", `refs/heads/fix/5-update-search ${newSha} refs/heads/fix/5-update-search ${oldSha}`],
  ["branch delete", `(delete) ${zero} refs/heads/docs/5-old-guide ${oldSha}`],
  ["tag create", `refs/tags/v0.2.0 ${newSha} refs/tags/v0.2.0 ${zero}`],
  ["tag update", `refs/tags/latest ${newSha} refs/tags/latest ${oldSha}`],
  ["tag delete", `(delete) ${zero} refs/tags/v0.1.0 ${oldSha}`],
  ["other ref", `refs/notes/commits ${newSha} refs/notes/commits ${oldSha}`],
];

function executable(path, contents) {
  writeFileSync(path, contents);
  chmodSync(path, 0o755);
}

function calls(log) {
  return existsSync(log) ? readFileSync(log, "utf8").trim().split("\n") : [];
}

function runNodeHook(updates, failingBranch = "") {
  const directory = mkdtempSync(join(tmpdir(), "repo-guardrails-node-hook-"));
  const bin = join(directory, "bin");
  const log = join(directory, "calls.log");
  mkdirSync(bin);
  executable(
    join(bin, "npx"),
    `#!/bin/sh
printf '%s\\n' "$*" >> "$CALL_LOG"
[ "$*" != "--no -- repo-guardrails branchlint $FAIL_BRANCH" ]
`,
  );
  const result = spawnSync("sh", [join(root, "templates/node/husky/pre-push")], {
    encoding: "utf8",
    env: {
      ...process.env,
      CALL_LOG: log,
      FAIL_BRANCH: failingBranch,
      PATH: `${bin}:${process.env.PATH}`,
    },
    input: `${updates.join("\n")}\n`,
  });
  return { result, calls: calls(log) };
}

function runShellHook(updates, failingBranch = "") {
  const directory = mkdtempSync(join(tmpdir(), "repo-guardrails-shell-hook-"));
  const bin = join(directory, "bin");
  const guardrails = join(directory, ".repo-guardrails");
  const log = join(directory, "calls.log");
  mkdirSync(bin);
  mkdirSync(guardrails);
  executable(join(bin, "git"), `#!/bin/sh
printf '%s\\n' "$TEST_ROOT"
`);
  executable(
    join(guardrails, "branchlint.sh"),
    `#!/bin/sh
printf '%s\\n' "$1" >> "$CALL_LOG"
[ "$1" != "$FAIL_BRANCH" ]
`,
  );
  const result = spawnSync(join(root, "templates/shell/hooks/pre-push"), [], {
    encoding: "utf8",
    env: {
      ...process.env,
      CALL_LOG: log,
      FAIL_BRANCH: failingBranch,
      PATH: `${bin}:${process.env.PATH}`,
      TEST_ROOT: directory,
    },
    input: `${updates.join("\n")}\n`,
  });
  return { result, calls: calls(log) };
}

const adapters = [
  {
    name: "Node",
    run: runNodeHook,
    expected: [
      "--no -- repo-guardrails branchlint feat/5-add-search",
      "--no -- repo-guardrails branchlint fix/5-update-search",
    ],
  },
  {
    name: "shell",
    run: runShellHook,
    expected: ["feat/5-add-search", "fix/5-update-search"],
  },
];

for (const adapter of adapters) {
  test(`${adapter.name} pre-push implements the complete ref matrix`, async (t) => {
    for (const [label, update] of refMatrix) {
      await t.test(label, () => {
        const { result, calls: actual } = adapter.run([update]);
        assert.equal(result.status, 0, result.stderr);
        const expected = label.startsWith("branch ") && label !== "branch delete"
          ? [adapter.expected[label === "branch create" ? 0 : 1]]
          : [];
        assert.deepEqual(actual, expected);
      });
    }
  });

  test(`${adapter.name} pre-push handles multiple refs and propagates Branchlint failures`, () => {
    const updates = refMatrix.map(([, update]) => update);
    const successful = adapter.run(updates);
    assert.equal(successful.result.status, 0, successful.result.stderr);
    assert.deepEqual(successful.calls, adapter.expected);

    const failed = adapter.run(updates, "fix/5-update-search");
    assert.notEqual(failed.result.status, 0);
    assert.deepEqual(failed.calls, adapter.expected);
  });
}
