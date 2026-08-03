import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const packageRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function readWorkflow(directory, name) {
  return readFileSync(join(packageRoot, directory, name), "utf8");
}

test("commitlint runs for pull requests and all branch pushes", () => {
  const workflow = readWorkflow("templates/workflows", "commitlint.yml");
  assert.match(workflow, /pull_request:\n  push:\n    branches: \["\*\*"\]/u);
  assert.match(workflow, /github\.event\.before/u);
  assert.match(workflow, /git merge-base "\$AFTER_SHA" "origin\/\$DEFAULT_BRANCH"/u);
  assert.match(workflow, /commitlint --from "\$FROM_SHA" --to "\$AFTER_SHA"/u);
});

test("branchlint runs for pull requests and branch pushes, not tag pushes", () => {
  const workflow = readWorkflow("templates/workflows", "branchlint.yml");
  assert.match(workflow, /pull_request:\n  push:\n    branches: \["\*\*"\]/u);
  assert.match(workflow, /github\.head_ref \|\| github\.ref_name/u);
});

test("active workflows match the templates copied to consuming repositories", () => {
  for (const name of ["commitlint.yml", "branchlint.yml"]) {
    assert.equal(readWorkflow(".github/workflows", name), readWorkflow("templates/workflows", name), name);
  }
});
