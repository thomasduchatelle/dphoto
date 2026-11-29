# 01 — Lambdas authorise their own requests

Status: ready

## Description

Each lambda behind the authorizer checks, on every request, that the current user may perform its operation on the
targeted resources. Today the check only happens in the Lambda Authorizer, whose cached answer is reused for every
route ([ADR-0008](../../../docs/adr/0008-authorizer-authenticates-lambdas-authorise.md)).

Follow `specs/2026-12-authorisation-in-lambdas/design.md`, section "Lambdas: the `Authorised` wrapper":

- `api/lambdas/common`: add `Authorised(authorise, handler)` and `AnyAuthenticatedUser`. `GetCurrentUserFromContext`
  becomes private, so handlers get the current user only through the wrapper.
- Every lambda of the table "Rule of each lambda" is started with `common.Authorised`, using its rule from
  `pkg/acl/catalogacl` (built with `pkgfactory.AclCatalogAuthoriser(ctx)`). Remove the `// Note: … permission
  check is already done by the Lambda Authorizer` comments.
- `pkg/acl/catalogacl`: `IsAuthorisedToListMedias` returns `aclcore.AccessForbiddenError` instead of
  `ErrAccessDenied`, which is removed.
- A Go test fails when a lambda of `api/lambdas` doesn't call `common.Authorised`, unless it's on the allowlist of
  lambdas not behind an authorizer.
- Update the `expose-rest-api` skill (`.agents/skills/expose-rest-api/SKILL.md`): step 2 describes the rule
  declared in the lambda with the wrapper, not in `api/lambdas/authorizer/main.go`. Update the `architecture` skill
  line describing `api/lambdas/authorizer`.

The authorizer is **not** changed in this issue: it keeps checking the routes until issue 02.

Load the `go` and `expose-rest-api` skills.

## Dependencies

None. Rebase on the latest `specs/2026-11-media-tagging` work first: any lambda it added must use the wrapper too.

## Acceptance criteria

- `Authorised` returns `401` without identity in the authorizer context, `403` when the rule denies, `500` when the
  rule fails otherwise, and the handler's response when the rule grants. It is tested table-driven in
  `api/lambdas/common`.
- Every lambda behind an authorizer applies the same rule as its route in today's `supportedRoutes`
  (`api/lambdas/authorizer/main.go`); routes open to any authenticated user say so with `AnyAuthenticatedUser`.
- The Go test fails if a new lambda forgets the wrapper.
- `cd api/lambdas && go test ./...`, `go test ./pkg/...`, and `make build-api` pass.

## Out of scope

- Removing the checks from the authorizer (issue 02).
- Changing any authorisation rule.
- Per-lambda GRANT/DENY tests: the rules are tested in `pkg/acl/catalogacl`, and the choice of rule is checked in
  review.
