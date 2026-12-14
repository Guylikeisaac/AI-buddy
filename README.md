# Ask SyncUp: Profile Assistant & Candidate Enquiry System

Floating mascot chatbot on public profiles. It answers from the database using rules (no AI). For missing info it creates an enquiry, notifies the candidate, and sends the reply to the recruiter by email or WhatsApp. Recruiters never need an account.

## Run locally

```bash
brew services start mongodb-community   # or any MongoDB URI in .env.local
npm run indexes                          # once
npm run seed                             # demo candidate: kushagra-chaudhary-1
npm run dev                              # http://localhost:3000
```

- `/u/kushagra-chaudhary-1` is the public profile with the mascot (the recruiter view)
- `/inbox` is Profile Enquiries (the candidate view; in dev you are signed in as `DEV_USER`)
- `/c/<token>` is the recruiter's secure guest conversation link

Without `SMTP_HOST` / `WHATSAPP_TOKEN`, messages are printed to the server console and logged as `skipped` in NotificationLogs.

## Dropping it into SyncUp

1. Copy `components/ask-syncup/`, `lib/`, `app/api/`, `app/c/`, and `app/inbox/`.
2. Replace `getCurrentUser()` in `lib/auth.ts` with your session lookup.
3. Map your user document fields in `lib/db.ts` (`UserDoc`) if the names differ.
4. Render `<AskSyncUp username={u.username} candidateName={u.name} />` on the public profile page and `<InboxBell />` in the header.
5. Create two WhatsApp templates: `profile_enquiry_answer` (params: name, answer, link) and `profile_enquiry_declined` (params: name, link).

## API

| Method | Route | Who |
|---|---|---|
| POST | `/api/public/profiles/:username/ask` | anyone: maps question → fields, returns answered/missing |
| POST | `/api/public/profiles/:username/enquiries` | anyone: creates enquiry + session + guest link |
| GET | `/api/guest/conversations/:token` | guest: only their own conversation |
| GET / PATCH | `/api/me/enquiries` | candidate: inbox / mark read |
| POST | `/api/me/enquiries/:id/reply` | candidate: answer (optionally save to profile) |
| POST | `/api/me/enquiries/:id/decline` | candidate |
| POST | `/api/me/enquiries/:id/guest-access` | candidate: revoke/restore guest links |
| GET | `/api/me/enquiries/:id/conversation` | candidate: same conversation id |

## Security (spec §9)

- **Candidate control:** `field_visibility` per field: `public`, `on_request` (requestable but never shown), or `hidden` (never mentioned).
- **Guest links:** 256-bit random tokens; only SHA-256 hashes are stored. Links expire (`GUEST_LINK_TTL_DAYS`), can be revoked by the candidate, and are served with `no-referrer` and `noindex`.
- **Rate limits:** a TTL'd Mongo counter limits by IP, contact, candidate+contact and candidate total. A honeypot field, a link filter and a duplicate-pending check add extra protection.
- **Contacts:** contacts are validated and normalised (E.164 for WhatsApp, with disposable email domains blocked). They are masked everywhere except the send call.
- **Audit trail:** every in-app, email and WhatsApp send is written to `NotificationLogs` with its status and provider id.
