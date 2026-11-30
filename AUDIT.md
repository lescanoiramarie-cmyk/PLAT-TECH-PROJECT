# AmPawn: audit of changes

**Date:** 29 November 2026
**Compared with:** commit `ce48197`
**Scope:** the change requests below. The structure of the system (Next.js app, Supabase, Render, routes, tables) is the same.

> The second part, [Update of 30 November 2026](#update-of-30-november-2026), describes the later changes. Where the two differ, the second part is valid.

## Still to do by the team

These steps need an account that can open the Supabase dashboard. The code cannot do them.

| # | Step | Until it is done |
|---|---|---|
| 1 | Run [supabase_setup.sql](supabase_setup.sql) in the live project. [Guide, step 1](SETUP_GUIDE.md#1-database-required) | Status updates, adoption history, adoption notifications and messages to the admins do not work. Admins can still read private chats, and members can still post pets by calling the database directly. |
| 2 | Switch on Google sign-in. [Guide, step 4](SETUP_GUIDE.md#4-google-sign-in-sso) | The Google button says that it is not enabled. |
| 3 | Check the Site URL and Redirect URLs. [Guide, step 3](SETUP_GUIDE.md#3-e-mail-confirmation-links-required) | E-mail links and Google may return to the wrong address. |

Groupmates who pull this version: if `npm run build` reports `app/admin/groups/page.js` or `app/communities` in `.next/...`, delete the `.next` folder and build again. Those are leftovers of the removed pages.

## Main finding: why the status could not be updated

The app expects the second version of the database, but the live Supabase project still has the first one. A read-only check on 29 November 2026 showed:

| Needed by the app | In the live database |
|---|---|
| `adoption_applications`: `user_id`, `pet_name`, `admin_note`, `status_changed_at` and others | missing |
| table `adoption_status_history` | missing |
| table `products` | missing |
| `conversations.is_support` | missing |

The admin page saves the status together with a note. Because `admin_note` does not exist, PostgreSQL refuses the whole update (error 42703), and the page showed "The application could not be updated". The same gap explains why the status and the history did not change for adopters and why adoption notifications never arrived.

This was reproduced with a local copy of the first database version: all updates failed with that error. After running the new script on it, they all worked.

## Requests and changes

| # | Request | What changed | Main files |
|---|---|---|---|
| 1 | Admin sees the admin dashboard right after login | Password, Google and e-mail link sign-in send admins to `/admin`. A page that was asked for (for example from a notification) still has priority. Members are not affected. | `lib/home-path.ts`, `app/login/LoginForm.tsx`, `app/auth/callback/route.ts` |
| 2 | Google sign-in is not enabled | The code is ready; the provider is off in Supabase. Step-by-step guide with the exact addresses and a table of error messages. | `SETUP_GUIDE.md` |
| 3 | Move the history to the navigation | "Adoption History" is in the sidebar, in the mobile bar and in the admin menu (new page `/admin/history`). Removed: the tab in My Adoptions, the History card on the home page, and the History filter in Applications. | `AppSidebar`, `BottomNav`, `AdminSidebar`, `MyAdoptions`, `HomeRightSidebar`, `app/admin/history` |
| 4 | Change the site name to AmPawn | Pages, logo, page titles, e-mail templates, Android app name, documents, share image. | about 65 files, `public/og-image.*` |
| 5 | Error when updating an application | See the main finding. If the database is older than the app, admins now see what to do instead of "please try again". | `supabase_setup.sql`, `lib/adoption.ts`, `AdminApplications.tsx` |
| 6 | Amazon in the store, no Shopee | Products, the admin form and the database rule accept Amazon links only. 13 starting products. Existing Shopee products become Amazon searches. The store works even before step 1. | `lib/amazon.ts`, `CollectionBrowser.tsx`, `collectionsData.ts`, `app/admin/products` |
| 7 | Admin must not access private chats | The database refuses admins on chats between members: reading, writing, changing and live updates. Admins see only messages sent to the admins and their own chats. "Monitoring" is gone. A chat can no longer be opened to others afterwards. | `supabase_setup.sql`, `app/admin/messages`, `MessageThread.tsx`, privacy policy |
| 8 | Adoption status and history do not update | See the main finding. The pages also refresh when the tab is opened again, after a lost connection, and every 30 seconds. | `useAdoptions.ts`, `useTableChanges.ts` |
| 9 | Remove group management | Group pages, group chat, admin pages, hooks, links and database access removed (12 files). Old addresses redirect. | `app/communities`, `components/groups`, `app/admin/groups`, `app/admin/group-chat` |
| 10 | Only admins post pets | Checked in three places: the pages, the API (401 or 403) and the database. Photo upload is limited too. | `app/api/pets/route.ts`, `views/ListPet.tsx`, `supabase_setup.sql` |
| 11 | Notifications work | Adoption steps, new applications, cancellations and messages are sent by the database. New: comments, replies and likes. Marking as read and clearing were tested. | `supabase_setup.sql`, `useNotifications.ts` |

## Other errors that were fixed

| Problem | Solution |
|---|---|
| Deleting an account left applications pointing to an account that no longer exists | The database trigger allows the owner to be cleared |
| Changing a role, approving all listings or assigning a listing could fail without a message | An error message is shown |
| An admin could remove their own admin role by accident | The button is disabled for your own account |
| The chat window cleared the text when sending failed | The text stays and an error is shown |
| Leaving a pet page while the adoption form was open blocked scrolling | Scrolling is restored |
| On a slow connection an admin could be sent back to the login page after signing in | The timeout no longer counts once loading is finished |
| The number of unread notifications became 0 when it could not be loaded | The error is handled |
| Buttons without a name for screen readers (admin menu, show password) | Names added |

## Security rules after the update

| | Visitor | Member | Admin |
|---|---|---|---|
| View pets and products | yes | yes | yes |
| Post a pet | no | no | yes |
| Edit or delete a pet | no | only a pet they listed before this change | yes |
| Read an adoption application and its history | no | own | all |
| Change the status of an application | no | cancel own | yes |
| Read a chat between two members | no | only if taking part | only if taking part |
| Read messages to the admins | no | own | all |
| Add or change products | no | no | yes |
| Use groups | no | no | no |

People who can open the Supabase dashboard can still see all data there. This is how Supabase works, so dashboard access should be limited to the people who need it.

## Tests

| Test | Result |
|---|---|
| Type check, lint, production build | pass |
| Unit and component tests | 271 of 271 pass (244 before) |
| Database script in a local PostgreSQL: upgrade from the first version, from the Shopee version, and a new database, each run twice | 103 of 103 checks pass |
| Production build in a browser (Microsoft Edge) with a simulated Supabase, as admin and as member, at 320, 390 and 1400 pixels | all checks pass |
| API: POST without sign-in, with an invalid token, with missing fields | 401, 401, 400 |

**Not tested:** the live database after step 1, Google sign-in (off), e-mails, live updates over the real Supabase Realtime service, and the Android app. The checklist in [SETUP_GUIDE.md](SETUP_GUIDE.md#6-check) covers the first ones.

## Decisions to know about

- **Amazon links.** The earlier Amazon links led to Amazon India and carried the affiliate tag of the original open-source project. The new links are plain amazon.com searches without a tag. Replace them in **Admin > Products** with your own links.
- **Groups.** The two group tables are still in the database, closed to everyone, so that no old data is deleted.
- **Earlier listings of members.** Members keep the pets they listed before, and can edit or delete them. They cannot post new ones.
- **Old applications.** Applications from the first version have no saved owner, so their adopters cannot see them until they are linked. [How to link them](SETUP_GUIDE.md#applications-from-before-this-update)
- **API testing.** `POST /api/pets` now needs an admin. For Postman, the API accepts an access token. [How to get one](PROJECT_DOCS.md#before-test-2-get-an-admin-token)
- **Internal names.** The browser storage keys still contain the old name, because changing them would reset the theme and the privacy choices of every visitor.
- **India.** Some texts still mention India, from the original project. This was not part of the requests.

## Update of 30 November 2026

Compared with commit `dc3d5c3`. A read-only check showed that steps 1 and 2 of the list above are done: the live database has the script of 29 November, and Google sign-in is on. **Run [supabase_setup.sql](supabase_setup.sql) again**, because it has new rules for posts. Running it again is safe.

### Emojis became icons

Every emoji in the pages became an icon of the icon library that was already used. E-mail templates use small pictures (`public/email-icons`); paste the templates into Supabase again. Texts that cannot show icons (chat greeting, README, roadmap, script output) use words. Old notes in `docs` and the tool files in `.agents` were not changed.

### Admins have no member view

| What | Now |
|---|---|
| Member pages | Each one leads an admin to its place in the panel, for example `/community/...` to that post in **Posts**, `/messages` to **Messages**, `/` to the dashboard. Member pages are not shown for a moment either. |
| Sign-in, notifications, old bookmarks | Open the place in the panel |
| Admin menu | Without "As a member" and "Back to site"; with Account Settings and Sign out. Light and dark mode are next to the bell. |
| Chat with a member | Starts in **Admin > Messages**, from an application, a post, a comment or **Users** |
| Look at a pet | Preview in **Listings** |
| Member pages | Admin buttons were removed, because admins never see these pages |

Files: `lib/admin-path.ts`, `components/LayoutShell.tsx`, `app/admin/*`. This is a rule of the pages. Pets, posts and products stay public information, so an admin who signs out sees the site like any visitor.

### Complete post management

| Function | Where |
|---|---|
| Write a post; save it as a draft; pin it | Posts > Write a Post |
| Read a post with all details, in any status | Posts > open a post |
| Edit title, text, picture, tags, status and pin of every post | Edit |
| Publish, make draft, flag, remove (can be undone), delete for good | List and post page |
| Work on several posts at once | Check boxes in the list |
| Search in title, text, author and tag; filter by status, tag, author or pin; sort; 20 per page | List |
| Read, answer and delete comments | Post page |
| Message the author | Post page |

### Errors that were found and fixed

| Problem | Solution |
|---|---|
| Pinning a post had no effect | Pinned posts are on top of the feed and are marked |
| An author could publish a removed post again, pin it, or change its number of likes, by calling the database directly | A database rule refuses it |
| Authors were not told about moderation | They get a notification |
| The numbers on the status tabs were wrong while a filter was active | They are counted from all matching posts |
| Failed changes in Posts looked successful | An error message is shown and the list is loaded again |
| A view was counted again each time a post was reloaded, for example after a like | Counted once per visit |
| If the roles could not be loaded, rights of a previous account could stay | They are cleared when the account changes |
| The pending filter of the dashboard link was ignored in Listings | It is applied |

### Tests

| Test | Result |
|---|---|
| Type check, lint, production build | pass |
| Unit and component tests | 323 of 323 pass |
| Database script (three starting points, each run twice) | 109 of 109 checks pass |
| Browser test with a simulated Supabase, as admin and as member | all checks pass |

**Not tested:** the live database, real e-mails, and the live updates of the real Supabase Realtime service.

## Second update of 30 November 2026

Compared with commit `c1b1a41`. No database change.

| Request | What was wrong | Now |
|---|---|---|
| Remove About Us | | The page, the "Our Story" part of the welcome page, and every link to them are gone. `/about` and `/sponsors` lead to the home page. The "Donate to Shelter" button, which opened a tab of About Us, opens Contact. |
| Terms and Conditions cannot be opened when a pet is added | It was text that looked like a link; clicking it removed the tick | Terms and Privacy Policy are links that open in a new tab, so the form keeps what was typed. Admins read them inside the panel (`/admin/terms`, `/admin/privacy-policy`). The adoption form links to the terms too. |
| Return to Home does not work | Admins were sent away from the Terms page, so they never reached the button. It was also a button inside a link, which is not valid HTML. | One real link. Admins see "Return to Dashboard". |
| 16 pets per page | 8 per page | 16 in Browse and in Admin > Listings |

Other errors that were fixed:

| Problem | Solution |
|---|---|
| Coming back to Browse showed all pets on one page | The first page from the server no longer enters the list of all pets |
| The Back button of the browser left Browse instead of going to the previous page | The address holds the page |
| Changing the order kept the page number | It starts on page 1 |
| An old link to a page that no longer exists showed an error | It opens the last page |
| Dogs, Cats, Birds and Rabbits of the home page search found nothing | The type is understood in any spelling |
| The last cards of a page appeared late | Shorter animation |
| With many pages, all numbers were shown | 1 … 4 5 6 … 20 |

Tests: type check, lint, build, 351 of 351 unit and component tests, and the browser tests as visitor, member and admin at 320, 390 and 1400 pixels with a simulated Supabase all pass.

## Third update of 30 November 2026

Compared with commit `9d8f255`. **The database script must be run again.**

| Request | Before | Now |
|---|---|---|
| Admins must not edit posts of other users, only delete them | Admins could edit the content, status and pin of every post | On posts of other users an admin can read, comment, message the author, and delete. Edit, Pin, the status menu and the bulk status buttons appear only for the admin's own posts. Opening the edit address of another user's post shows "This post cannot be edited". |
| | The database let admins change every post | The database lets only the author change a post. Admins can still delete it, and the author is notified. |

This replaces "Edit", "Publish, make draft, flag, remove" and the pin of other users' posts in "Complete post management" above. Other admins count as other users.

Files: `app/admin/posts/*`, `app/admin/page.tsx`, `views/CommunityWrite.tsx`, `hooks/useAdminPosts.ts`, `hooks/usePostActions.ts`, `supabase_setup.sql`.

Tests: type check, lint, build, 353 of 353 unit and component tests, 109 of 109 database checks, and the browser test as admin (390 and 1400 pixels) and as the author with a simulated Supabase all pass. Not tested: the live database.
