# Pawdoption setup guide

Steps that must be done in the Supabase, Google and Render dashboards. Replace `YOUR-APP` with the real Render service name.

## 1. Database (required)

Supabase Dashboard > **SQL Editor** > **New query** > paste all of [supabase_setup.sql](supabase_setup.sql) > **Run**.

- It is safe to run on the existing database. Accounts, posts and pets are kept.
- Supabase may warn about "destructive operations" because the script replaces policies and triggers. It does not delete data. Confirm to continue.
- The result should list 53 pets or more.

Run this **before** deploying the new version of the app, because the app uses the new columns.

## 2. Make the first admin (required)

1. Sign up on the site (or sign in with Google) and confirm the e-mail.
2. In the SQL Editor, run this with the e-mail address of that account:

   ```sql
   SELECT public.make_admin('your-email@example.com');
   ```

3. Sign out and sign in again, then open `/admin`.

More admins can be added in **Admin > Users > Make Admin**.

## 3. E-mail confirmation links (required)

The links opened `localhost` because Supabase's **Site URL** is still the default. The app now sends the correct address, but Supabase accepts it only after this step.

Supabase Dashboard > **Authentication** > **URL Configuration**:

| Setting | Value |
|---|---|
| Site URL | `https://YOUR-APP.onrender.com` |
| Redirect URLs | `https://YOUR-APP.onrender.com/**` |
| | `http://localhost:3000/**` |

Links in e-mails that were already sent still open the old address. Test with a new sign-up.

### Sending e-mail through your own SMTP (recommended)

Supabase's built-in e-mail service is meant for testing and has a very low hourly limit. With Gmail:

1. Google Account > **Security** > turn on 2-Step Verification, then create an **App password**.
2. Supabase Dashboard > **Authentication** > **Emails** > **SMTP Settings** > enable custom SMTP:

| Setting | Value |
|---|---|
| Sender e-mail | your Gmail address |
| Sender name | `Pawdoption` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | your Gmail address |
| Password | the 16-character app password |

Optional: paste the designs from [email-templates](email-templates) into **Authentication > Emails > Templates** (`confirmation.html` goes in "Confirm signup").

## 4. Google sign-in (SSO)

Until this is done, the Google button shows "Google sign-in is not enabled".

1. [Google Cloud Console](https://console.cloud.google.com/) > create a project > **OAuth consent screen**: External, app name `Pawdoption`. Publish the app, or add testers.
2. **Credentials** > **Create credentials** > **OAuth client ID** > Web application.
   - Authorized JavaScript origins: `https://YOUR-APP.onrender.com` and `http://localhost:3000`
   - Authorized redirect URI: `https://oljbzygaazzpkqnuvyfj.supabase.co/auth/v1/callback`
3. Supabase Dashboard > **Authentication** > **Sign In / Providers** > **Google** > enable, paste the Client ID and Client Secret > **Save**.

Admins use the same button. Opening `/admin` while signed out leads to the admin sign-in page, and Google returns to the admin panel.

## 5. Render

Push the code and let Render deploy it. No new environment variables are required. Optional ones:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public address, if you use a custom domain |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Contact address shown on the site. Without it, contact links open the support chat |

## 6. Check

- [ ] New sign-up: the e-mail link opens the Render site
- [ ] Browse shows more than 50 pets, and Store shows 13 Shopee products
- [ ] As a member: apply to adopt a pet, then open **My Adoptions**
- [ ] As an admin, in another browser: the bell shows the application. Confirm it and watch the pet change to **Adopted** without reloading
- [ ] As a member: press **Message Pawdoption** on a sample pet. As an admin: answer it in **Admin > Messages**
