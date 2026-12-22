# Firestore Security Specification (Phase 0)

## Data Invariants
1. A `UserCloudProfile` document at `/users/{userId}` can only be read, created, or updated by its authenticated verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or the bootstrapped platform admin (`abdullahmohamadazeez787@gmail.com` with `email_verified == true`).
2. Every `CloudBotBackup` (`/users/{userId}/bots/{botDocId}`) and `CloudServiceBackup` (`/users/{userId}/services/{serviceDocId}`) belongs to an existing parent user profile (`exists(/databases/$(database)/documents/users/$(userId))`), enforces `ownerId == userId == request.auth.uid`, and never stores raw credential tokens.
3. All document IDs (`userId`, `botDocId`, `serviceDocId`) match `^[a-zA-Z0-9_-]+$` and `size() <= 128`.
4. All timestamps (`createdAt`, `updatedAt`) match server `request.time`, and `createdAt`, `uid`/`ownerId` are immutable on update.
5. No blanket `list` access across `/users`; subcollection `list` requires `resource.data.ownerId == request.auth.uid`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/{uid}`.
2. Cross-user read of `/users/{otherUid}` (PII leak attempt).
3. Unverified email spoof claiming admin email with `email_verified == false`.
4. Shadow/ghost field injection (`isAdmin: true`, `role: 'owner'`) in `UserCloudProfile` create or update.
5. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
6. Modifying immutable `uid` or `createdAt` during `UserCloudProfile` update.
7. Creating `/users/{uid}/bots/{botDocId}` with mismatched `ownerId != request.auth.uid`.
8. Creating orphan `/users/{uid}/bots/{botDocId}` when `/users/{uid}` parent doc does not exist.
9. Injecting oversized `name` (> 60 chars) or `botDocId` (> 128 chars or invalid chars like `../`).
10. Passing unbounded `modulesEnabled` (> 40 items) or invalid `platform` enum (`"irc"`).
11. Cross-user `list` query on `/users/{otherUid}/bots`.
12. Modifying `ownerId` or `botId` or `createdAt` during `CloudBotBackup` update.
