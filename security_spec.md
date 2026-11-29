# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Workspace Ownership**: A `/workspaces/{userId}` document can only be read, created, or updated by the authenticated user whose `request.auth.uid == userId` and whose email is verified (`request.auth.token.email_verified == true`).
2. **Inventory Ownership**: An `/inventories/{recordId}` document can only be read, listed, created, updated, or deleted by the authenticated user whose `ownerUid == request.auth.uid` and whose email is verified (`request.auth.token.email_verified == true`).
3. **Audit Log Relational Master Gate & Immutability**: An `/inventories/{recordId}/auditLogs/{auditId}` document can only be created or read by the verified owner of the parent `/inventories/{recordId}` document (`get(/databases/$(database)/documents/inventories/$(recordId)).data.ownerUid == request.auth.uid`). Audit log entries are strictly append-only (`allow update, delete: if false;`) and cannot be altered or deleted once written.
4. **Immutable Fields**: `uid`, `id`, `ownerUid`, `recordId`, and `createdAt` can never be modified after document creation.
5. **Strict Timestamps**: `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
6. **Bounded Sizes**: All string fields, array fields (`selectedPositions`, `komiteUyeleri`, `raciTasks`, `changes`), and integer `versionNumber` are strictly bounded to prevent resource exhaustion ("Denial of Wallet").

## 2. The "Dirty Dozen" Payloads
1. **Unauthenticated Write**: Creating `/inventories/rec_1` or `/inventories/rec_1/auditLogs/aud_1` with `auth == null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoof**: Creating `/inventories/rec_1/auditLogs/aud_1` with `email_verified: false` -> `PERMISSION_DENIED`.
3. **Cross-Tenant Identity Spoofing**: User A (`uid: "user_a"`) creating `/inventories/rec_1/auditLogs/aud_1` with `ownerUid: "user_b"` or under User B's parent inventory -> `PERMISSION_DENIED`.
4. **Shadow Field Injection (Create)**: Creating `/inventories/rec_1/auditLogs/aud_1` with extra field `tampered: true` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection (Update)**: Updating `/inventories/rec_1` with an undeclared key `hacked: "yes"` -> `PERMISSION_DENIED`.
6. **Audit Log Tampering (Update/Delete)**: Attempting to update or delete an existing `/inventories/rec_1/auditLogs/aud_1` entry -> `PERMISSION_DENIED`.
7. **Timestamp Forgery on Create**: Creating `/inventories/rec_1/auditLogs/aud_1` with a forged client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
8. **Orphaned Audit Log Write**: Creating `/inventories/nonexistent_rec/auditLogs/aud_1` where parent inventory does not exist -> `PERMISSION_DENIED`.
9. **ID Poisoning Attack**: Creating a document with an invalid `auditId` or `recordId` containing special characters or exceeding 128 chars -> `PERMISSION_DENIED`.
10. **Array Exhaustion Attack**: Creating `/inventories/rec_1/auditLogs/aud_1` with `changes` containing 500 items (exceeding max 60) -> `PERMISSION_DENIED`.
11. **Value Poisoning Attack**: Updating `versionNumber` with a string `"1"` or negative integer `-5`, or injecting malformed change object -> `PERMISSION_DENIED`.
12. **Unauthorized List Scraping**: Listing `/inventories/{recordId}/auditLogs` without filtering `resource.data.ownerUid == request.auth.uid` -> `PERMISSION_DENIED`.
