-- =============================================================================
-- supabase_setup.sql  -  Pet Adoption Web (IT 412 Final Project)
-- =============================================================================
-- HOW TO RUN
--   Supabase Dashboard > SQL Editor > New query > paste this whole file > Run.
--   Safe to run more than once: it never drops tables or deletes data.
--
-- WHAT IT CREATES
--   1. pet_listings  - the main table used by /api/pets, Browse and List-a-Pet
--   2. The other 13 tables the app queries (profiles, community, groups, chat...)
--   3. Row-Level Security (RLS) on every table
--   4. Public SELECT + INSERT on pet_listings, so the demo works without login
--   5. A public "pet-images" storage bucket for uploaded pet photos
--   6. Three sample pets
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

CREATE OR REPLACE FUNCTION public.is_group_member(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.group_members m
        WHERE m.group_id = p_group_id AND m.user_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_group_creator(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = p_group_id AND g.created_by = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.is_private_group(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT COALESCE((SELECT g.is_private FROM public.groups g WHERE g.id = p_group_id), false);
$$;

CREATE OR REPLACE FUNCTION public.can_access_conversation(p_conversation_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.conversations c
        WHERE c.id = p_conversation_id
          AND (
              auth.uid() = ANY (c.participant_ids)
              OR (c.group_id IS NOT NULL AND public.is_group_member(c.group_id))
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
    public.is_group_member(uuid),
    public.is_group_creator(uuid),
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

-- Keep like / comment / member / post counters in sync.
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
    ELSIF TG_TABLE_NAME = 'group_members' THEN
        UPDATE public.groups SET member_count = greatest(member_count + delta, 0) WHERE id = rec.group_id;
    ELSIF TG_TABLE_NAME = 'community_posts' THEN
        UPDATE public.groups SET post_count = greatest(post_count + delta, 0) WHERE id = rec.group_id;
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
CREATE TRIGGER group_members_counter AFTER INSERT OR DELETE ON public.group_members
    FOR EACH ROW EXECUTE FUNCTION public.sync_counters();
DROP TRIGGER IF EXISTS community_posts_counter ON public.community_posts;
CREATE TRIGGER community_posts_counter AFTER INSERT OR DELETE ON public.community_posts
    FOR EACH ROW EXECUTE FUNCTION public.sync_counters();


-- =============================================================================
-- 4. GRANTS
-- =============================================================================
-- RLS decides WHICH ROWS a role may touch, but the role also needs table-level
-- permission. Newer Supabase projects do not grant this automatically.
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Logged-in users: full access, limited row by row by the policies below.
GRANT SELECT, INSERT, UPDATE, DELETE ON
    public.profiles, public.user_roles, public.pet_listings, public.pet_favorites,
    public.adoption_applications, public.groups, public.group_members,
    public.community_posts, public.post_comments, public.post_likes,
    public.saved_posts, public.conversations, public.messages, public.notifications
TO authenticated;

-- Visitors (not logged in): only what the public pages need.
REVOKE ALL ON
    public.profiles, public.user_roles, public.pet_listings, public.pet_favorites,
    public.adoption_applications, public.groups, public.group_members,
    public.community_posts, public.post_comments, public.post_likes,
    public.saved_posts, public.conversations, public.messages, public.notifications
FROM anon;

GRANT SELECT, INSERT ON public.pet_listings TO anon;          -- demo: view + add pets
GRANT INSERT ON public.adoption_applications TO anon;         -- demo: apply to adopt
GRANT SELECT ON
    public.groups, public.group_members, public.community_posts,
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

-- ---- pet_listings (the demo table) ------------------------------------------
DROP POLICY IF EXISTS "Public can view pets" ON public.pet_listings;
CREATE POLICY "Public can view pets" ON public.pet_listings
    FOR SELECT TO anon, authenticated USING (true);

-- Anyone may add a pet, but nobody can post in another user's name.
DROP POLICY IF EXISTS "Public can add pets" ON public.pet_listings;
CREATE POLICY "Public can add pets" ON public.pet_listings
    FOR INSERT TO anon, authenticated
    WITH CHECK (
        status IN ('available', 'pending', 'urgent')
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

-- ---- adoption_applications (contain personal data: admins read only) ---------
DROP POLICY IF EXISTS "Public can apply" ON public.adoption_applications;
CREATE POLICY "Public can apply" ON public.adoption_applications
    FOR INSERT TO anon, authenticated WITH CHECK (status = 'pending');
DROP POLICY IF EXISTS "Admins read applications" ON public.adoption_applications;
CREATE POLICY "Admins read applications" ON public.adoption_applications
    FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Admins update applications" ON public.adoption_applications;
CREATE POLICY "Admins update applications" ON public.adoption_applications
    FOR UPDATE TO authenticated USING (public.is_admin(auth.uid()));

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
DROP POLICY IF EXISTS "View groups" ON public.groups;
CREATE POLICY "View groups" ON public.groups
    FOR SELECT TO anon, authenticated
    USING (NOT is_private OR created_by = auth.uid()
           OR public.is_group_member(id) OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Users create groups" ON public.groups;
CREATE POLICY "Users create groups" ON public.groups
    FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
DROP POLICY IF EXISTS "Creators update groups" ON public.groups;
CREATE POLICY "Creators update groups" ON public.groups
    FOR UPDATE TO authenticated USING (created_by = auth.uid() OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Creators delete groups" ON public.groups;
CREATE POLICY "Creators delete groups" ON public.groups
    FOR DELETE TO authenticated USING (created_by = auth.uid() OR public.is_admin(auth.uid()));

-- ---- group_members ----------------------------------------------------------
DROP POLICY IF EXISTS "View group members" ON public.group_members;
CREATE POLICY "View group members" ON public.group_members
    FOR SELECT TO anon, authenticated
    USING (user_id = auth.uid() OR NOT public.is_private_group(group_id)
           OR public.is_group_member(group_id) OR public.is_admin(auth.uid()));
-- You can only add yourself. Joining as anything but a plain member, or joining
-- a private group, is reserved for the group's creator.
DROP POLICY IF EXISTS "Users join groups" ON public.group_members;
CREATE POLICY "Users join groups" ON public.group_members
    FOR INSERT TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND (
            (role = 'member' AND NOT public.is_private_group(group_id))
            OR public.is_group_creator(group_id)
        )
    );
DROP POLICY IF EXISTS "Users leave groups" ON public.group_members;
CREATE POLICY "Users leave groups" ON public.group_members
    FOR DELETE TO authenticated
    USING (user_id = auth.uid() OR public.is_group_creator(group_id) OR public.is_admin(auth.uid()));

-- ---- community_posts --------------------------------------------------------
DROP POLICY IF EXISTS "View published posts" ON public.community_posts;
CREATE POLICY "View published posts" ON public.community_posts
    FOR SELECT TO anon, authenticated
    USING (
        author_id = auth.uid()
        OR public.is_admin(auth.uid())
        OR (status = 'published'
            AND (group_id IS NULL OR NOT public.is_private_group(group_id) OR public.is_group_member(group_id)))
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
DROP POLICY IF EXISTS "Participants view conversations" ON public.conversations;
CREATE POLICY "Participants view conversations" ON public.conversations
    FOR SELECT TO authenticated
    USING (auth.uid() = ANY (participant_ids)
           OR (group_id IS NOT NULL AND public.is_group_member(group_id))
           OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Users start conversations" ON public.conversations;
CREATE POLICY "Users start conversations" ON public.conversations
    FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = ANY (participant_ids)
                AND (group_id IS NULL OR public.is_group_member(group_id)));
DROP POLICY IF EXISTS "Participants update conversations" ON public.conversations;
CREATE POLICY "Participants update conversations" ON public.conversations
    FOR UPDATE TO authenticated
    USING (auth.uid() = ANY (participant_ids)
           OR (group_id IS NOT NULL AND public.is_group_member(group_id)));

-- ---- messages ---------------------------------------------------------------
DROP POLICY IF EXISTS "Participants view messages" ON public.messages;
CREATE POLICY "Participants view messages" ON public.messages
    FOR SELECT TO authenticated
    USING (public.can_access_conversation(conversation_id) OR public.is_admin(auth.uid()));
DROP POLICY IF EXISTS "Participants send messages" ON public.messages;
CREATE POLICY "Participants send messages" ON public.messages
    FOR INSERT TO authenticated
    WITH CHECK (sender_id = auth.uid() AND public.can_access_conversation(conversation_id));
DROP POLICY IF EXISTS "Participants update messages" ON public.messages;
CREATE POLICY "Participants update messages" ON public.messages
    FOR UPDATE TO authenticated
    USING (public.can_access_conversation(conversation_id) OR public.is_admin(auth.uid()));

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


-- =============================================================================
-- 6. STORAGE (pet photos) AND REALTIME (chat)
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('pet-images',       'pet-images',       true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png']),
    ('community-images', 'community-images', true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png']),
    ('community',        'community',        true, 5242880, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO NOTHING;

-- If this project does not allow storage policies from SQL, print a notice
-- instead of cancelling the whole script (pets can still be added without photos).
DO $$
BEGIN
    DROP POLICY IF EXISTS "Public can upload pet images" ON storage.objects;
    CREATE POLICY "Public can upload pet images" ON storage.objects
        FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'pet-images');

    DROP POLICY IF EXISTS "Users upload community images" ON storage.objects;
    CREATE POLICY "Users upload community images" ON storage.objects
        FOR INSERT TO authenticated WITH CHECK (bucket_id IN ('community-images', 'community'));
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'Storage policies skipped. Add an INSERT policy for bucket pet-images in Dashboard > Storage > Policies.';
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
EXCEPTION
    WHEN duplicate_object OR undefined_object OR insufficient_privilege THEN NULL;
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


-- =============================================================================
-- 8. DONE - refresh the API and show the result (you should see 3 pets)
-- =============================================================================
NOTIFY pgrst, 'reload schema';

SELECT id, pet_name, animal_type, breed, age, location, status
FROM public.pet_listings
ORDER BY created_at DESC;
