-- =============================================================================
-- supabase_setup.sql  -  AmPawn (IT 412 Final Project)
-- =============================================================================
-- HOW TO RUN
--   Supabase Dashboard > SQL Editor > New query > paste this whole file > Run.
--   Safe to run more than once: it never drops tables or deletes data. If you
--   ran an older version before, just run this one on top of it.
--
-- MAKE YOURSELF AN ADMIN (after you have signed up / signed in with Google once)
--   SELECT public.make_admin('your-email@example.com');
--
-- WHAT IT CREATES
--   1. pet_listings  - the main table used by /api/pets, Browse and List-a-Pet
--   2. The other tables the app queries (profiles, adoptions, products, chat...)
--   3. Row-Level Security (RLS) on every table
--   4. Public SELECT on pet_listings; only admins can post a pet
--   5. Triggers for notifications, adoption history and automatic pet status
--   6. Public storage buckets for uploaded photos
--   7. Sample data: 3 sample pets, 50 dummy pets and 13 Amazon products
--
-- Column names and types match lib/supabase/types.ts.
-- =============================================================================


-- =============================================================================
-- 1. TABLES
-- =============================================================================

-- One row per registered user (filled automatically by a trigger, section 3).
CREATE TABLE IF NOT EXISTS public.profiles (
    id                uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    display_name      text,
    username          text UNIQUE,
    avatar_url        text,
    bio               text,
    phone             text,
    location          text,
    account_type      text DEFAULT 'individual',
    organization_name text,
    badge             text,
    privacy_settings  jsonb,
    fcm_token         text,
    device_platform   text,
    created_at        timestamptz DEFAULT now(),
    updated_at        timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    role       text,
    created_at timestamptz DEFAULT now(),
    UNIQUE (user_id, role)
);

-- MAIN TABLE: every pet shown in the app and returned by GET /api/pets.
CREATE TABLE IF NOT EXISTS public.pet_listings (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pet_name       text NOT NULL CHECK (char_length(btrim(pet_name)) BETWEEN 1 AND 100),
    animal_type    text CHECK (animal_type IN ('Dog', 'Cat', 'Bird', 'Small Pet', 'Other')),
    breed          text NOT NULL CHECK (char_length(btrim(breed)) BETWEEN 1 AND 100),
    age            text CHECK (char_length(age) <= 50),
    location       text NOT NULL DEFAULT 'Not specified' CHECK (char_length(location) <= 150),
    description    text CHECK (char_length(description) <= 2000),
    medical_info   text NOT NULL DEFAULT 'Not specified' CHECK (char_length(medical_info) <= 1000),
    image_url      text CHECK (char_length(image_url) <= 2048),
    status         text NOT NULL DEFAULT 'available'
                   CHECK (status IN ('available', 'pending', 'urgent', 'adopted', 'fostered', 'rejected', 'archived')),
    caregiver_name text NOT NULL DEFAULT 'Anonymous' CHECK (char_length(caregiver_name) <= 100),
    mobile         text NOT NULL DEFAULT 'Not provided' CHECK (char_length(mobile) <= 30),
    slug           text,
    user_id        uuid REFERENCES auth.users (id) ON DELETE SET NULL,
    created_at     timestamptz NOT NULL DEFAULT now(),
    updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pet_favorites (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    pet_id     uuid NOT NULL REFERENCES public.pet_listings (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, pet_id)
);

CREATE TABLE IF NOT EXISTS public.adoption_applications (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pet_listing_id        uuid REFERENCES public.pet_listings (id) ON DELETE CASCADE,
    full_name             text NOT NULL,
    mobile_number         text,
    gender                text,
    age                   text,
    occupation            text,
    financial_status      text,
    pet_experience        text,
    family_approval       text,
    adoption_reason       text,
    agreed_responsibility boolean NOT NULL DEFAULT false,
    agreed_terms          boolean NOT NULL DEFAULT false,
    status                text NOT NULL DEFAULT 'pending',
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now()
);

-- The group feature was removed from the app. These two tables are kept only so
-- that nothing is deleted from older databases; nobody can read or change them
-- through the API any more (see sections 4 and 5).
CREATE TABLE IF NOT EXISTS public.groups (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name            text NOT NULL,
    slug            text NOT NULL UNIQUE,
    description     text,
    category        text NOT NULL DEFAULT 'general',
    avatar_url      text,
    cover_image_url text,
    created_by      uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    is_private      boolean NOT NULL DEFAULT false,
    member_count    integer NOT NULL DEFAULT 0,
    post_count      integer NOT NULL DEFAULT 0,
    created_at      timestamptz NOT NULL DEFAULT now(),
    updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.group_members (
    id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id  uuid NOT NULL REFERENCES public.groups (id) ON DELETE CASCADE,
    user_id   uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    role      text NOT NULL DEFAULT 'member',
    joined_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.community_posts (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id          uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    group_id           uuid REFERENCES public.groups (id) ON DELETE SET NULL,
    title              text NOT NULL,
    slug               text NOT NULL UNIQUE,
    content            jsonb NOT NULL DEFAULT '{}'::jsonb,
    content_text       text NOT NULL DEFAULT '',
    featured_image_url text,
    tags               text[] NOT NULL DEFAULT '{}',
    status             text NOT NULL DEFAULT 'published',
    is_pinned          boolean NOT NULL DEFAULT false,
    like_count         integer NOT NULL DEFAULT 0,
    comment_count      integer NOT NULL DEFAULT 0,
    view_count         integer NOT NULL DEFAULT 0,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.post_comments (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id           uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
    author_id         uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    parent_comment_id uuid REFERENCES public.post_comments (id) ON DELETE CASCADE,
    content           text NOT NULL,
    is_deleted        boolean NOT NULL DEFAULT false,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.post_likes (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id    uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
    user_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.saved_posts (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id    uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
    user_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    created_at timestamptz DEFAULT now(),
    UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.conversations (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_ids  uuid[] NOT NULL,
    pet_listing_id   uuid REFERENCES public.pet_listings (id) ON DELETE SET NULL,
    is_group_chat    boolean NOT NULL DEFAULT false,
    group_id         uuid REFERENCES public.groups (id) ON DELETE CASCADE,
    group_name       text,
    group_avatar_url text,
    room_name        text,
    last_message     text,
    last_message_at  timestamptz DEFAULT now(),
    created_at       timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.messages (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL REFERENCES public.conversations (id) ON DELETE CASCADE,
    sender_id       uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    sender_name     text NOT NULL,
    content         text NOT NULL,
    message_type    text NOT NULL DEFAULT 'text',
    participants    jsonb NOT NULL DEFAULT '[]'::jsonb,
    read_by         jsonb NOT NULL DEFAULT '[]'::jsonb,
    is_deleted      boolean NOT NULL DEFAULT false,
    is_flagged      boolean NOT NULL DEFAULT false,
    flagged_reason  text,
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
    type       text NOT NULL,
    message    text NOT NULL,
    link       text,
    read       boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- One row per status change of an application (the adoption history).
CREATE TABLE IF NOT EXISTS public.adoption_status_history (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id uuid NOT NULL REFERENCES public.adoption_applications (id) ON DELETE CASCADE,
    status         text NOT NULL,
    note           text,
    changed_by     uuid REFERENCES auth.users (id) ON DELETE SET NULL,
    created_at     timestamptz NOT NULL DEFAULT now()
);

-- Store products. The CHECK (added below) makes sure every product link goes to Amazon.
CREATE TABLE IF NOT EXISTS public.products (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name        text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
    description text CHECK (char_length(description) <= 500),
    category    text NOT NULL DEFAULT 'care' CHECK (category IN ('food', 'brand', 'care')),
    pet_type    text NOT NULL DEFAULT 'all' CHECK (pet_type IN ('cat', 'dog', 'all')),
    price       numeric(10, 2) CHECK (price >= 0),
    image_url   text CHECK (char_length(image_url) <= 2048),
    amazon_url  text NOT NULL,
    is_active   boolean NOT NULL DEFAULT true,
    sort_order  integer NOT NULL DEFAULT 100,
    created_by  uuid REFERENCES auth.users (id) ON DELETE SET NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now()
);

-- A database that still has Shopee products: the links become Amazon searches.
-- Prices are cleared because they were Shopee prices.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns
               WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'shopee_url') THEN
        ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_shopee_url_check;
        ALTER TABLE public.products RENAME COLUMN shopee_url TO amazon_url;
        UPDATE public.products SET
            amazon_url  = 'https://www.amazon.com/s?k=' || CASE
                WHEN amazon_url LIKE 'https://shopee.ph/search?keyword=%'
                    THEN replace(split_part(amazon_url, 'keyword=', 2), '%20', '+')
                ELSE trim(BOTH '+' FROM regexp_replace(name, '[^A-Za-z0-9]+', '+', 'g'))
            END,
            description = replace(description, 'Shopee', 'Amazon'),
            price       = NULL;
    END IF;
END $$;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_amazon_url_check;
ALTER TABLE public.products ADD CONSTRAINT products_amazon_url_check CHECK (
    char_length(amazon_url) <= 2048
    AND amazon_url ~* '^https://([a-z0-9-]+\.)*(amazon\.(com|ca|com\.mx|com\.br|co\.uk|ie|de|fr|it|es|nl|se|pl|com\.be|com\.tr|ae|sa|eg|co\.za|in|co\.jp|sg|com\.au)|amzn\.(to|asia|eu|com)|a\.co|link\.amazon)([/?]|$)'
);

-- ---- Columns added after the first version (kept separate so that databases
-- ---- created with the older script are upgraded too) -------------------------
ALTER TABLE public.adoption_applications
    ADD COLUMN IF NOT EXISTS user_id           uuid REFERENCES auth.users (id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS pet_name          text,   -- copy, so history survives a deleted listing
    ADD COLUMN IF NOT EXISTS pet_breed         text,
    ADD COLUMN IF NOT EXISTS pet_image_url     text,
    ADD COLUMN IF NOT EXISTS pet_status_before text,   -- restored if a confirmation is undone
    ADD COLUMN IF NOT EXISTS admin_note        text,
    ADD COLUMN IF NOT EXISTS status_changed_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.adoption_applications DROP CONSTRAINT IF EXISTS adoption_applications_status_check;
ALTER TABLE public.adoption_applications ADD CONSTRAINT adoption_applications_status_check
    CHECK (status IN ('pending', 'reviewed', 'approved', 'completed', 'rejected', 'cancelled')) NOT VALID;

-- Deleting a listing must not delete the adopter's history.
ALTER TABLE public.adoption_applications DROP CONSTRAINT IF EXISTS adoption_applications_pet_listing_id_fkey;
ALTER TABLE public.adoption_applications ADD CONSTRAINT adoption_applications_pet_listing_id_fkey
    FOREIGN KEY (pet_listing_id) REFERENCES public.pet_listings (id) ON DELETE SET NULL;

-- A support conversation is between one member and the admin team.
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS is_support boolean NOT NULL DEFAULT false;


-- =============================================================================
-- 2. INDEXES
-- =============================================================================
CREATE INDEX IF NOT EXISTS pet_listings_status_created_idx ON public.pet_listings (status, created_at DESC);
CREATE INDEX IF NOT EXISTS pet_listings_user_idx           ON public.pet_listings (user_id);
CREATE INDEX IF NOT EXISTS community_posts_feed_idx        ON public.community_posts (status, created_at DESC);
CREATE INDEX IF NOT EXISTS post_comments_post_idx          ON public.post_comments (post_id);
CREATE INDEX IF NOT EXISTS conversations_participants_idx  ON public.conversations USING gin (participant_ids);
CREATE INDEX IF NOT EXISTS messages_conversation_idx       ON public.messages (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS notifications_user_idx          ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS applications_user_idx           ON public.adoption_applications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS applications_pet_idx            ON public.adoption_applications (pet_listing_id, status);
CREATE INDEX IF NOT EXISTS adoption_history_idx            ON public.adoption_status_history (application_id, created_at);
CREATE INDEX IF NOT EXISTS products_store_idx              ON public.products (is_active, sort_order);
-- Each member has at most one support conversation.
CREATE UNIQUE INDEX IF NOT EXISTS conversations_one_support_idx ON public.conversations (participant_ids) WHERE is_support;


-- =============================================================================
-- 3. FUNCTIONS AND TRIGGERS
-- =============================================================================

-- Helpers used by the RLS policies. SECURITY DEFINER lets them look up a table
-- without re-triggering that table's own policies (which would loop).
CREATE OR REPLACE FUNCTION public.is_admin(check_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles r
        WHERE r.user_id = check_user_id AND r.role = 'admin'
    );
$$;

-- Posts that were written inside a private group stay hidden.
CREATE OR REPLACE FUNCTION public.is_private_group(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT COALESCE((SELECT g.is_private FROM public.groups g WHERE g.id = p_group_id), false);
$$;

-- Private chats belong to their participants. Admins can open a conversation only
-- when they take part in it themselves, or when a member wrote to the admins.
CREATE OR REPLACE FUNCTION public.can_access_conversation(p_conversation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.conversations c
        WHERE c.id = p_conversation_id
          AND (
              auth.uid() = ANY (c.participant_ids)
              OR (c.is_support AND public.is_admin(auth.uid()))
          )
    );
$$;

-- Called by the app when a community post is opened.
CREATE OR REPLACE FUNCTION public.increment_view_count(post_id uuid)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$
    UPDATE public.community_posts p SET view_count = p.view_count + 1
    WHERE p.id = increment_view_count.post_id AND p.status = 'published';
$$;

-- Admin-only e-mail lookup (same as supabase/migrations/20261106000000_*.sql).
CREATE OR REPLACE FUNCTION public.admin_get_user_emails(p_user_ids uuid[])
RETURNS TABLE (id uuid, email text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    IF auth.uid() IS NULL OR NOT public.is_admin(auth.uid()) THEN
        RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501';
    END IF;
    IF coalesce(cardinality(p_user_ids), 0) > 1000 THEN
        RAISE EXCEPTION 'At most 1000 user IDs may be requested' USING ERRCODE = '22023';
    END IF;
    RETURN QUERY
    SELECT u.id, nullif(u.email, '')::text FROM auth.users AS u WHERE u.id = ANY (p_user_ids);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_user_emails(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_get_user_emails(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION
    public.is_admin(uuid),
    public.is_private_group(uuid),
    public.can_access_conversation(uuid),
    public.increment_view_count(uuid)
TO anon, authenticated;

-- Create a profile whenever someone signs up.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    wanted_username text := nullif(NEW.raw_user_meta_data ->> 'username', '');
BEGIN
    IF wanted_username IS NOT NULL
       AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.username = wanted_username) THEN
        wanted_username := NULL;   -- already taken: the app picks another one at login
    END IF;

    INSERT INTO public.profiles (id, display_name, username, avatar_url, account_type, organization_name)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
        wanted_username,
        NEW.raw_user_meta_data ->> 'avatar_url',
        COALESCE(NEW.raw_user_meta_data ->> 'account_type', 'individual'),
        NEW.raw_user_meta_data ->> 'organization_name'
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Profiles for accounts that already existed before this script ran.
INSERT INTO public.profiles (id, display_name)
SELECT u.id, u.raw_user_meta_data ->> 'full_name' FROM auth.users u
ON CONFLICT (id) DO NOTHING;

-- Keep updated_at current.
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS pet_listings_updated_at ON public.pet_listings;
CREATE TRIGGER pet_listings_updated_at
    BEFORE UPDATE ON public.pet_listings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Keep like / comment counters in sync.
CREATE OR REPLACE FUNCTION public.sync_counters()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    delta integer := CASE WHEN TG_OP = 'INSERT' THEN 1 ELSE -1 END;
    rec   record;
BEGIN
    IF TG_OP = 'INSERT' THEN rec := NEW; ELSE rec := OLD; END IF;

    IF TG_TABLE_NAME = 'post_likes' THEN
        UPDATE public.community_posts SET like_count = greatest(like_count + delta, 0) WHERE id = rec.post_id;
    ELSIF TG_TABLE_NAME = 'post_comments' THEN
        UPDATE public.community_posts SET comment_count = greatest(comment_count + delta, 0) WHERE id = rec.post_id;
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS post_likes_counter ON public.post_likes;
CREATE TRIGGER post_likes_counter AFTER INSERT OR DELETE ON public.post_likes
    FOR EACH ROW EXECUTE FUNCTION public.sync_counters();
DROP TRIGGER IF EXISTS post_comments_counter ON public.post_comments;
CREATE TRIGGER post_comments_counter AFTER INSERT OR DELETE ON public.post_comments
    FOR EACH ROW EXECUTE FUNCTION public.sync_counters();
DROP TRIGGER IF EXISTS group_members_counter ON public.group_members;
DROP TRIGGER IF EXISTS community_posts_counter ON public.community_posts;

DROP TRIGGER IF EXISTS products_updated_at ON public.products;
CREATE TRIGGER products_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---- Administrators ----------------------------------------------------------
-- Run from the SQL Editor only; the API roles have no permission to call it.
CREATE OR REPLACE FUNCTION public.make_admin(p_email text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    target uuid;
BEGIN
    SELECT u.id INTO target FROM auth.users u WHERE lower(u.email) = lower(btrim(p_email));
    IF target IS NULL THEN
        RAISE EXCEPTION 'No account uses %. Sign up first, then run this again.', p_email;
    END IF;
    INSERT INTO public.user_roles (user_id, role) VALUES (target, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
    RETURN p_email || ' is now an admin.';
END;
$$;
REVOKE ALL ON FUNCTION public.make_admin(text) FROM PUBLIC, anon, authenticated;

-- ---- Notifications -----------------------------------------------------------
-- Rows are only ever written by these functions, never directly by the browser.
-- p_merge updates an unread notification with the same link instead of adding
-- another one (ten unread messages in one chat are one notification).
CREATE OR REPLACE FUNCTION public.push_notification(
    p_user uuid, p_type text, p_message text, p_link text, p_merge boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    IF p_user IS NULL THEN RETURN; END IF;
    IF p_merge THEN
        UPDATE public.notifications n
        SET message = left(p_message, 300), created_at = clock_timestamp()
        WHERE n.id = (
            SELECT x.id FROM public.notifications x
            WHERE x.user_id = p_user AND x.type = p_type AND x.link = p_link AND NOT x.read
            ORDER BY x.created_at DESC LIMIT 1
        );
        IF FOUND THEN RETURN; END IF;
    END IF;
    INSERT INTO public.notifications (user_id, type, message, link, created_at)
    VALUES (p_user, p_type, left(p_message, 300), p_link, clock_timestamp());
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_admins(
    p_type text, p_message text, p_link text, p_except uuid, p_merge boolean DEFAULT false)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    admin_id uuid;
BEGIN
    FOR admin_id IN
        SELECT r.user_id FROM public.user_roles r
        WHERE r.role = 'admin' AND r.user_id IS DISTINCT FROM p_except
    LOOP
        PERFORM public.push_notification(admin_id, p_type, p_message, p_link, p_merge);
    END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.push_notification(uuid, text, text, text, boolean) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_admins(text, text, text, uuid, boolean) FROM PUBLIC, anon, authenticated;

-- New chat message -> notify the other people in the conversation.
CREATE OR REPLACE FUNCTION public.notify_new_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    conv        public.conversations%ROWTYPE;
    sender      text;
    preview     text;
    recipient   uuid;
BEGIN
    SELECT * INTO conv FROM public.conversations c WHERE c.id = NEW.conversation_id;
    IF NOT FOUND OR conv.is_group_chat THEN RETURN NULL; END IF;

    SELECT COALESCE(nullif(p.display_name, ''), p.username) INTO sender
    FROM public.profiles p WHERE p.id = NEW.sender_id;
    sender := COALESCE(sender, 'A member');
    IF public.is_admin(NEW.sender_id) AND NOT NEW.sender_id = ANY (conv.participant_ids) THEN
        sender := 'AmPawn Support';
    END IF;
    preview := left(regexp_replace(NEW.content, '\s+', ' ', 'g'), 80);
    IF char_length(NEW.content) > 80 THEN preview := preview || '...'; END IF;

    FOREACH recipient IN ARRAY conv.participant_ids LOOP
        IF recipient <> NEW.sender_id THEN
            PERFORM public.push_notification(recipient, 'message', sender || ': ' || preview,
                '/messages?conversation=' || conv.id, true);
        END IF;
    END LOOP;

    -- A member wrote to support: tell every admin.
    IF conv.is_support AND NEW.sender_id = ANY (conv.participant_ids) THEN
        PERFORM public.notify_admins('message', sender || ': ' || preview,
            '/admin/messages?conversation=' || conv.id, NEW.sender_id, true);
    END IF;
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS messages_notify ON public.messages;
CREATE TRIGGER messages_notify AFTER INSERT ON public.messages
    FOR EACH ROW EXECUTE FUNCTION public.notify_new_message();

-- A comment or a like on a post -> notify the author. A reply also notifies the
-- person who wrote the comment it answers. Nobody is notified about themselves.
CREATE OR REPLACE FUNCTION public.notify_post_activity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    post          public.community_posts%ROWTYPE;
    actor_id      uuid;
    actor         text;
    parent_author uuid;
    title         text;
    path          text;
BEGIN
    SELECT * INTO post FROM public.community_posts p WHERE p.id = NEW.post_id;
    IF NOT FOUND THEN RETURN NULL; END IF;

    IF TG_TABLE_NAME = 'post_likes' THEN actor_id := NEW.user_id; ELSE actor_id := NEW.author_id; END IF;
    SELECT COALESCE(nullif(p.display_name, ''), p.username) INTO actor
    FROM public.profiles p WHERE p.id = actor_id;
    actor := COALESCE(actor, 'A member');
    title := left(post.title, 80);
    path  := '/community/' || post.slug;

    IF TG_TABLE_NAME = 'post_likes' THEN
        -- Unread likes on one post are merged into one notification.
        IF post.author_id <> actor_id THEN
            PERFORM public.push_notification(post.author_id, 'like', actor || ' liked your post "' || title || '".', path, true);
        END IF;
        RETURN NULL;
    END IF;

    IF NEW.parent_comment_id IS NOT NULL THEN
        SELECT c.author_id INTO parent_author FROM public.post_comments c WHERE c.id = NEW.parent_comment_id;
        IF parent_author IS NOT NULL AND parent_author <> actor_id THEN
            PERFORM public.push_notification(parent_author, 'comment', actor || ' replied to your comment on "' || title || '".', path);
        END IF;
    END IF;
    IF post.author_id <> actor_id AND post.author_id IS DISTINCT FROM parent_author THEN
        PERFORM public.push_notification(post.author_id, 'comment', actor || ' commented on your post "' || title || '".', path);
    END IF;
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS post_comments_notify ON public.post_comments;
CREATE TRIGGER post_comments_notify AFTER INSERT ON public.post_comments
    FOR EACH ROW EXECUTE FUNCTION public.notify_post_activity();
DROP TRIGGER IF EXISTS post_likes_notify ON public.post_likes;
CREATE TRIGGER post_likes_notify AFTER INSERT ON public.post_likes
    FOR EACH ROW EXECUTE FUNCTION public.notify_post_activity();

-- ---- Post moderation ----------------------------------------------------------
-- Members may publish their posts or keep them as drafts. Pinning, flagging,
-- removing and the counters belong to admins and to the triggers above. (Inside a
-- SECURITY DEFINER function current_user is the owner, so counters still work.)
CREATE OR REPLACE FUNCTION public.guard_community_post()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
    IF current_user NOT IN ('anon', 'authenticated') THEN RETURN NEW; END IF;

    IF TG_OP = 'INSERT' THEN
        NEW.like_count := 0;
        NEW.comment_count := 0;
        NEW.view_count := 0;
        IF NOT public.is_admin(auth.uid()) THEN
            NEW.is_pinned := false;
            IF NEW.status NOT IN ('published', 'draft') THEN NEW.status := 'published'; END IF;
        END IF;
        RETURN NEW;
    END IF;

    NEW.author_id     := OLD.author_id;
    NEW.like_count    := OLD.like_count;
    NEW.comment_count := OLD.comment_count;
    NEW.view_count    := OLD.view_count;
    IF NOT public.is_admin(auth.uid()) THEN
        NEW.is_pinned := OLD.is_pinned;
        IF OLD.status NOT IN ('published', 'draft') OR NEW.status NOT IN ('published', 'draft') THEN
            NEW.status := OLD.status;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS community_posts_guard ON public.community_posts;
CREATE TRIGGER community_posts_guard BEFORE INSERT OR UPDATE ON public.community_posts
    FOR EACH ROW EXECUTE FUNCTION public.guard_community_post();

-- Tell the author when an admin moderates or deletes the post.
CREATE OR REPLACE FUNCTION public.notify_post_moderation()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    title text := '"' || left(OLD.title, 80) || '"';
    body  text;
BEGIN
    IF auth.uid() IS NULL OR OLD.author_id = auth.uid() OR NOT public.is_admin(auth.uid()) THEN RETURN NULL; END IF;

    IF TG_OP = 'DELETE' THEN
        body := 'Your post ' || title || ' was deleted by the admins.';
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
        body := CASE NEW.status
            WHEN 'flagged'   THEN 'Your post ' || title || ' was flagged by the admins and is hidden for now.'
            WHEN 'removed'   THEN 'Your post ' || title || ' was removed by the admins.'
            WHEN 'draft'     THEN 'Your post ' || title || ' was changed to a draft by the admins.'
            WHEN 'published' THEN 'Your post ' || title || ' is published.'
        END;
    END IF;
    IF body IS NOT NULL THEN
        PERFORM public.push_notification(OLD.author_id, 'post', body, '/community/my-posts');
    END IF;
    RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS community_posts_moderation ON public.community_posts;
CREATE TRIGGER community_posts_moderation AFTER UPDATE OF status OR DELETE ON public.community_posts
    FOR EACH ROW EXECUTE FUNCTION public.notify_post_moderation();

-- ---- Adoption applications ---------------------------------------------------
--   pending -> reviewed -> approved (confirmed) -> completed
--   An open application can also become rejected (admin) or cancelled (adopter).
CREATE OR REPLACE FUNCTION public.before_application_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    pet public.pet_listings%ROWTYPE;
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- FOR UPDATE makes simultaneous applications for one pet take turns.
        SELECT * INTO pet FROM public.pet_listings p WHERE p.id = NEW.pet_listing_id FOR UPDATE;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'This pet is no longer listed.';
        END IF;
        IF pet.status NOT IN ('available', 'urgent') THEN
            RAISE EXCEPTION '% is no longer available for adoption.', pet.pet_name;
        END IF;
        IF NEW.user_id IS NOT NULL AND pet.user_id = NEW.user_id THEN
            RAISE EXCEPTION 'You cannot apply to adopt a pet that you listed.';
        END IF;
        IF NEW.user_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.adoption_applications a
            WHERE a.user_id = NEW.user_id AND a.pet_listing_id = pet.id
              AND a.status IN ('pending', 'reviewed', 'approved')
        ) THEN
            RAISE EXCEPTION 'You already have an active application for %.', pet.pet_name;
        END IF;
        NEW.pet_name          := pet.pet_name;
        NEW.pet_breed         := pet.breed;
        NEW.pet_image_url     := pet.image_url;
        NEW.pet_status_before := NULL;
        NEW.admin_note        := NULL;
        NEW.created_at        := now();
        NEW.updated_at        := now();
        NEW.status_changed_at := now();
        RETURN NEW;
    END IF;

    -- The applicant cannot be swapped. Clearing it (the account was deleted) and
    -- filling it in on an application from the first version are allowed.
    IF OLD.user_id IS NOT NULL AND NEW.user_id IS NOT NULL THEN
        NEW.user_id := OLD.user_id;
    END IF;
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();

    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status IN ('completed', 'cancelled') THEN
            RAISE EXCEPTION 'This application is already closed.';
        END IF;
        IF NEW.status = 'completed' AND OLD.status <> 'approved' THEN
            RAISE EXCEPTION 'Confirm the application before completing the adoption.';
        END IF;
        IF NEW.status = 'approved' THEN
            SELECT * INTO pet FROM public.pet_listings p WHERE p.id = NEW.pet_listing_id FOR UPDATE;
            IF NOT FOUND THEN
                RAISE EXCEPTION 'This pet is no longer listed.';
            END IF;
            IF EXISTS (
                SELECT 1 FROM public.adoption_applications a
                WHERE a.pet_listing_id = pet.id AND a.id <> NEW.id AND a.status = 'approved'
            ) THEN
                RAISE EXCEPTION 'Another application for % is already confirmed.', pet.pet_name;
            END IF;
            IF pet.status NOT IN ('available', 'urgent', 'pending') THEN
                RAISE EXCEPTION '% is marked as %. Set the pet back to available first.', pet.pet_name, pet.status;
            END IF;
            NEW.pet_status_before := pet.status;
        END IF;
        NEW.status_changed_at := now();
    END IF;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.after_application_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
    pet_label  text := COALESCE(NEW.pet_name, 'the pet');
    owner_id   uuid;
    note_text  text;
    body       text;
BEGIN
    SELECT p.user_id INTO owner_id FROM public.pet_listings p WHERE p.id = NEW.pet_listing_id;

    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.adoption_status_history (application_id, status, changed_by, created_at)
        VALUES (NEW.id, NEW.status, auth.uid(), clock_timestamp());
        PERFORM public.push_notification(NEW.user_id, 'adoption',
            'We received your application to adopt ' || pet_label || '.', '/my-adoptions');
        PERFORM public.notify_admins('application',
            NEW.full_name || ' applied to adopt ' || pet_label || '.',
            '/admin/applications?id=' || NEW.id, NEW.user_id);
        IF owner_id IS NOT NULL AND NOT public.is_admin(owner_id) THEN
            PERFORM public.push_notification(owner_id, 'adoption',
                'Someone applied to adopt ' || pet_label || '.', '/profile/my-listings');
        END IF;
        RETURN NULL;
    END IF;

    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NULL; END IF;

    note_text := CASE WHEN NEW.status = 'cancelled' THEN NULL ELSE nullif(btrim(NEW.admin_note), '') END;
    INSERT INTO public.adoption_status_history (application_id, status, note, changed_by, created_at)
    VALUES (NEW.id, NEW.status, note_text, auth.uid(), clock_timestamp());

    -- The pet's own status follows the application immediately (realtime in the app).
    IF NEW.status = 'approved' THEN
        UPDATE public.pet_listings SET status = 'adopted' WHERE id = NEW.pet_listing_id;
        UPDATE public.adoption_applications
        SET status = 'rejected', admin_note = pet_label || ' was adopted by another applicant.'
        WHERE pet_listing_id = NEW.pet_listing_id AND id <> NEW.id AND status IN ('pending', 'reviewed');
    ELSIF OLD.status = 'approved' AND NEW.status <> 'completed' THEN
        UPDATE public.pet_listings SET status = COALESCE(NEW.pet_status_before, 'available')
        WHERE id = NEW.pet_listing_id AND status = 'adopted';
    END IF;

    body := CASE NEW.status
        WHEN 'pending'   THEN 'Your application to adopt ' || pet_label || ' is back in the queue.'
        WHEN 'reviewed'  THEN 'Your application to adopt ' || pet_label || ' is now under review.'
        WHEN 'approved'  THEN 'Good news! Your adoption of ' || pet_label || ' is confirmed.'
        WHEN 'completed' THEN 'Your adoption of ' || pet_label || ' is complete. Congratulations!'
        WHEN 'rejected'  THEN 'Your application to adopt ' || pet_label || ' was not approved.'
    END;
    IF body IS NOT NULL THEN
        IF note_text IS NOT NULL THEN body := body || ' Note: ' || note_text; END IF;
        PERFORM public.push_notification(NEW.user_id, 'adoption', body,
            CASE WHEN NEW.status IN ('completed', 'rejected') THEN '/my-adoptions/history' ELSE '/my-adoptions' END);
    END IF;

    IF NEW.status = 'cancelled' THEN
        PERFORM public.notify_admins('application',
            NEW.full_name || ' cancelled the application for ' || pet_label || '.',
            '/admin/applications?id=' || NEW.id, NULL);
    ELSIF NEW.status = 'approved' AND owner_id IS NOT NULL AND NOT public.is_admin(owner_id) THEN
        PERFORM public.push_notification(owner_id, 'adoption',
            'The adoption of ' || pet_label || ' is confirmed.', '/profile/my-listings');
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS applications_before ON public.adoption_applications;
CREATE TRIGGER applications_before BEFORE INSERT OR UPDATE ON public.adoption_applications
    FOR EACH ROW EXECUTE FUNCTION public.before_application_change();
DROP TRIGGER IF EXISTS applications_after ON public.adoption_applications;
CREATE TRIGGER applications_after AFTER INSERT OR UPDATE ON public.adoption_applications
    FOR EACH ROW EXECUTE FUNCTION public.after_application_change();

-- Deleting a listing closes its open applications first.
CREATE OR REPLACE FUNCTION public.close_applications_of_deleted_pet()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    UPDATE public.adoption_applications
    SET status = 'rejected', admin_note = 'The listing was removed.'
    WHERE pet_listing_id = OLD.id AND status IN ('pending', 'reviewed');
    RETURN OLD;
END;
$$;
DROP TRIGGER IF EXISTS pet_listings_close_applications ON public.pet_listings;
CREATE TRIGGER pet_listings_close_applications BEFORE DELETE ON public.pet_listings
    FOR EACH ROW EXECUTE FUNCTION public.close_applications_of_deleted_pet();

-- Adopters may withdraw their own open application (and change nothing else).
CREATE OR REPLACE FUNCTION public.cancel_my_application(p_application_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
    UPDATE public.adoption_applications SET status = 'cancelled'
    WHERE id = p_application_id AND user_id = auth.uid() AND status IN ('pending', 'reviewed', 'approved');
    IF NOT FOUND THEN
        RAISE EXCEPTION 'This application can no longer be cancelled.';
    END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.cancel_my_application(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_my_application(uuid) TO authenticated;

-- Fill the history and the new columns for applications made before this version.
INSERT INTO public.adoption_status_history (application_id, status, created_at)
SELECT a.id, a.status, a.updated_at FROM public.adoption_applications a
WHERE NOT EXISTS (SELECT 1 FROM public.adoption_status_history h WHERE h.application_id = a.id);

UPDATE public.adoption_applications a
SET pet_name = p.pet_name, pet_breed = p.breed, pet_image_url = p.image_url, status_changed_at = a.updated_at
FROM public.pet_listings p
WHERE p.id = a.pet_listing_id AND a.pet_name IS NULL;


-- =============================================================================
-- 4. GRANTS
-- =============================================================================
-- RLS decides WHICH ROWS a role may touch, but the role also needs table-level
-- permission. Newer Supabase projects do not grant this automatically.
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Logged-in users: full access, limited row by row by the policies below.
GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.profiles, public.user_roles, public.pet_listings, public.pet_favorites,
    public.adoption_applications,
    public.community_posts, public.post_comments, public.post_likes,
    public.saved_posts, public.conversations, public.messages, public.notifications,
    public.products
TO authenticated;
REVOKE ALL ON public.groups, public.group_members FROM authenticated;   -- feature removed
REVOKE ALL ON public.adoption_status_history FROM authenticated;
GRANT SELECT ON public.adoption_status_history TO authenticated;   -- written by triggers only

-- Visitors (not logged in): only what the public pages need.
REVOKE ALL ON
    public.profiles, public.user_roles, public.pet_listings, public.pet_favorites,
    public.adoption_applications, public.groups, public.group_members,
    public.community_posts, public.post_comments, public.post_likes,
    public.saved_posts, public.conversations, public.messages, public.notifications,
    public.adoption_status_history, public.products
FROM anon;

GRANT SELECT ON public.pet_listings TO anon;                  -- view pets
GRANT SELECT ON public.products TO anon;                      -- store page
GRANT SELECT ON
    public.community_posts,
    public.post_comments, public.post_likes, public.pet_favorites
TO anon;
-- Profiles: hide phone numbers and device tokens from visitors.
GRANT SELECT (id, display_name, username, avatar_url, bio, location, account_type,
              organization_name, badge, privacy_settings, created_at)
    ON public.profiles TO anon;


-- =============================================================================
-- 5. ROW-LEVEL SECURITY
-- =============================================================================
ALTER TABLE public.profiles              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_listings          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_favorites         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.adoption_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_posts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_likes            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_posts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.adoption_status_history ENABLE ROW LEVEL SECURITY;

-- ---- pet_listings (everyone reads, admins post) -----------------------------
DROP POLICY IF EXISTS "Public can view pets" ON public.pet_listings;
CREATE POLICY "Public can view pets" ON public.pet_listings
    FOR SELECT TO anon, authenticated USING (true);

-- Only admins may post a pet, and never in another user's name.
DROP POLICY IF EXISTS "Public can add pets" ON public.pet_listings;
DROP POLICY IF EXISTS "Admins add pets" ON public.pet_listings;
CREATE POLICY "Admins add pets" ON public.pet_listings
    FOR INSERT TO authenticated
    WITH CHECK (
        public.is_admin(auth.uid())
        AND status IN ('available', 'pending', 'urgent')
        AND (user_id IS NULL OR user_id = auth.uid())
    );

DROP POLICY IF EXISTS "Owners and admins update pets" ON public.pet_listings;
CREATE POLICY "Owners and admins update pets" ON public.pet_listings
    FOR UPDATE TO authenticated
    USING (user_id = auth.uid() OR public.is_admin(auth.uid()))
    WITH CHECK (user_id = auth.uid() OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Owners and admins delete pets" ON public.pet_listings;
CREATE POLICY "Owners and admins delete pets" ON public.pet_listings
    FOR DELETE TO authenticated
    USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- ---- adoption_applications (personal data: the applicant and admins only) -----
-- Applying needs an account, so that the adopter can follow the progress.
DROP POLICY IF EXISTS "Public can apply" ON public.adoption_applications;
DROP POLICY IF EXISTS "Members can apply" ON public.adoption_applications;
CREATE POLICY "Members can apply" ON public.adoption_applications
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid() AND status = 'pending' AND agreed_terms AND agreed_responsibility);
DROP POLICY IF EXISTS "Admins read applications" ON public.adoption_applications;
DROP POLICY IF EXISTS "Applicants and admins read applications" ON public.adoption_applications;
CREATE POLICY "Applicants and admins read applications" ON public.adoption_applications
    FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins update applications" ON public.adoption_applications;
CREATE POLICY "Admins update applications" ON public.adoption_applications
    FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

-- ---- adoption_status_history ------------------------------------------------
DROP POLICY IF EXISTS "Applicants and admins read history" ON public.adoption_status_history;
CREATE POLICY "Applicants and admins read history" ON public.adoption_status_history
    FOR SELECT TO authenticated
    USING (public.is_admin(auth.uid()) OR EXISTS (
        SELECT 1 FROM public.adoption_applications a
        WHERE a.id = application_id AND a.user_id = auth.uid()
    ));

-- ---- products (everyone can see active products, admins manage them) --------
DROP POLICY IF EXISTS "View products" ON public.products;
CREATE POLICY "View products" ON public.products
    FOR SELECT TO anon, authenticated USING (is_active OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins add products" ON public.products;
CREATE POLICY "Admins add products" ON public.products
    FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins update products" ON public.products;
CREATE POLICY "Admins update products" ON public.products
    FOR UPDATE TO authenticated
    USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins delete products" ON public.products;
CREATE POLICY "Admins delete products" ON public.products
    FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- ---- profiles ---------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view profiles" ON public.profiles;
CREATE POLICY "Public can view profiles" ON public.profiles
    FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
CREATE POLICY "Users insert own profile" ON public.profiles
    FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
    FOR UPDATE TO authenticated
    USING (id = auth.uid() OR public.is_admin(auth.uid()))
    WITH CHECK (id = auth.uid() OR public.is_admin(auth.uid()));

-- ---- user_roles (only admins can give roles) --------------------------------
DROP POLICY IF EXISTS "Users read own roles" ON public.user_roles;
CREATE POLICY "Users read own roles" ON public.user_roles
    FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins add roles" ON public.user_roles;
CREATE POLICY "Admins add roles" ON public.user_roles
    FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins remove roles" ON public.user_roles;
CREATE POLICY "Admins remove roles" ON public.user_roles
    FOR DELETE TO authenticated USING (public.is_admin(auth.uid()));

-- ---- pet_favorites ----------------------------------------------------------
DROP POLICY IF EXISTS "Public can view favorites" ON public.pet_favorites;
CREATE POLICY "Public can view favorites" ON public.pet_favorites
    FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Users add own favorites" ON public.pet_favorites;
CREATE POLICY "Users add own favorites" ON public.pet_favorites
    FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Users remove own favorites" ON public.pet_favorites;
CREATE POLICY "Users remove own favorites" ON public.pet_favorites
    FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ---- groups -----------------------------------------------------------------
-- Feature removed: without a policy, Row-Level Security refuses every request.
DROP POLICY IF EXISTS "View groups" ON public.groups;
DROP POLICY IF EXISTS "Users create groups" ON public.groups;
DROP POLICY IF EXISTS "Creators update groups" ON public.groups;
DROP POLICY IF EXISTS "Creators delete groups" ON public.groups;
DROP POLICY IF EXISTS "View group members" ON public.group_members;
DROP POLICY IF EXISTS "Users join groups" ON public.group_members;
DROP POLICY IF EXISTS "Users leave groups" ON public.group_members;

-- ---- community_posts --------------------------------------------------------
DROP POLICY IF EXISTS "View published posts" ON public.community_posts;
CREATE POLICY "View published posts" ON public.community_posts
    FOR SELECT TO anon, authenticated
    USING (
        author_id = auth.uid()
        OR public.is_admin(auth.uid())
        OR (status = 'published'
            AND (group_id IS NULL OR NOT public.is_private_group(group_id)))
    );
DROP POLICY IF EXISTS "Users write posts" ON public.community_posts;
CREATE POLICY "Users write posts" ON public.community_posts
    FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
DROP POLICY IF EXISTS "Authors update posts" ON public.community_posts;
CREATE POLICY "Authors update posts" ON public.community_posts
    FOR UPDATE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Authors delete posts" ON public.community_posts;
CREATE POLICY "Authors delete posts" ON public.community_posts
    FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));

-- ---- post_comments ----------------------------------------------------------
DROP POLICY IF EXISTS "View comments" ON public.post_comments;
CREATE POLICY "View comments" ON public.post_comments
    FOR SELECT TO anon, authenticated
    USING (EXISTS (SELECT 1 FROM public.community_posts p WHERE p.id = post_id));
DROP POLICY IF EXISTS "Users comment" ON public.post_comments;
CREATE POLICY "Users comment" ON public.post_comments
    FOR INSERT TO authenticated WITH CHECK (author_id = auth.uid());
DROP POLICY IF EXISTS "Authors update comments" ON public.post_comments;
CREATE POLICY "Authors update comments" ON public.post_comments
    FOR UPDATE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Authors delete comments" ON public.post_comments;
CREATE POLICY "Authors delete comments" ON public.post_comments
    FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.is_admin(auth.uid()));

-- ---- post_likes -------------------------------------------------------------
DROP POLICY IF EXISTS "View likes" ON public.post_likes;
CREATE POLICY "View likes" ON public.post_likes
    FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Users like posts" ON public.post_likes;
CREATE POLICY "Users like posts" ON public.post_likes
    FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Users unlike posts" ON public.post_likes;
CREATE POLICY "Users unlike posts" ON public.post_likes
    FOR DELETE TO authenticated USING (user_id = auth.uid());

-- ---- saved_posts ------------------------------------------------------------
DROP POLICY IF EXISTS "Users manage saved posts" ON public.saved_posts;
CREATE POLICY "Users manage saved posts" ON public.saved_posts
    FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ---- conversations ----------------------------------------------------------
-- Chats between members are private: admins get no access to them here, so
-- neither the app nor the API can show them. is_support marks the chats that
-- members start with the admins.
DROP POLICY IF EXISTS "Participants view conversations" ON public.conversations;
CREATE POLICY "Participants view conversations" ON public.conversations
    FOR SELECT TO authenticated
    USING (auth.uid() = ANY (participant_ids)
           OR (is_support AND public.is_admin(auth.uid())));
DROP POLICY IF EXISTS "Users start conversations" ON public.conversations;
CREATE POLICY "Users start conversations" ON public.conversations
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = ANY (participant_ids)
                AND (NOT is_support OR participant_ids = ARRAY[auth.uid()])
                AND group_id IS NULL AND NOT is_group_chat);
DROP POLICY IF EXISTS "Participants update conversations" ON public.conversations;
CREATE POLICY "Participants update conversations" ON public.conversations
    FOR UPDATE TO authenticated
    USING (auth.uid() = ANY (participant_ids)
           OR (is_support AND public.is_admin(auth.uid())));

-- Only the preview line may change. Nobody can add people to a chat afterwards,
-- or turn a private chat into a support chat that admins could open.
REVOKE UPDATE, DELETE ON public.conversations FROM authenticated;
GRANT UPDATE (last_message, last_message_at) ON public.conversations TO authenticated;

-- ---- messages ---------------------------------------------------------------
DROP POLICY IF EXISTS "Participants view messages" ON public.messages;
CREATE POLICY "Participants view messages" ON public.messages
    FOR SELECT TO authenticated
    USING (public.can_access_conversation(conversation_id));
DROP POLICY IF EXISTS "Participants send messages" ON public.messages;
CREATE POLICY "Participants send messages" ON public.messages
    FOR INSERT TO authenticated
    WITH CHECK (sender_id = auth.uid() AND public.can_access_conversation(conversation_id));
DROP POLICY IF EXISTS "Participants update messages" ON public.messages;
CREATE POLICY "Participants update messages" ON public.messages
    FOR UPDATE TO authenticated
    USING (public.can_access_conversation(conversation_id));

-- Participants may only mark messages as read; moderators use the flag columns.
REVOKE UPDATE ON public.messages FROM authenticated;
GRANT UPDATE (read_by, is_deleted, is_flagged, flagged_reason) ON public.messages TO authenticated;

-- ---- notifications ----------------------------------------------------------
DROP POLICY IF EXISTS "Users view own notifications" ON public.notifications;
CREATE POLICY "Users view own notifications" ON public.notifications
    FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications" ON public.notifications
    FOR UPDATE TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Users delete own notifications" ON public.notifications;
CREATE POLICY "Users delete own notifications" ON public.notifications
    FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Members can only mark notifications as read; the text comes from triggers.
REVOKE INSERT, UPDATE ON public.notifications FROM authenticated;
GRANT UPDATE (read) ON public.notifications TO authenticated;

-- No policy uses the group helpers any more.
DROP FUNCTION IF EXISTS public.is_group_member(uuid);
DROP FUNCTION IF EXISTS public.is_group_creator(uuid);


-- =============================================================================
-- 6. STORAGE (photos) AND REALTIME (chat, notifications, adoption status)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('pet-images',       'pet-images',       true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png']),
    ('community-images', 'community-images', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png']),
    ('community',        'community',        true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png']),
    ('product-images',   'product-images',   true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

-- If this project does not allow storage policies from SQL, print a notice
-- instead of cancelling the whole script (pets can still be added without photos).
DO $$
BEGIN
    -- Admins post pets; members keep being able to edit a pet they listed before.
    DROP POLICY IF EXISTS "Public can upload pet images" ON storage.objects;
    DROP POLICY IF EXISTS "Admins and owners upload pet images" ON storage.objects;
    CREATE POLICY "Admins and owners upload pet images" ON storage.objects
        FOR INSERT TO authenticated WITH CHECK (
            bucket_id = 'pet-images'
            AND (public.is_admin(auth.uid())
                 OR EXISTS (SELECT 1 FROM public.pet_listings p WHERE p.user_id = auth.uid()))
        );

    DROP POLICY IF EXISTS "Users upload community images" ON storage.objects;
    CREATE POLICY "Users upload community images" ON storage.objects
        FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('community-images', 'community'));

    DROP POLICY IF EXISTS "Admins upload product images" ON storage.objects;
    CREATE POLICY "Admins upload product images" ON storage.objects
        FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images' AND public.is_admin(auth.uid()));
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'Storage policies skipped. Add an INSERT policy for bucket pet-images in Dashboard > Storage > Policies.';
END $$;

-- Tables the app listens to live. RLS still decides who receives which row.
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['messages', 'conversations', 'notifications', 'pet_listings',
                             'adoption_applications', 'products', 'community_posts', 'post_comments'] LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
        EXCEPTION
            WHEN duplicate_object OR undefined_object OR insufficient_privilege THEN NULL;
        END;
    END LOOP;
END $$;


-- =============================================================================
-- 7. SAMPLE DATA (photos are already in public/images/mock/)
-- =============================================================================
INSERT INTO public.pet_listings
    (id, pet_name, animal_type, breed, age, location, description, medical_info,
     image_url, status, caregiver_name, mobile, slug)
VALUES
    ('a1b2c3d4-1111-4a11-8a11-000000000001',
     'Buddy', 'Dog', 'Labrador Retriever', '2 years', 'Malvar, Batangas',
     'Buddy is a cheerful and gentle Labrador who loves long walks, playing fetch, and being around children. He already knows how to sit and walk on a leash.',
     'Complete vaccinations, dewormed, neutered',
     '/images/mock/buddy-labrador.webp', 'available', 'Sample Caregiver A', '0900-000-0001', 'buddy-a1b2c3d4'),

    ('b2c3d4e5-2222-4b22-8b22-000000000002',
     'Luna', 'Cat', 'Siamese', '8 months', 'Lipa City, Batangas',
     'Luna is a curious and affectionate kitten who enjoys sunny windows and napping on laps. She is litter-trained and gets along with other cats.',
     'First round of vaccines done, dewormed, not yet spayed',
     '/images/mock/luna-siamese.webp', 'available', 'Sample Caregiver B', '0900-000-0002', 'luna-b2c3d4e5'),

    ('c3d4e5f6-3333-4c33-8c33-000000000003',
     'Milo', 'Small Pet', 'Mini Lop Rabbit', '1 year', 'Tanauan City, Batangas',
     'Milo is a calm, soft-eared rabbit who loves fresh greens and quiet company. He is a good fit for a family with an indoor space for him to hop around.',
     'Healthy, vet-checked',
     '/images/mock/milo-rabbit.webp', 'available', 'Sample Caregiver C', '0900-000-0003', 'milo-c3d4e5f6')
ON CONFLICT (id) DO NOTHING;

-- ---- 50 dummy pets -----------------------------------------------------------
-- Added only once: if you delete some of them later, re-running this script does
-- not bring them back. Photo credits: public/images/pets/CREDITS.md
INSERT INTO public.pet_listings
    (id, pet_name, animal_type, breed, age, location, description, medical_info,
     image_url, status, caregiver_name, mobile, slug, created_at)
SELECT v.id::uuid, v.pet_name, v.animal_type, v.breed, v.age, v.location, v.description, v.medical_info,
       v.image_url, v.status, v.caregiver_name, v.mobile, v.slug, v.created_at
FROM (VALUES
    ('5eed0001-0000-4000-8000-000000000001', 'Bantay', 'Dog', 'Aspin', '2 years', 'Malvar, Batangas',
     'Bantay is a loyal and alert Aspin who bonds quickly with his family. He loves morning walks and greets everyone at the gate.',
     'Complete vaccinations, dewormed, neutered', '/images/pets/aspin.webp', 'available', 'Sample Caregiver 2', '0900-000-0101', 'bantay-5eed0001', now() - interval '119 hours'),
    ('5eed0002-0000-4000-8000-000000000002', 'Bella', 'Dog', 'Beagle', '3 years', 'Lipa City, Batangas',
     'Bella follows her nose everywhere. She is gentle with children and gets along well with other dogs.',
     'Complete vaccinations, spayed', '/images/pets/beagle.webp', 'available', 'Sample Caregiver 3', '0900-000-0102', 'bella-5eed0002', now() - interval '214 hours'),
    ('5eed0003-0000-4000-8000-000000000003', 'Snow', 'Dog', 'Siberian Husky', '4 years', 'Tagaytay City, Cavite',
     'Snow is talkative and full of energy. She needs a home with cool space and daily exercise.',
     'Vaccinated, dewormed, spayed', '/images/pets/siberian-husky.webp', 'available', 'Sample Caregiver 4', '0900-000-0103', 'snow-5eed0003', now() - interval '59 hours'),
    ('5eed0004-0000-4000-8000-000000000004', 'Cooper', 'Dog', 'Golden Retriever', '1 year', 'Santa Rosa, Laguna',
     'Cooper is a friendly young dog who loves to fetch, swim, and cuddle after playtime.',
     'Complete puppy shots, dewormed', '/images/pets/golden-retriever.webp', 'available', 'Sample Caregiver 5', '0900-000-0104', 'cooper-5eed0004', now() - interval '154 hours'),
    ('5eed0005-0000-4000-8000-000000000005', 'Pepper', 'Dog', 'Dachshund', '5 years', 'Batangas City, Batangas',
     'Pepper is brave for her size. She enjoys short walks and burrowing under blankets.',
     'Vaccinated, spayed, monitored for back care', '/images/pets/dachshund.webp', 'available', 'Sample Caregiver 6', '0900-000-0105', 'pepper-5eed0005', now() - interval '249 hours'),
    ('5eed0006-0000-4000-8000-000000000006', 'Gizmo', 'Dog', 'Shih Tzu', '6 years', 'Quezon City, Metro Manila',
     'Gizmo is a calm lap dog who is happiest near his people. He suits apartment living.',
     'Vaccinated, neutered, regular grooming needed', '/images/pets/shih-tzu.webp', 'available', 'Sample Caregiver 7', '0900-000-0106', 'gizmo-5eed0006', now() - interval '94 hours'),
    ('5eed0007-0000-4000-8000-000000000007', 'Mochi', 'Dog', 'Pomeranian', '8 months', 'Makati City, Metro Manila',
     'Mochi is a lively puffball who already knows how to sit and stay.',
     'First and second vaccines done, dewormed', '/images/pets/pomeranian.webp', 'available', 'Sample Caregiver 8', '0900-000-0107', 'mochi-5eed0007', now() - interval '189 hours'),
    ('5eed0008-0000-4000-8000-000000000008', 'Tiny', 'Dog', 'Chihuahua', '7 years', 'Calamba, Laguna',
     'Tiny lost her senior owner and needs a quiet home as soon as possible. She loves warm laps.',
     'Vaccinated, spayed, mild dental care needed', '/images/pets/chihuahua.webp', 'urgent', 'Sample Caregiver 1', '0900-000-0108', 'tiny-5eed0008', now() - interval '34 hours'),
    ('5eed0009-0000-4000-8000-000000000009', 'Frankie', 'Dog', 'French Bulldog', '2 years', 'Pasig City, Metro Manila',
     'Frankie is easygoing and funny. He prefers short walks and air-conditioned naps.',
     'Vaccinated, neutered, avoid hot weather', '/images/pets/french-bulldog.webp', 'available', 'Sample Caregiver 2', '0900-000-0109', 'frankie-5eed0009', now() - interval '129 hours'),
    ('5eed0010-0000-4000-8000-000000000010', 'Otis', 'Dog', 'Pug', '4 years', 'San Pablo, Laguna',
     'Otis snores, snacks, and loves attention. He is good with kids and cats.',
     'Vaccinated, neutered, on a weight plan', '/images/pets/pug.webp', 'available', 'Sample Caregiver 3', '0900-000-0110', 'otis-5eed0010', now() - interval '224 hours'),
    ('5eed0011-0000-4000-8000-000000000011', 'Rex', 'Dog', 'German Shepherd', '3 years', 'Tanauan City, Batangas',
     'Rex is smart, well trained, and protective. He does best with an experienced owner.',
     'Complete vaccinations, neutered', '/images/pets/german-shepherd.webp', 'available', 'Sample Caregiver 4', '0900-000-0111', 'rex-5eed0011', now() - interval '69 hours'),
    ('5eed0012-0000-4000-8000-000000000012', 'Dash', 'Dog', 'Border Collie', '2 years', 'Silang, Cavite',
     'Dash learns tricks fast and needs games that keep his mind busy.',
     'Complete vaccinations, dewormed, neutered', '/images/pets/border-collie.webp', 'available', 'Sample Caregiver 5', '0900-000-0112', 'dash-5eed0012', now() - interval '164 hours'),
    ('5eed0013-0000-4000-8000-000000000013', 'Coco', 'Dog', 'Poodle', '5 years', 'Mandaluyong City, Metro Manila',
     'Coco is gentle, clean, and quick to learn. She sheds very little.',
     'Vaccinated, spayed, needs regular grooming', '/images/pets/poodle.webp', 'available', 'Sample Caregiver 6', '0900-000-0113', 'coco-5eed0013', now() - interval '259 hours'),
    ('5eed0014-0000-4000-8000-000000000014', 'Rusty', 'Dog', 'Corgi', '1 year', 'Nasugbu, Batangas',
     'Rusty is cheerful and loves to herd his toys around the yard.',
     'Complete puppy shots, dewormed', '/images/pets/corgi.webp', 'available', 'Sample Caregiver 7', '0900-000-0114', 'rusty-5eed0014', now() - interval '104 hours'),
    ('5eed0015-0000-4000-8000-000000000015', 'Duke', 'Dog', 'Boxer', '4 years', 'Biñan, Laguna',
     'Duke is playful and affectionate. He would love a family with space to run.',
     'Vaccinated, neutered', '/images/pets/boxer.webp', 'available', 'Sample Caregiver 8', '0900-000-0115', 'duke-5eed0015', now() - interval '199 hours'),
    ('5eed0016-0000-4000-8000-000000000016', 'Domino', 'Dog', 'Dalmatian', '2 years', 'Dasmariñas, Cavite',
     'Domino is athletic and loves jogging. He walks well on a leash.',
     'Vaccinated, dewormed, hearing tested', '/images/pets/dalmatian.webp', 'available', 'Sample Caregiver 1', '0900-000-0116', 'domino-5eed0016', now() - interval '44 hours'),
    ('5eed0017-0000-4000-8000-000000000017', 'Hachi', 'Dog', 'Shiba Inu', '3 years', 'Taguig City, Metro Manila',
     'Hachi is independent, clean, and quietly affectionate once he trusts you.',
     'Complete vaccinations, neutered', '/images/pets/shiba-inu.webp', 'available', 'Sample Caregiver 2', '0900-000-0117', 'hachi-5eed0017', now() - interval '139 hours'),
    ('5eed0018-0000-4000-8000-000000000018', 'Roxy', 'Dog', 'Rottweiler', '5 years', 'Rosario, Batangas',
     'Roxy is calm and devoted. She is looking for a confident owner with a secured yard.',
     'Vaccinated, spayed', '/images/pets/rottweiler.webp', 'available', 'Sample Caregiver 3', '0900-000-0118', 'roxy-5eed0018', now() - interval '234 hours'),
    ('5eed0019-0000-4000-8000-000000000019', 'Jack', 'Dog', 'Jack Russell Terrier', '10 months', 'Los Baños, Laguna',
     'Jack is a bundle of energy who loves agility games and tennis balls.',
     'Complete puppy shots, dewormed', '/images/pets/jack-russell-terrier.webp', 'available', 'Sample Caregiver 4', '0900-000-0119', 'jack-5eed0019', now() - interval '79 hours'),
    ('5eed0020-0000-4000-8000-000000000020', 'Maple', 'Dog', 'Cocker Spaniel', '6 years', 'Antipolo City, Rizal',
     'Maple has soft ears and a softer heart. She enjoys slow walks and belly rubs.',
     'Vaccinated, spayed, ear cleaning weekly', '/images/pets/cocker-spaniel.webp', 'available', 'Sample Caregiver 5', '0900-000-0120', 'maple-5eed0020', now() - interval '174 hours'),
    ('5eed0021-0000-4000-8000-000000000021', 'Nala', 'Dog', 'Maltese', '9 years', 'Parañaque City, Metro Manila',
     'Nala is a sweet senior who needs a patient family for her golden years.',
     'Vaccinated, spayed, takes joint supplements', '/images/pets/maltese.webp', 'urgent', 'Sample Caregiver 6', '0900-000-0121', 'nala-5eed0021', now() - interval '269 hours'),
    ('5eed0022-0000-4000-8000-000000000022', 'Shadow', 'Dog', 'Doberman Pinscher', '3 years', 'San Pedro, Laguna',
     'Shadow is obedient and watchful, and very gentle with the people he knows.',
     'Complete vaccinations, neutered', '/images/pets/doberman-pinscher.webp', 'available', 'Sample Caregiver 7', '0900-000-0122', 'shadow-5eed0022', now() - interval '114 hours'),
    ('5eed0023-0000-4000-8000-000000000023', 'Mingming', 'Cat', 'Puspin', '1 year', 'Malvar, Batangas',
     'Mingming is a street-smart Puspin who now enjoys indoor life and gentle chin scratches.',
     'Vaccinated, dewormed, spayed', '/images/pets/puspin.webp', 'available', 'Sample Caregiver 8', '0900-000-0123', 'mingming-5eed0023', now() - interval '209 hours'),
    ('5eed0024-0000-4000-8000-000000000024', 'Princess', 'Cat', 'Persian', '4 years', 'Quezon City, Metro Manila',
     'Princess is quiet and graceful. She loves being brushed.',
     'Vaccinated, spayed, daily grooming needed', '/images/pets/persian.webp', 'available', 'Sample Caregiver 1', '0900-000-0124', 'princess-5eed0024', now() - interval '54 hours'),
    ('5eed0025-0000-4000-8000-000000000025', 'Leo', 'Cat', 'Maine Coon', '3 years', 'Lipa City, Batangas',
     'Leo is a gentle giant who follows his people from room to room.',
     'Complete vaccinations, neutered', '/images/pets/maine-coon.webp', 'available', 'Sample Caregiver 2', '0900-000-0125', 'leo-5eed0025', now() - interval '149 hours'),
    ('5eed0026-0000-4000-8000-000000000026', 'Smokey', 'Cat', 'British Shorthair', '2 years', 'Makati City, Metro Manila',
     'Smokey is relaxed and polite. He is great for a quiet condo.',
     'Vaccinated, dewormed, neutered', '/images/pets/british-shorthair.webp', 'available', 'Sample Caregiver 3', '0900-000-0126', 'smokey-5eed0026', now() - interval '244 hours'),
    ('5eed0027-0000-4000-8000-000000000027', 'Tala', 'Cat', 'Ragdoll', '2 years', 'Santa Rosa, Laguna',
     'Tala goes limp with joy when held. She is wonderful with children.',
     'Vaccinated, spayed', '/images/pets/ragdoll.webp', 'available', 'Sample Caregiver 4', '0900-000-0127', 'tala-5eed0027', now() - interval '89 hours'),
    ('5eed0028-0000-4000-8000-000000000028', 'Simba', 'Cat', 'Bengal', '1 year', 'Cebu City, Cebu',
     'Simba is curious and athletic. He needs climbing shelves and playtime.',
     'Complete vaccinations, neutered', '/images/pets/bengal.webp', 'available', 'Sample Caregiver 5', '0900-000-0128', 'simba-5eed0028', now() - interval '184 hours'),
    ('5eed0029-0000-4000-8000-000000000029', 'Cleo', 'Cat', 'Sphynx', '3 years', 'Pasay City, Metro Manila',
     'Cleo is warm, friendly, and loves blankets.',
     'Vaccinated, spayed, weekly baths needed', '/images/pets/sphynx.webp', 'available', 'Sample Caregiver 6', '0900-000-0129', 'cleo-5eed0029', now() - interval '29 hours'),
    ('5eed0030-0000-4000-8000-000000000030', 'Biscuit', 'Cat', 'Scottish Fold', '2 years', 'Baguio City, Benguet',
     'Biscuit is sweet-tempered and enjoys sitting like a little person.',
     'Vaccinated, neutered, joints checked yearly', '/images/pets/scottish-fold.webp', 'available', 'Sample Caregiver 7', '0900-000-0130', 'biscuit-5eed0030', now() - interval '124 hours'),
    ('5eed0031-0000-4000-8000-000000000031', 'Rambo', 'Cat', 'American Shorthair', '4 years', 'Davao City, Davao del Sur',
     'Rambo is easygoing and an excellent mouser.',
     'Vaccinated, dewormed, neutered', '/images/pets/american-shorthair.webp', 'available', 'Sample Caregiver 8', '0900-000-0131', 'rambo-5eed0031', now() - interval '219 hours'),
    ('5eed0032-0000-4000-8000-000000000032', 'Misha', 'Cat', 'Russian Blue', '5 years', 'Mandaluyong City, Metro Manila',
     'Misha is shy at first and very loyal afterward.',
     'Vaccinated, spayed', '/images/pets/russian-blue.webp', 'available', 'Sample Caregiver 1', '0900-000-0132', 'misha-5eed0032', now() - interval '64 hours'),
    ('5eed0033-0000-4000-8000-000000000033', 'Kiko', 'Cat', 'Abyssinian', '1 year', 'Iloilo City, Iloilo',
     'Kiko is active and clever. He opens drawers, so keep treats hidden.',
     'Complete vaccinations, neutered', '/images/pets/abyssinian.webp', 'available', 'Sample Caregiver 2', '0900-000-0133', 'kiko-5eed0033', now() - interval '159 hours'),
    ('5eed0034-0000-4000-8000-000000000034', 'Snowball', 'Cat', 'Turkish Angora', '9 months', 'Batangas City, Batangas',
     'Snowball is a playful kitten who loves feather toys.',
     'First vaccines done, dewormed', '/images/pets/turkish-angora.webp', 'available', 'Sample Caregiver 3', '0900-000-0134', 'snowball-5eed0034', now() - interval '254 hours'),
    ('5eed0035-0000-4000-8000-000000000035', 'Onyx', 'Cat', 'Bombay', '3 years', 'Calamba, Laguna',
     'Onyx has waited a long time for a home. He is affectionate and loves company.',
     'Vaccinated, neutered', '/images/pets/bombay.webp', 'urgent', 'Sample Caregiver 4', '0900-000-0135', 'onyx-5eed0035', now() - interval '99 hours'),
    ('5eed0036-0000-4000-8000-000000000036', 'Truffle', 'Cat', 'Burmese', '6 years', 'Las Piñas City, Metro Manila',
     'Truffle is a people cat who will greet every guest.',
     'Vaccinated, spayed, dental cleaning done', '/images/pets/burmese.webp', 'available', 'Sample Caregiver 5', '0900-000-0136', 'truffle-5eed0036', now() - interval '194 hours'),
    ('5eed0037-0000-4000-8000-000000000037', 'Pixie', 'Cat', 'Devon Rex', '2 years', 'Muntinlupa City, Metro Manila',
     'Pixie is mischievous and loving, with big ears and a bigger personality.',
     'Vaccinated, spayed', '/images/pets/devon-rex.webp', 'available', 'Sample Caregiver 6', '0900-000-0137', 'pixie-5eed0037', now() - interval '39 hours'),
    ('5eed0038-0000-4000-8000-000000000038', 'Oliver', 'Cat', 'Exotic Shorthair', '4 years', 'Bacoor, Cavite',
     'Oliver is a mellow cat who enjoys window views and quiet evenings.',
     'Vaccinated, neutered, eyes cleaned daily', '/images/pets/exotic-shorthair.webp', 'available', 'Sample Caregiver 7', '0900-000-0138', 'oliver-5eed0038', now() - interval '134 hours'),
    ('5eed0039-0000-4000-8000-000000000039', 'Sunny', 'Bird', 'Budgerigar', '1 year', 'Lipa City, Batangas',
     'Sunny chirps along to music and is learning to step up on a finger.',
     'Healthy, vet-checked', '/images/pets/budgerigar.webp', 'available', 'Sample Caregiver 8', '0900-000-0139', 'sunny-5eed0039', now() - interval '229 hours'),
    ('5eed0040-0000-4000-8000-000000000040', 'Kulas', 'Bird', 'Cockatiel', '2 years', 'San Pablo, Laguna',
     'Kulas whistles tunes and enjoys head scratches.',
     'Healthy, vet-checked', '/images/pets/cockatiel.webp', 'available', 'Sample Caregiver 1', '0900-000-0140', 'kulas-5eed0040', now() - interval '74 hours'),
    ('5eed0041-0000-4000-8000-000000000041', 'Rio', 'Bird', 'Rosy-faced Lovebird', '1 year', 'Antipolo City, Rizal',
     'Rio is colorful and social. He would enjoy a bonded companion.',
     'Healthy, wings not clipped', '/images/pets/rosy-faced-lovebird.webp', 'available', 'Sample Caregiver 2', '0900-000-0141', 'rio-5eed0041', now() - interval '169 hours'),
    ('5eed0042-0000-4000-8000-000000000042', 'Einstein', 'Bird', 'African Grey Parrot', '8 years', 'Quezon City, Metro Manila',
     'Einstein knows many words and needs daily conversation and puzzle toys.',
     'Vet-checked, with papers', '/images/pets/african-grey-parrot.webp', 'available', 'Sample Caregiver 3', '0900-000-0142', 'einstein-5eed0042', now() - interval '264 hours'),
    ('5eed0043-0000-4000-8000-000000000043', 'Pearl', 'Bird', 'Domestic Canary', '1 year', 'Tanauan City, Batangas',
     'Pearl sings every morning. She is a lovely first bird.',
     'Healthy, vet-checked', '/images/pets/domestic-canary.webp', 'available', 'Sample Caregiver 4', '0900-000-0143', 'pearl-5eed0043', now() - interval '109 hours'),
    ('5eed0044-0000-4000-8000-000000000044', 'Cotton', 'Small Pet', 'Netherland Dwarf Rabbit', '1 year', 'Malvar, Batangas',
     'Cotton is small, curious, and litter-trained.',
     'Vet-checked, dewormed', '/images/pets/netherland-dwarf-rabbit.webp', 'available', 'Sample Caregiver 5', '0900-000-0144', 'cotton-5eed0044', now() - interval '204 hours'),
    ('5eed0045-0000-4000-8000-000000000045', 'Hazel', 'Small Pet', 'Syrian Hamster', '6 months', 'Santo Tomas, Batangas',
     'Hazel runs on her wheel all night and stores snacks in her cheeks.',
     'Healthy', '/images/pets/syrian-hamster.webp', 'available', 'Sample Caregiver 6', '0900-000-0145', 'hazel-5eed0045', now() - interval '49 hours'),
    ('5eed0046-0000-4000-8000-000000000046', 'Pip', 'Small Pet', 'Guinea Pig', '1 year', 'Los Baños, Laguna',
     'Pip squeaks for vegetables and loves gentle company.',
     'Healthy, vet-checked', '/images/pets/guinea-pig.webp', 'available', 'Sample Caregiver 7', '0900-000-0146', 'pip-5eed0046', now() - interval '144 hours'),
    ('5eed0047-0000-4000-8000-000000000047', 'Zuri', 'Small Pet', 'Chinchilla', '2 years', 'Baguio City, Benguet',
     'Zuri has the softest fur and needs a cool room and dust baths.',
     'Vet-checked', '/images/pets/chinchilla.webp', 'available', 'Sample Caregiver 8', '0900-000-0147', 'zuri-5eed0047', now() - interval '239 hours'),
    ('5eed0048-0000-4000-8000-000000000048', 'Bandit', 'Small Pet', 'Ferret', '2 years', 'Pasig City, Metro Manila',
     'Bandit is playful and sneaky. He needs a ferret-proofed home.',
     'Vaccinated, neutered', '/images/pets/ferret.webp', 'available', 'Sample Caregiver 1', '0900-000-0148', 'bandit-5eed0048', now() - interval '84 hours'),
    ('5eed0049-0000-4000-8000-000000000049', 'Shelly', 'Other', 'Red-eared Slider Turtle', '4 years', 'Calamba, Laguna',
     'Shelly enjoys basking and swimming. She comes with her tank.',
     'Healthy, vet-checked', '/images/pets/red-eared-slider-turtle.webp', 'available', 'Sample Caregiver 2', '0900-000-0149', 'shelly-5eed0049', now() - interval '179 hours'),
    ('5eed0050-0000-4000-8000-000000000050', 'Spike', 'Other', 'African Pygmy Hedgehog', '1 year', 'Taguig City, Metro Manila',
     'Spike is shy in the day and busy at night. He is getting used to gentle handling.',
     'Healthy, vet-checked', '/images/pets/african-pygmy-hedgehog.webp', 'available', 'Sample Caregiver 3', '0900-000-0150', 'spike-5eed0050', now() - interval '24 hours')
) AS v (id, pet_name, animal_type, breed, age, location, description, medical_info,
        image_url, status, caregiver_name, mobile, slug, created_at)
WHERE NOT EXISTS (
    SELECT 1 FROM public.pet_listings p
    WHERE p.id BETWEEN '5eed0000-0000-0000-0000-000000000000' AND '5eedffff-ffff-ffff-ffff-ffffffffffff'
);

-- ---- Store products (all links open Amazon) ----------------------------------
-- These open Amazon search results. Admins can add exact product pages in
-- Admin > Products. Added only while the table is still empty.
INSERT INTO public.products (name, description, category, pet_type, image_url, amazon_url, sort_order)
SELECT v.* FROM (VALUES
    ('Cat dry food', 'Complete everyday kibble for kittens and adult cats.', 'food', 'cat', '/images/store/cat-food-dry.webp', 'https://www.amazon.com/s?k=cat+dry+food', 10),
    ('Dog dry food', 'Everyday kibble for puppies and adult dogs.', 'food', 'dog', '/images/store/dog-food-dry.webp', 'https://www.amazon.com/s?k=dog+dry+food', 20),
    ('Cat wet food', 'Pouches and cans for extra moisture and flavor.', 'food', 'cat', '/images/store/cat-food-wet.webp', 'https://www.amazon.com/s?k=cat+wet+food', 30),
    ('Dog wet food', 'Soft meals and toppers for picky eaters.', 'food', 'dog', '/images/store/dog-food-wet.webp', 'https://www.amazon.com/s?k=dog+wet+food', 40),
    ('Friskies', 'Browse Friskies cat food on Amazon.', 'brand', 'cat', '/images/store/cat-friskies.webp', 'https://www.amazon.com/s?k=friskies+cat+food', 50),
    ('Whiskas', 'Browse Whiskas cat food on Amazon.', 'brand', 'cat', '/images/store/cat-whiskas.webp', 'https://www.amazon.com/s?k=whiskas+cat+food', 60),
    ('Sheba', 'Browse Sheba cat food on Amazon.', 'brand', 'cat', '/images/store/cat-sheba.webp', 'https://www.amazon.com/s?k=sheba+cat+food', 70),
    ('Pedigree', 'Browse Pedigree dog food on Amazon.', 'brand', 'dog', '/images/store/dog-pedigree.webp', 'https://www.amazon.com/s?k=pedigree+dog+food', 80),
    ('Royal Canin', 'Browse Royal Canin dog food on Amazon.', 'brand', 'dog', '/images/store/dog-royal-canin.webp', 'https://www.amazon.com/s?k=royal+canin+dog+food', 90),
    ('Cat toys', 'For chasing, pouncing and play.', 'care', 'cat', '/images/store/cat-toys.webp', 'https://www.amazon.com/s?k=cat+toys', 100),
    ('Cat accessories', 'Collars, beds and everyday extras for your cat.', 'care', 'cat', '/images/store/cat-accessories.webp', 'https://www.amazon.com/s?k=cat+accessories', 110),
    ('Cat spot-on care', 'Flea and tick spot-on products. Ask your vet first.', 'care', 'cat', '/images/store/cat-spot-on.webp', 'https://www.amazon.com/s?k=cat+spot+on+flea+tick', 120),
    ('Cat water fountain', 'Fresh, flowing water that encourages drinking.', 'care', 'cat', '/images/store/cat-fountain.webp', 'https://www.amazon.com/s?k=cat+water+fountain', 130)
) AS v (name, description, category, pet_type, image_url, amazon_url, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.products);


-- =============================================================================
-- 8. DONE - refresh the API and show the result (you should see 53 pets or more)
-- =============================================================================
NOTIFY pgrst, 'reload schema';

SELECT id, pet_name, animal_type, breed, age, location, status
FROM public.pet_listings
ORDER BY created_at DESC;
