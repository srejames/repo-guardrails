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
});

test("workflow templates run on branches and exclude tag pushes", () => {
  for (const adapterName of adapterNames) {
    for (const workflowName of workflowNames) {
      const workflow = read(`templates/${adapterName}/workflows/${workflowName}`);
      assert.match(workflow, /push:\n    branches:\n      - "\*\*"\n  pull_request:/);
      assert.doesNotMatch(workflow, /on: \[push/);
    }
  }
});
