# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. Only verified blog administrators (`email_verified == true` and bootstrapped owner email or entry in `/admins/{uid}`) may create, update, or delete articles, or read draft articles.
2. Public visitors (including unauthenticated users) may only `get` or `list` articles where `status == 'published'`.
3. Every article `authorId` must equal `request.auth.uid` on creation and remain immutable on update.
4. `createdAt` must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on both create and update.
5. All string fields, document IDs, slugs, and arrays (`tags` <= 6, `specs` <= 8) enforce strict type and length boundaries.
6. Unknown/shadow keys are blocked via `hasOnly` and `affectedKeys().hasOnly(...)`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Create**: Anonymous/unauthenticated client creates `/articles/post-1` -> DENIED (`isAdmin()` fails).
2. **Unverified Admin Email Spoof**: Signed-in user with `email: 'hagakousaku@gmail.com'` and `email_verified: false` attempts create/update -> DENIED (`email_verified == true` fails).
3. **Non-Admin Signed-In Write**: Authenticated reader (`other@example.com`, `email_verified: true`) attempts to publish or edit an article -> DENIED (`isAdmin()` fails).
4. **Draft Leakage via Direct Get**: Unauthenticated user calls `getDoc(doc(db, 'articles', 'draft-id'))` where `status == 'draft'` -> DENIED (`resource.data.status == 'published'` fails).
5. **Blanket List Query Scraping Drafts**: Unauthenticated user runs `getDocs(collection(db, 'articles'))` without `where('status', '==', 'published')` -> DENIED (`allow list` enforces `resource.data.status == 'published'`).
6. **Shadow Field Injection**: Admin sends `{ ...validArticle, isVerified: true }` -> DENIED (`keys().hasOnly(...)` fails).
7. **Author UID Spoofing**: Admin sets `authorId: 'someone-else-uid'` on create -> DENIED (`data.authorId == request.auth.uid` fails).
8. **Immutable Field Mutation**: Admin attempts to modify `createdAt` or `authorId` during `update` -> DENIED (`affectedKeys().hasOnly(...)` + immutability check fails).
9. **Client Timestamp Forgery**: Admin sends `updatedAt: new Date('2020-01-01')` instead of `serverTimestamp()` -> DENIED (`incoming().updatedAt == request.time` fails).
10. **ID Poisoning**: Admin creates `/articles/${'a'.repeat(200)}` or `/articles/invalid$id` -> DENIED (`isValidId(articleId)` fails).
11. **Array Exhaustion**: Admin creates article with 20 `tags` or invalid non-string tag -> DENIED (`tags.size() <= 6` and element check fails).
12. **Self-Assigned Admin Escalation**: Non-admin authenticated user attempts `setDoc(doc(db, 'admins', uid), { role: 'admin', ... })` -> DENIED (`/admins/{userId}` writes restricted to bootstrapped owner).
