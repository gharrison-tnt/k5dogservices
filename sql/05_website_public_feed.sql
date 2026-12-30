-- 05_website_public_feed.sql
-- K5 website (k5dogservices.com): public litter feed + Resource Library waitlist.
-- Run once in Supabase > SQL Editor. Safe to re-run.
--
-- What it does
--   1. Adds three optional columns to litters:
--        show_on_website  (off by default, so nothing appears until Katie or Gina turns a litter on)
--        website_note     (optional short line shown under the litter name, e.g. "2 girls left")
--        website_photo_url (optional puppy photo for the card)
--   2. Creates get_public_litters(): returns ONLY public-safe fields for litters marked
--      show_on_website and not archived. No client names, contact details or prices.
--   3. Creates website_waitlist: anyone can add an email; nobody can read the list from the website.
--
-- Column names: the function reads the litter and dog rows as JSON, so it works whether the
-- portal calls a column whelp_date, born_date or date_of_birth (and so on). If a field shows
-- blank on the site, check the portal's column name and add it to the matching coalesce() list.

-- 1. Website columns on litters ---------------------------------------------------------
alter table public.litters add column if not exists show_on_website boolean not null default false;
alter table public.litters add column if not exists website_note text;
alter table public.litters add column if not exists website_photo_url text;

-- 2. Public litter feed ------------------------------------------------------------------
create or replace function public.get_public_litters()
returns table (
  status text,
  dam_name text,
  sire_name text,
  dam_photo_url text,
  sire_photo_url text,
  born_date text,
  expected_date text,
  note text,
  litter_photo_url text
)
language sql
stable
security definer
set search_path = public
as $$
  with l as (
    select to_jsonb(x) as j, x.status::text as status, x.website_note, x.website_photo_url
    from public.litters x
    where x.show_on_website = true
      and coalesce((to_jsonb(x) ->> 'archived')::boolean, false) = false
  )
  select
    l.status,
    coalesce(dj ->> 'call_name', dj ->> 'nickname', dj ->> 'name', l.j ->> 'dam_name'),
    coalesce(sj ->> 'call_name', sj ->> 'nickname', sj ->> 'name', l.j ->> 'sire_name'),
    coalesce(dj ->> 'website_photo_url', dj ->> 'photo_url', dj ->> 'profile_photo_url', dj ->> 'image_url'),
    coalesce(sj ->> 'website_photo_url', sj ->> 'photo_url', sj ->> 'profile_photo_url', sj ->> 'image_url'),
    coalesce(l.j ->> 'whelp_date', l.j ->> 'born_date', l.j ->> 'birth_date', l.j ->> 'date_of_birth', l.j ->> 'dob'),
    coalesce(l.j ->> 'expected_date', l.j ->> 'due_date', l.j ->> 'expected_whelp_date'),
    l.website_note,
    l.website_photo_url
  from l
  left join lateral (
    select to_jsonb(d) as dj from public.dogs d
    where d.id::text = coalesce(l.j ->> 'dam_id', l.j ->> 'mother_id', l.j ->> 'dam')
    limit 1
  ) dam on true
  left join lateral (
    select to_jsonb(s) as sj from public.dogs s
    where s.id::text = coalesce(l.j ->> 'sire_id', l.j ->> 'father_id', l.j ->> 'sire')
    limit 1
  ) sire on true
  order by coalesce(l.j ->> 'whelp_date', l.j ->> 'born_date', l.j ->> 'expected_date', l.j ->> 'created_at') desc nulls last;
$$;

revoke all on function public.get_public_litters() from public;
grant execute on function public.get_public_litters() to anon, authenticated;

-- 3. Resource Library waitlist -----------------------------------------------------------
create table if not exists public.website_waitlist (
  id bigint generated always as identity primary key,
  email text not null,
  interest text not null default 'resource_library',
  source text not null default 'website',
  created_at timestamptz not null default now(),
  constraint website_waitlist_email_format check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 254),
  constraint website_waitlist_interest_len check (length(interest) <= 60),
  constraint website_waitlist_source_len check (length(source) <= 60)
);
create unique index if not exists website_waitlist_email_interest on public.website_waitlist (lower(email), interest);

alter table public.website_waitlist enable row level security;
drop policy if exists "website can add to waitlist" on public.website_waitlist;
create policy "website can add to waitlist" on public.website_waitlist
  for insert to anon, authenticated with check (true);
-- No select/update/delete policies: the list is only readable in the portal / dashboard.
grant insert on public.website_waitlist to anon, authenticated;

-- 4. Turn litters on for the website (edit, then run) -------------------------------------
-- See what you have:
--   select id, status, show_on_website from public.litters where coalesce(archived, false) = false;
-- Show a litter:
--   update public.litters set show_on_website = true where id = '<litter id>';
-- Optional extras:
--   update public.litters set website_note = '2 girls left', website_photo_url = 'https://...' where id = '<litter id>';
