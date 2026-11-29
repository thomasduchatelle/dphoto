# 02 — The authorizer authenticates only

Status: ready

## Description

The Lambda Authorizer stops checking the routes: it validates the access token and returns the identity from the
token claims. Its answer then depends only on the token, so the 30-minute cache keyed on the `Authorization` header
is correct ([ADR-0008](../../../docs/adr/0008-authorizer-authenticates-lambdas-authorise.md)).

Follow `specs/2026-12-authorisation-in-lambdas/design.md`, section "Authorizer: authentication only":

- `api/lambdas/authorizer`: remove `supportedRoutes`, `checkPermissions`, `routes.go` and `main_test.go`. A valid
  token returns `allowResponse(claims)` (context `userId`, `owner`, `scopes`, unchanged); a missing or invalid token
  returns `denyResponse()`. No DynamoDB access: `main()` no longer bootstraps the catalog domain if nothing else
  needs it.
- `deployments/cdk/lib/access/lambda-authoriser-construct.ts`: remove `grantCatalogReadAccess` from the authorizer
  lambda. Keep both authorizers and their cache settings as they are (`authorizer`: 30 min on `Authorization`;
  `mediaAuthorizer`: uncached).

Load the `go` and `cdk` skills.

## Dependencies

01 must be merged and deployed first: until then, the authorizer is the only check.

## Acceptance criteria

- The authorizer allows any valid token, on any route, and denies a missing or invalid token.
- The authorizer lambda has no IAM permission on the catalog table.
- `cd api/lambdas && go test ./...`, `make build-api`, and in `deployments/cdk`: `npm test`, `npm run synth:test`
  pass.

## Out of scope

- Any change of the authorizer cache, identity sources, or token transport.
- Loading anything from DynamoDB into the authorizer context.
