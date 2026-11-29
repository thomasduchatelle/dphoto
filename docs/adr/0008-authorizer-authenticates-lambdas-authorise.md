# ADR-0008: The authorizer authenticates, the lambdas authorise

- Status: accepted
- Date: 2026-11-29
- Scope: `api/lambdas/authorizer`, `api/lambdas/common`, every lambda behind the authorizer,
  `deployments/cdk/lib/access/lambda-authoriser-construct.ts`
- Supersedes: the October 2025 move of the authorisation from the lambdas into the authorizer
  (`specs/archived/2025-10_authorizer.md`)

## Context

The REST API is behind an API Gateway v2 HTTP with a Lambda authorizer. Since October 2025, the authorizer both
validates the access token and checks the route rules (`supportedRoutes`: owner of the album, visitor of the media,
...). The lambdas trust it and don't check anything.

The authorizer returns simple responses, cached 30 minutes on `$request.header.Authorization`
([ADR-0005](0005-browser-reaches-the-api-directly-with-its-own-access-token.md) relies on this cache). AWS
documents that a cached simple response "fully allows or denies all API requests that match the cached identity
source values", on every route using the authorizer. So the route rules only run on a cache miss: after one allowed
request, the same token reaches every route, on every owner's resources, for 30 minutes.

Options considered:

- **Disable the cache.** Correct, but the authorizer runs on every request, and its DynamoDB reads with it.
- **Key the cache on the route and path** (`$context.routeKey`, `$context.path`). Correct, but the cache rarely
  hits, and a revoked share or a denial stays cached for 30 minutes.
- **Return an IAM policy scoped to `routeArn`.** A cached policy for one route denies the others, unless the
  authorizer computes every resource the user may reach.
- **Split authentication and authorisation.** The authorizer answers a question that only depends on the token, the
  lambdas answer the one that depends on the resource.

## Decision

- **The Lambda Authorizer authenticates.** It validates the access token and returns the identity built from the
  token claims (`userId`, `owner`, `scopes`). It reads nothing from DynamoDB, so its cached answer can't go stale
  when permissions change. The cache stays at 30 minutes on the `Authorization` header.
- **Each lambda authorises.** It runs the rule of its operation (`pkg/acl/catalogacl`) on every request, through the
  `common.Authorised` wrapper which makes the rule a mandatory argument. Routes open to any authenticated user
  declare it explicitly with `common.AnyAuthenticatedUser`.
- **A test guards the convention.** A lambda behind the authorizer that doesn't use the wrapper fails the build.

## Consequences

- The route rules are enforced on every request; revoking a share is effective immediately.
- Owners are authorised from the token claims, without database read. Visitors pay one or two DynamoDB reads per
  request, in the lambda instead of the authorizer.
- Forgetting the rule in a new lambda opens its route to every authenticated user. The wrapper, the test, and the
  `expose-rest-api` skill are the safeguards.
- The mapping route → rule is no longer in a single table: it is spread across the lambdas, and checked in review.
- A token is accepted until its cached authorizer result expires, up to 30 minutes after the token itself expired.
  This was already the case.
