# Sign in and email setup

Do this once in the Supabase dashboard, under Authentication. It makes sign up, password reset and email change work well for real people.

## 1. Addresses
1. Authentication, URL Configuration. Set Site URL to your live address.
2. Add these to Redirect URLs, for the live address and for local work:
   * `https://your-site.example/auth/callback`
   * `http://localhost:3000/auth/callback`
3. Without these, the links in password reset and email change emails will not work.

## 2. Send email from your own address (important)
Supabase's built in email sender allows only a few emails an hour. With real users, sign up confirmations and password resets will start to fail. Use your own sender through Resend, which you already use for order emails.
1. In Resend, verify your domain and create an API key.
2. Supabase, Authentication, Emails, SMTP Settings. Turn on custom SMTP.
3. Host `smtp.resend.com`, port `465`, username `resend`, password the Resend API key.
4. Sender email an address on your verified domain, for example `no-reply@your-domain.example`. Sender name `Parrel`.

## 3. Password rules
1. Authentication, Sign In / Providers, Email. Set the minimum password length to 8.
2. If your plan has it, turn on leaked password protection.
3. Keep Confirm email on. People then prove they own the address.

## 4. Email templates
Authentication, Emails, Templates. Paste these. Keep the `{{ .ConfirmationURL }}` part exactly as it is.

### Confirm signup
Subject: `Confirm your Parrel account`
```html
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
  <p style="font-size:18px;font-weight:bold;margin:0 0 12px">Welcome to Parrel</p>
  <p style="font-size:15px;line-height:1.5;margin:0 0 20px">Tap the button to confirm your email and start shopping and sharing.</p>
  <p style="margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">Confirm my email</a></p>
  <p style="font-size:12px;color:#777;margin:0">If you did not sign up, you can ignore this message.</p>
</div>
```

### Reset password
Subject: `Reset your Parrel password`
```html
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
  <p style="font-size:18px;font-weight:bold;margin:0 0 12px">Choose a new password</p>
  <p style="font-size:15px;line-height:1.5;margin:0 0 20px">Tap the button to set a new password. The link works for one hour.</p>
  <p style="margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">Set a new password</a></p>
  <p style="font-size:12px;color:#777;margin:0">If you did not ask for this, ignore it. Your password has not changed.</p>
</div>
```

### Change email
Subject: `Confirm your new Parrel email`
```html
<div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111">
  <p style="font-size:18px;font-weight:bold;margin:0 0 12px">Confirm your new email</p>
  <p style="font-size:15px;line-height:1.5;margin:0 0 20px">Tap the button to use this address for your Parrel account.</p>
  <p style="margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="background:#111;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:bold;display:inline-block">Confirm new email</a></p>
  <p style="font-size:12px;color:#777;margin:0">If you did not ask for this, tell us at once from Settings, Help and feedback.</p>
</div>
```

## 5. Google sign in
1. Authentication, Sign In / Providers, Google. Add the client ID and secret from Google Cloud.
2. In Google Cloud, add the Supabase callback address shown on that page as an authorised redirect.

## 6. Check it works
1. Sign up with a new email and confirm it.
2. Ask for a password reset and open the link on your phone.
3. Change your email from Settings, Account.
If any email does not arrive, look in the spam folder, then in Supabase, Logs, Auth.
