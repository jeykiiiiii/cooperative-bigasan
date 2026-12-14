# Cooperative Bigasan

The app uses Supabase Auth and a private Supabase Postgres schema. TanStack Start validates each user with Supabase before looking up their active membership by confirmed email. The server runs cooperative actions inside transactions. A shared transaction lock serializes requests for this small cooperative.

## Connect a new Supabase project

1. Run the [schema migration](supabase/migrations/202612140001_cooperative.sql) followed by the [server role migration](supabase/migrations/202612140002_app_role.sql) once in the project's SQL editor. The private table stores the original entity fields as JSONB. No tables need to be exposed in the Data API.
2. Copy the two VITE_ entries from [.env.example](.env.example) to .env.local and fill in the project URL and publishable key. Put DATABASE_URL in .env.local for the local Nitro server. Use the project's Postgres pooler URI with a URL-encoded password and sslmode=verify-full. Use the bigasan_app role with a unique generated password. Enable LOGIN on this role after provisioning. The pooler username is bigasan_app.PROJECT_REF. The role has an explicit RLS policy for the cooperative table. Keep this credential server-side. For deployment set DATABASE_URL as a sensitive server environment variable on Vercel and supply the public variables at build time.
3. Enable email and password login with email confirmation. Set the Supabase Auth site URL to your app origin and allow the app root and /reset-password as redirect URLs. Include your local Vite origin during development.
4. Run `npm ci` and `npm run dev`. Register at /register and verify the first president's email. No account automatically receives access.
5. For an empty database only, replace the sample email below with the confirmed address and run the SQL in the Supabase SQL editor. The statement only creates a membership for an existing verified account if there are no members yet.

```sql
insert into bigasan.records(kind,body)
select 'Member', jsonb_build_object(
  'member_id','CB-0001','full_name','Cooperative President',
  'position','president','status','active','user_email',lower(email),
  'qr_token',gen_random_uuid(),'date_registered',current_date
)
from auth.users
where lower(email)='replace-me@example.invalid'
  and email_confirmed_at is not null
  and not exists(select 1 from bigasan.records where kind='Member');
```

Sign in again. Register additional members on the Members screen, then have each member sign up with the matching email and confirm it. Registration does not send officer invitations.

## Verification and scope

Run `npm test` for a local PGlite migration and transaction test, `npm run lint` for lint checks and `npm run build` for the browser and server bundles.

The export contained no database rows or account passwords. The original entity definitions are archived in export-reference. Several definitions and screens contained only the word Suggest. The replacement report pages show sales records, and the reconstructed forms provide basic workflows. Historical imports, MFA screens and full reports are outside this build.
