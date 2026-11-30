# AmPawn setup guide

Steps that must be done in the Supabase, Google and Render dashboards. Replace `YOUR-APP` with the real Render service name.

## 1. Database (required)

> The live project `oljbzygaazzpkqnuvyfj` has the script of 29 November 2026. **Run it again**: the version of 30 November adds the rules for posts (only the author can change a post, admins can delete it, and the author is notified).

[Open the SQL Editor of the live project](https://supabase.com/dashboard/project/oljbzygaazzpkqnuvyfj/sql/new), paste all of [supabase_setup.sql](supabase_setup.sql), and press **Run**.

- It is safe to run on the existing database, and to run again. Accounts, posts, pets, chats and applications are kept.
- Supabase may warn about "destructive operations" because the script replaces policies and triggers. It does not delete data. Confirm to continue.
- The result should list 53 pets or more.

Check that it worked. Every column of this result must be `true`:

```sql
SELECT to_regclass('public.adoption_status_history') IS NOT NULL AS history_exists,
       to_regclass('public.products') IS NOT NULL AS store_exists,
       EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'adoption_applications' AND column_name = 'admin_note') AS status_updates_work,
       NOT EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Public can add pets') AS only_admins_post,
       EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'community_posts_guard') AS moderation_is_protected,
       EXISTS (SELECT 1 FROM pg_policies WHERE policyname = 'Authors update posts' AND qual NOT LIKE '%is_admin%') AS only_authors_edit_posts,
       pg_get_functiondef('public.can_access_conversation(uuid)'::regprocedure) LIKE '%is_support AND%' AS chats_are_private;
```

### Posts that admins hid before this update

Admins can no longer change posts of other users, so a post of a member that was flagged or removed stays hidden. The first query lists such posts; the second one shows one again:

```sql
SELECT id, title, status FROM public.community_posts WHERE status IN ('flagged', 'removed');

UPDATE public.community_posts SET status = 'published' WHERE id = 'POST-ID';
```

### Applications from before this update

The first version did not save who applied, so those adopters cannot see their status. To link such an application to an account, find it with the first query, then run the second one:

```sql
SELECT id, full_name, mobile_number, pet_name, status FROM public.adoption_applications WHERE user_id IS NULL;

UPDATE public.adoption_applications
SET user_id = (SELECT id FROM auth.users WHERE email = 'adopter@example.com')
WHERE id = 'APPLICATION-ID';
```

## 2. Make the first admin (required)

1. Sign up on the site (or sign in with Google) and confirm the e-mail.
2. In the SQL Editor, run this with the e-mail address of that account:

   ```sql
   SELECT public.make_admin('your-email@example.com');
   ```

3. Sign out and sign in again. Admins go straight to the admin dashboard. They have no member view: every member page leads to its place in the admin panel.

Only admins can post a pet (**Admin > Listings > Add Pet**). More admins can be added in **Admin > Users > Make Admin**.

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
| Sender name | `AmPawn` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | your Gmail address |
| Password | the 16-character app password |

Optional: paste the designs from [email-templates](email-templates) into **Authentication > Emails > Templates** (`confirmation.html` goes in "Confirm signup").

## 4. Google sign-in (SSO)

Google sign-in is on in the live project (checked on 30 November 2026). These steps are for another project, or for problems. Until it is done, the button shows "Google sign-in is not enabled". It is switched on with a Client ID and a Client Secret from Google. Both are free, and nothing has to be deployed again.

### A. Google: describe the app

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and sign in with the Google account of the project.
2. Project list (top left) > **New project** > name `AmPawn` > **Create**. Make sure that it is selected.
3. Open **Google Auth Platform** ([direct link](https://console.cloud.google.com/auth/overview)) > **Get started**:
   - App name `AmPawn`, and your e-mail address as the support e-mail
   - Audience: **External**
   - Contact e-mail: your address > agree > **Create**
4. **Audience** > **Publish app** > **Confirm**. If you skip this, only the addresses under **Test users** can sign in. Name, e-mail address and profile picture do not need a review by Google.

### B. Google: create the keys

1. **Clients** ([direct link](https://console.cloud.google.com/auth/clients)) > **Create client** > application type **Web application** > name `AmPawn web`.
2. **Authorized JavaScript origins** > add both:
   - `https://YOUR-APP.onrender.com`
   - `http://localhost:3000`
3. **Authorized redirect URIs** > add exactly this one. It is the Supabase address, not the address of the site:
   - `https://oljbzygaazzpkqnuvyfj.supabase.co/auth/v1/callback`
4. **Create**, then copy the **Client ID** and the **Client Secret**. Keep the secret private: it belongs in Supabase only, never in the code or in GitHub.

### C. Supabase: switch it on

1. [Authentication > Sign In / Providers](https://supabase.com/dashboard/project/oljbzygaazzpkqnuvyfj/auth/providers) > **Google**.
2. Turn on **Enable Sign in with Google**, paste the Client ID and the Client Secret > **Save**.
3. Do step 3 of this guide too (Site URL and Redirect URLs). Without it, Google returns to the wrong address.

### D. Test

1. Open `/login` in a private window > **Continue with Google** > choose an account. You return to the site, signed in.
2. An admin who signs in with Google goes to the admin dashboard. If the admin account was made with a password, use the same e-mail address in Google; Supabase connects the two.

| Message | Reason and solution |
|---|---|
| Google sign-in is not enabled for this site yet | Part C is not saved, or the app uses another Supabase project. |
| Error 400: redirect_uri_mismatch | The address in B.3 is different. Copy it again, without a space or a slash at the end. |
| Access blocked: AmPawn has not completed verification | Do A.4, or add the person under **Test users**. |
| Unable to exchange external code | The Client Secret is wrong. Create a new one and save it in Supabase. |
| You return to `localhost` | Step 3 of this guide is missing. |

Changes in Google can take a few minutes to work.

## 5. Render

Push the code and let Render deploy it. No new environment variables are required. Optional ones:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public address, if you use a custom domain |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Contact address shown on the site. Without it, contact links open the support chat |

## 6. Check

- [ ] New sign-up: the e-mail link opens the Render site
- [ ] Browse shows more than 50 pets, and Store shows 13 Amazon products
- [ ] As an admin: signing in opens the admin dashboard, and opening `/` or `/browse` leads back to the admin panel
- [ ] As an admin: in **Posts**, write a post, pin it, remove a member's post, and delete a comment. The member gets a notification and cannot publish the removed post again
- [ ] As a member: there is no **List a Pet** button, and `/list-pet` is refused
- [ ] As a member: apply to adopt a pet, then open **My Adoptions**
- [ ] As an admin, in another browser: the bell shows the application. Start the review, confirm it, and watch the pet change to **Adopted** without reloading
- [ ] As the member again: the bell shows each step, and **My Adoptions** has moved on. After **Mark as completed** it is in **Adoption History**
- [ ] Two members chat with each other. As an admin: the chat is not in **Admin > Messages**
- [ ] As a member: press **Message AmPawn** on a sample pet. As an admin: answer it in **Admin > Messages**
