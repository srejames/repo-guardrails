# Workflow conventions

Workflow templates are public policy: they define the checks that consuming
repositories install and require before merging. Changes to them must preserve
the following conventions.

## Events and refs

- Run guardrail workflows for pull requests and pushes to every branch.
- Express push triggers with `push.branches`, rather than an unfiltered `push`,
  so Git tag pushes do not run branch-oriented checks.
- On pull requests, validate `github.head_ref`. On branch pushes, validate
  `github.ref_name`.
- Never pass a tag name to Branchlint. Tags use release versioning conventions,
  not the branch-name policy.
- Skip branch-deletion events. Local hooks identify deletions by an all-zero
  local object ID and must not invoke Branchlint for them.
- Local hooks validate only remote refs under `refs/heads/`; all tag and other
  ref namespaces are ignored.
- Dependabot branches follow the shared `dependabot/*` exemption and are still
  covered by pull-request and branch-push checks.
- Do not lint GitHub-managed merge-queue refs as human branch names. This
  version validates the pull-request source branch and does not subscribe these
  workflows to `merge_group`.

## Stable checks

- Keep the job names `Branchlint` and `Commitlint`. Repository rulesets depend
  on those exact status-check names.
- Use read-only `contents` permission unless a check has a documented reason
  for broader access.
- Pin the runtime major version and use the repository's locked dependencies.
- Give validation steps descriptive names and fail the job when validation
  fails.

## Templates and this repository

Node and shell templates should provide the same trigger and status-check
behavior even though their validation commands differ. When a convention
changes, update both adapters and their tests.

Repo Guardrails itself uses the Node adapter. Therefore:

```text
.github/workflows/branchlint.yml  = templates/node/workflows/branchlint.yml
.github/workflows/commitlint.yml  = templates/node/workflows/commitlint.yml
```

The conformance tests enforce this relationship. Do not run either adapter's
`init` command to update this repository; edit the canonical templates and the
corresponding checked-in workflows together.
