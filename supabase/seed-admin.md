# Make an account an admin

Signup always creates a `citizen` profile, and the `profiles` trigger blocks role changes from the
browser role. Run this once in the Supabase SQL Editor as the project owner, with the email of the
account you want to promote.

```sql
-- Replace the email with your own account email.
update public.profiles
set role = 'admin'
where email = 'you@example.com';

-- Verify.
select id, email, role from public.profiles where role = 'admin';
```

Expected result: exactly one row with `role = 'admin'`.

Notes:

- If the update reports zero rows, the account has not signed up yet.
- Do not add a policy that lets authenticated users update `role`. The column grant is
  `full_name, avatar_url` only, and the trigger raises an exception on any role change that does
  not come from the service role.
- To demote an account, run the same update with `role = 'citizen'`.
