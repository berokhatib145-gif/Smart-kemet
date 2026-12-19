# Smart kemet Firestore Security Spec

## Data Invariants
1. PII (`email`, `savedPostIds`, `followingIds`, `joinedGroupIds`) lives strictly in `/privateUsers/{uid}` readable and writable only by `request.auth.uid == uid`.
2. Public profiles in `/publicUsers/{uid}` never contain email addresses or secrets.
3. Posts and stories require `authorId == request.auth.uid`, `createdAt == request.time`, strict `hasAll`/`hasOnly` keys, and size bounds on every string and array.
4. Stories enforce server-validated 24-hour expiry (`expiresAtMs > request.time.toMillis() && expiresAtMs <= request.time.toMillis() + 86700000`) and list queries enforce `resource.data.expiresAtMs > request.time.toMillis()`.
5. Posts enforce `resource.data.visibility == 'public'` on list queries.
6. Group messages and member lists are strictly gated by `exists(/databases/$(database)/documents/groups/{groupId}/members/{request.auth.uid})` (Master Gate).
7. Joining a group requires providing the group's exact matching `inviteCode` matching the parent group document (`get(group).data.inviteCode == incoming().inviteCode`).
8. Group invite lookups (`/groupInvites/{inviteCode}`) and video call rooms (`/calls/{callCode}`) allow single-doc `get` only (no `list`) so codes cannot be scraped.
9. WebRTC signaling messages under `/calls/{callCode}/participants/{targetUid}/signals/{signalId}` are readable/deletable strictly by `targetUid` and creatable only by verified call participants.

## Dirty Dozen Adversarial Payloads (all must return PERMISSION_DENIED)
1. Unauthenticated read of `/posts` or `/stories` -> denied.
2. User B reading `/privateUsers/{userA}` -> denied (PII leak guard).
3. User A creating `/posts/p1` with `authorId: userB` -> denied (identity spoofing).
4. User A adding shadow field `isVerified: true` to `/publicUsers/{userA}` -> denied (`hasOnly` gate).
5. User A creating `/posts/p2` with `visibility: "private"` -> denied (schema enum).
6. User A creating `/stories/s1` with `expiresAtMs` 30 days in the future -> denied (temporal bound).
7. User A listing `/stories` without `expiresAtMs > now` filter -> denied (list enforcer).
8. Non-member reading `/groups/{g1}/messages` -> denied (Master Gate).
9. Non-member creating `/groups/{g1}/members/{uid}` with wrong `inviteCode` -> denied.
10. User A listing `/groupInvites` or `/calls` to scrape links -> denied (`allow list: if false`).
11. User A updating someone else's post text -> denied (owner-only update).
12. User A injecting a 2KB document ID or 5000-char displayName -> denied (`isValidId` + `.size()`).
