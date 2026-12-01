# Authorisation in the lambdas — Design

The "how". See [spec.md](./spec.md) for the "what", and
[ADR-0008](../../docs/adr/0008-authorizer-authenticates-lambdas-authorise.md) for the decision.

## Context boundary

| Layer | Component                    | Responsibility                                                                                           |
|-------|------------------------------|----------------------------------------------------------------------------------------------------------|
| ACL   | `pkg/acl/catalogacl`         | Authorisation rules, unchanged (one error type for a denial, see below).                                 |
| API   | `api/lambdas/common`         | `Authorised` wrapper: reads the identity, runs the rule, maps a denial to `403`, then runs the handler.  |
| API   | `api/lambdas/<operation>`    | Declares its rule and wraps its handler with `common.Authorised`.                                        |
| API   | `api/lambdas/authorizer`     | Validates the token and returns the identity. No route table, no DynamoDB access.                        |
| Infra | `deployments/cdk/lib/access` | Authorizer cache unchanged (30 min on `Authorization`); authorizer lambda loses its catalog read access. |

## Authorizer: authentication only

The handler keeps `extractToken` and the token decoding, and returns `allowResponse(claims)` for any valid token. The context is built **from the token claims only**: `userId`, `owner`, `scopes` (as today). Nothing is read from DynamoDB, so the cached answer can't go stale when permissions change.

Removed: `supportedRoutes`, `checkPermissions`, `routes.go`, and their test (`main_test.go`). The rules keep their own tests in `pkg/acl/catalogacl/authorise_test.go`.

Both authorizers stay ([ADR-0005](../../docs/adr/0005-browser-reaches-the-api-directly-with-its-own-access-token.md)):

- `authorizer`: `identitySource` `$request.header.Authorization` (default), `resultsCacheTtl` 30 min — unchanged;
- `mediaAuthorizer` (`get-media`): cookie, uncached — unchanged.

## Lambdas: the `Authorised` wrapper

Every handler behind an authorizer is started through one wrapper of `api/lambdas/common`, which makes the authorisation rule a mandatory argument:

```go
type AuthoriseFunc func (ctx context.Context, request *events.APIGatewayV2HTTPRequest, user usermodel.CurrentUser) error
type AuthenticatedHandler func (ctx context.Context, request *events.APIGatewayV2HTTPRequest, user usermodel.CurrentUser) (Response, error)

func Authorised(authorise AuthoriseFunc, handler AuthenticatedHandler) func (events.APIGatewayV2HTTPRequest) (Response, error)

// AnyAuthenticatedUser is the explicit rule of the routes open to any authenticated user.
func AnyAuthenticatedUser(ctx context.Context, request *events.APIGatewayV2HTTPRequest, user usermodel.CurrentUser) error
```

`Authorised`:

1. reads the `CurrentUser` from the authorizer context — `401` if missing;
2. calls `authorise` — `403` on `aclcore.AccessForbiddenError`, `500` on any other error;
3. calls `handler` with the same `CurrentUser`.

`GetCurrentUserFromContext` becomes private to `common`: a handler can only obtain the current user through the wrapper. A Go test in `api/lambdas/common` lists the folders of `api/lambdas` and fails when a lambda's `main.go`
doesn't call `common.Authorised`, unless it is on an explicit allowlist of lambdas not behind an authorizer (`authorizer`, `cognito-pre-token`, `oauth-token`, `oauth-revoke`, `version`, `env-config`, `not-found`, `async-*`,
`sys-*`). The allowlist mirrors the route whitelist of `deployments/cdk/lib/stacks/application-stack.test.ts`.

A denial has one error: `catalogacl.ErrAccessDenied` (only returned by `IsAuthorisedToListMedias`) is replaced by
`aclcore.AccessForbiddenError`, so the wrapper maps a single error to `403`.

### Rule of each lambda

Same rules as today's `supportedRoutes`:

| Lambda                   | Route(s)                                                            | Rule                       |
|--------------------------|---------------------------------------------------------------------|----------------------------|
| `list-albums`            | `GET /api/v1/albums`                                                | `AnyAuthenticatedUser`     |
| `list-owners`            | `GET /api/v1/owners`                                                | `AnyAuthenticatedUser`     |
| `list-users`             | `GET /api/v1/users`                                                 | `AnyAuthenticatedUser`     |
| `create-album`           | `POST /api/v1/albums`                                               | `CanCreateAlbum`           |
| `list-medias`            | `GET …/owners/{owner}/albums/{folderName}/medias`                   | `IsAuthorisedToListMedias` |
| `delete-album`           | `DELETE …/owners/{owner}/albums/{folderName}`                       | `CanDeleteAlbum`           |
| `amend-album-dates`      | `PUT …/owners/{owner}/albums/{folderName}/dates`                    | `CanAmendAlbumDates`       |
| `amend-album-name`       | `PUT …/owners/{owner}/albums/{folderName}/name`                     | `CanRenameAlbum`           |
| `randomize-album-covers` | `POST …/owners/{owner}/albums/{folderName}/covers/refresh`          | `CanAmendAlbumDates`       |
| `share-album`            | `PUT`, `DELETE …/owners/{owner}/albums/{folderName}/shares/{email}` | `CanShareAlbum`            |
| `tag-media`              | `PUT`, `DELETE …/owners/{owner}/medias/{mediaId}/tags/{tag}`        | `CanManageTags`            |
| `list-tags`              | `GET …/owners/{owner}/tags`                                         | `CanManageTags`            |
| `search-medias`          | `GET /api/v1/medias`                                                | `AnyAuthenticatedUser`     |
| `favorite-media`         | `PUT`, `DELETE …/owners/{owner}/medias/{mediaId}/favorite`          | `IsAuthorisedToViewMedia`  |
| `get-media`              | `GET …/owners/{owner}/medias/{mediaId}/{filename}`                  | `IsAuthorisedToViewMedia`  |

Lambdas added by in-flight features follow the same pattern; the Go test catches the ones that don't.

## Response codes

| Case                                  | Before                                  | After                                   |
|---------------------------------------|-----------------------------------------|-----------------------------------------|
| No `Authorization` header             | `401` (API Gateway)                     | unchanged                               |
| Invalid or expired token (cache miss) | `403` (API Gateway)                     | unchanged                               |
| Valid token, operation denied         | `403` (API Gateway), on cache miss only | `403` from the lambda, on every request |

The web treats any non-`401` error the same way (`CatalogError`), so the change of body from the API Gateway's
`{"message":"Forbidden"}` to the lambda's `{"error":"access forbidden: …"}` needs no web change.

## Rollout

The order keeps the API safe at every step:

1. The lambdas authorise their requests (issue 01). The authorizer still checks too: requests are checked twice on a cache miss, never zero times.
2. The authorizer stops checking the routes (issue 02).

## Cost

Owners are authorised from the token claims (`user.Owner`): no extra DynamoDB read. Visitors pay what the authorizer paid on a cache miss, now on every request: one `GetItem` to list an album's medias, one query and one
`BatchGetItem` to view or like a media. `get-media` already ran its check on every request (uncached authorizer):
the check moves into its lambda, without extra invocation. The authorizer lambda no longer reads DynamoDB.
