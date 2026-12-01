# Guest checkout through anonymous sessions

A visitor can buy without an account. Before the first Cart write the web calls Better Auth's `anonymous` plugin (`POST /api/auth/sign-in/anonymous`), which creates a user with `isAnonymous: true` and a placeholder email (`<id>@anonymous.placeholder.invalid`) and signs it in. The Cart, checkout and the Order routes then keep working through `SessionGuard` unchanged, scoped to that user like any Customer's. Checkout takes the Address inline and a contact email and phone, which are stored on the Order; every Order email goes to that contact email. A Guest finds the Order again with `POST /api/orders/track` (Order number plus contact email or phone), without a session. When the Guest signs up and signs in, or signs in with a password or Google, the plugin's `onLinkAccount` calls `OrdersService.adoptGuest`: one transaction merges the Guest's Cart into the account's (quantities add up, capped at the Cart maximum) and moves their Orders to it; the plugin then deletes the anonymous user.

We rejected Orders with a null `userId` plus a cookie-held Cart token: every Cart and Order query, the guards and the scoping would need a second, session-less path, and the Cart would need its own table keyed by a token. With anonymous users the only new paths are checkout's inline Address and contact, Track order and the account merge.

## Consequences

- An anonymous user is never an Admin: a database check (`user_anonymous_not_admin`) refuses it and promotion answers 400. The Admin's user list leaves anonymous users out, and an Admin Order view shows a Guest's Order with the recipient's name and the contact email, marked `guest`.
- Guests cannot save Addresses; their checkout always takes the Address inline.
- Anonymous users accumulate: every visitor who adds to a Cart gets a user row, and those without Orders are never deleted yet. Sign-in as a Guest is rate-limited per IP; a cleanup job is a later step.
- Track order answers the same 404 for an unknown number and a wrong contact, so it cannot show which Order numbers exist, and allows 10 tries per IP and per Order number in 15 minutes. Order numbers are sequential, so the contact is the only secret; anyone who knows it sees the Order with its address. The limits are in memory and per process, like the sign-in limits.
- The merge locks the Guest's user row, and checkout takes a shared lock on it, so a checkout racing a sign-in buys the Cart before it moves or finds it empty. A Cart write racing a sign-in on the Guest's old session can be lost when the anonymous user is deleted.
- A moved Order keeps its Idempotency-Key, so a checkout retried after sign-in returns it; if the account already used the key, the moved Order's key gets its id appended.
