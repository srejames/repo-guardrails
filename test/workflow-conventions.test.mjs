import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../", import.meta.url);
const workflowNames = ["branchlint.yml", "commitlint.yml"];
const adapterNames = ["node", "shell"];

function read(relativePath) {
  return readFileSync(new URL(relativePath, root), "utf8");
}

test("this repository's workflows match the Node templates", () => {
  for (const workflowName of workflowNames) {
    assert.equal(
      read(`.github/workflows/${workflowName}`),
      read(`templates/node/workflows/${workflowName}`),
      `${workflowName} must match its Node template`,
    );
  }

  assert.equal(
    read(".husky/pre-push"),
    read("templates/node/husky/pre-push"),
    "the repository pre-push hook must match its Node template",
  );
});

test("workflow templates cover branch pushes and pull requests but not tags or merge queues", () => {
  for (const adapterName of adapterNames) {
    for (const workflowName of workflowNames) {
      const workflow = read(`templates/${adapterName}/workflows/${workflowName}`);
      assert.match(workflow, /push:\n    branches:\n      - "\*\*"\n  pull_request:/);
      assert.doesNotMatch(workflow, /^\s+tags(?:-ignore)?:/m);
      assert.doesNotMatch(workflow, /on: \[push/);
      assert.doesNotMatch(workflow, /^\s+merge_group:/m);
    }
  }
});

test("Branchlint workflows skip deleted branches and select the correct event branch", () => {
  for (const adapterName of adapterNames) {
    const workflow = read(`templates/${adapterName}/workflows/branchlint.yml`);
    assert.match(
      workflow,
      /if: github\.event_name != 'push' \|\| github\.event\.deleted == false/,
    );
    assert.match(workflow, /BRANCH_NAME: \$\{\{ github\.head_ref \|\| github\.ref_name \}\}/);
  }
});
