# Rayus: rules for safe changes

Rayus is a production app containing customer data. Maintain existing behavior by default; only remove a feature or data when the user explicitly requests that specific removal.

- Start from the latest branch head. Inspect the current implementation, make scoped changes, review the diff and use non-forced, concurrency-safe updates.
- Never reset, truncate, reseed or drop customer tables, workspaces, integrations, local-storage namespaces, tasks, CRM, subscriptions, profile fields, saved campaigns or searches as part of a feature/deployment update. Never clear browser storage or force logout/re-authorization to refresh a UI bundle.
- Preserve account isolation, optimistic revision checking, pending local changes and backups. Additive and idempotent data migrations only; avoid destructive migrations, and obtain explicit approval before any necessary destructive operation. Do not overwrite previously populated fields with empty defaults.
- Never persist refresh tokens or Google OAuth bearer tokens in localStorage, workspace data, logs, or public code. The short-lived Gmail access token may be restored from same-tab sessionStorage only when the authenticated Rayus account, browser proof and configured client match. Clear on logout, explicit disconnect, invalid/expired authorization or account change. Do not revoke authorizations during normal reload/deploy.
- Workspace column IDs, task IDs, checklist, notes, photos, statuses and placements are user data; preserve them. New ordering and subtitle fields must remain backward-compatible. Do not sort columns automatically or display private notes as a public card subtitle.
- Validate JS syntax, focused regressions, desktop/mobile layout, and build/deployment status before promoting. Check no existing controls or data paths disappear.
