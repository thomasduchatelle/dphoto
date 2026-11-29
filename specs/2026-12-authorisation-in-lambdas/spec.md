# Authorisation in the lambdas

## Intent

Close the authorisation bypass of the REST API: today a user who made one allowed request can call **any** route,
on **any** owner's resources, for up to 30 minutes.

The Lambda Authorizer of the API Gateway returns a simple allow/deny, cached 30 minutes on the `Authorization`
header only. AWS applies a cached simple response to every route behind that authorizer, so the per-route checks
in `api/lambdas/authorizer` only run on a cache miss. For example: a visitor opens a shared album (allowed, cached),
then for 30 minutes can delete an album, share it, tag its medias, or like any media of any owner.

The fix splits the two concerns, see
[ADR-0008](../../docs/adr/0008-authorizer-authenticates-lambdas-authorise.md):

- the **Lambda Authorizer authenticates**: it validates the access token and passes the identity to the lambdas.
  Its answer depends only on the token, so the 30-minute cache keyed on the token stays both correct and
  effective;
- **each lambda authorises** the request for the resources it targets, on every request.

## Vocabulary

- **Authentication**: proving who the user is, by validating their access token. Done once per token by the
  authorizer.
- **Authorisation**: deciding whether that user may perform this operation on this resource (an album, a media, an
  owner). Done by the lambda handling the request.
- **Authorisation rule**: a function of `pkg/acl/catalogacl` (`CanShareAlbum`, `IsAuthorisedToViewMedia`, ...)
  that grants or denies one operation. The rules don't change in this feature, only where they are called.

## Who can do what

Unchanged: every route keeps exactly the rule it has today in `api/lambdas/authorizer/main.go`. The difference is
that the rule is now enforced on **every** request.

## User journeys

1. **A visitor opens a shared album, then tries to delete it.** The listing of the album works; the deletion
   returns `403`, whatever the authorizer cache holds.
2. **An owner revokes a share.** The visitor's next request on that album is denied immediately (no 30-minute
   delay).
3. **A user without a token, or with an invalid one, calls the API.** Unchanged: `401` without `Authorization`
   header, `403` when the token is rejected.
4. **An owner browses their albums.** No extra latency: owners are authorised from the token claims, without any
   database read.

## Out of scope

- Changing the authorisation rules themselves (who can do what).
- Caching the visitor scopes: visitors keep paying one or two DynamoDB reads per request, so revoking a share takes
  effect immediately.
- Using the `owner:` scopes of the token in the rules instead of reading `MainOwnerScope` from DynamoDB (users with
  more than one owner).
- Rejecting a token that expires while its authorizer result is still cached (already the case today, bounded by
  the 30-minute TTL).
- Changing the token transport of the endpoints ([ADR-0005](../../docs/adr/0005-browser-reaches-the-api-directly-with-its-own-access-token.md)):
  `get-media` keeps its uncached cookie authorizer.
