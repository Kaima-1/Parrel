# Parrel runbook

Keep this file open when something goes wrong. It covers the checks to run weekly, how to restore, how to roll back, and what to do in an incident (development guide 5.14 to 5.17).

## Weekly checks (Friday)

1. Open the admin console, Overview. Read the Setup status list, the Security check, the Background jobs card, the Weekly numbers table and the Free plan usage card. Anything marked with an exclamation mark or a growing number needs a look.
2. If the database or stored files bar is amber, plan an upgrade. If it is red, act the same day.
3. Open the Feedback tab and answer every new message. Open the Errors tab and mark fixed errors as fixed.
4. Open the Reports and Disputes tabs and clear anything older than two days.
5. In GitHub, Actions, confirm the Weekly database backup ran this week.

## Backups

The workflow in `.github/workflows/weekly-backup.yml` makes an encrypted copy of the database every Sunday and keeps it for 30 days as a workflow artifact. Use a private repository only.

Secrets to add in GitHub, Settings, Secrets and variables, Actions:

* `SUPABASE_DB_URL`: the database connection string from Supabase, Project Settings, Database. Use the session pooler string.
* `BACKUP_PASSPHRASE`: a long random phrase. Store it in a password manager. Without it the backups cannot be opened.

Restore drill, run once before launch and again every quarter. Run these on your own computer, in a folder where you saved the downloaded backup:

```
gpg --output parrel-backup.sql --decrypt parrel-backup.sql.gpg
psql "<connection string of a NEW empty Supabase project>" -f parrel-backup.sql
```

Check that the profile, store and order counts match the live project. A backup you have never restored is not a backup.

## Rolling back a bad release

1. Open the Cloudflare dashboard, Workers, the Parrel worker, Deployments.
2. Pick the last good deployment and choose Rollback.
3. If the release also ran a database script, do not undo it by hand. Write a new numbered script that fixes it and run that.
4. Tell testers what happened if they were affected.

## Incident levels

* Level 1, small: one page or one feature is broken, nothing is lost. Fix it in the next patch.
* Level 2, serious: sign in, checkout or orders do not work for many people. Roll back first, then find the cause. Post a short notice to testers.
* Level 3, critical: money is wrong, someone can see another person's data, or an account was taken over. Do these in order:
  1. Stop the damage. Roll back, or switch off the feature.
  2. Rotate every secret that could be involved (Supabase service key, Paystack keys, R2 keys, webhook secrets) and redeploy.
  3. Write down what happened, when, and who was affected.
  4. Tell the affected people plainly and promptly.
  5. Fix the cause, add a test that would have caught it, and note it below.

## Contacts and places to look

* Hosting and deploys: Cloudflare dashboard
* Database and sign in: Supabase dashboard, Logs
* Payments: Paystack dashboard, Transactions and Webhooks (when payments are switched on)
* Uptime: the health address `/api/health` returns ok when the app can reach the database

## Incident log

Add one line per Level 2 or Level 3 incident: date, what happened, cause, fix, what was added to stop it happening again.

## Related guides

* `docs/ENVIRONMENT.md`: every setting the app reads.
* `docs/AUTH_SETUP.md`: sign in, email and password reset setup in Supabase.
* `docs/DATABASE.md`: the order the SQL files run in.
* `docs/BETA_TEST_CHECKLIST.md`: what to test after each release.
