# K5 website: Editorial Bright (transition page)

A single, static page for k5dogservices.com. No build step: plain HTML, CSS and JavaScript.

## How the pieces fit
| Piece | GitHub repo | Vercel project | Domain | Supabase |
|---|---|---|---|---|
| Portal (Katie's dashboard) | doggiedoula | doggiedoula | portal.k5dogservices.com | iuqbvcrvkxnjvjpadhki |
| Intake forms | doggiedoula | intake project | start.k5dogservices.com | same |
| **Website (this)** | **k5-website (new)** | **k5-website (new)** | **k5dogservices.com + www** | **same** |

One Supabase for everything. The website only *reads* public litter info through one function and *adds* waitlist emails, using the public anon key. A second Supabase would mean copying data between them.

```
website/
  index.html              the page
  vercel.json             caching + security headers
  assets/css/site.css     all styling
  assets/js/config.js     the 3 settings you fill in
  assets/js/site.js       live litters, Instagram strip, waitlist, phone menu
  assets/img/             24 optimized photos + favicon
sql/
  05_website_public_feed.sql   run once in Supabase
```

## 1. Add the files to GitHub
1. GitHub → New repository → `k5-website` (private).
2. **Add file → Upload files**: drag in the *contents* of the `website` folder (index.html, vercel.json, assets/) so index.html sits at the top of the repo.
3. Keep `sql/05_website_public_feed.sql` with the portal's SQL files in doggiedoula (it changes the shared database).
4. Commit to `main`.

Upload rather than paste: the photos are binary files, and pasting long files into the web editor can truncate them.

## 2. Run the database step (Supabase)
1. Supabase → SQL Editor → paste `05_website_public_feed.sql` → Run. It is safe to run twice.
2. It adds a **show_on_website** switch to litters (off by default), a public litter function that shares only dog names, dates, status and photos (no client details), and a waitlist table the site can add to but not read.
3. Turn on the litters you want on the site:
   ```sql
   select id, status, show_on_website from public.litters where coalesce(archived, false) = false;
   update public.litters set show_on_website = true where id = '<litter id>';
   ```
   Optional per litter: `website_note` (e.g. "2 girls left") and `website_photo_url` (a puppy photo).
4. **Check the column names.** The function reads the portal's litter and dog rows flexibly (whelp_date / born_date, dam_id / mother_id, photo_url / profile_photo_url, and so on). If a name or date shows blank on the site, tell me the portal's column name and I'll add it.

## 3. Fill in config.js
Open `website/assets/js/config.js` and set:
- `SUPABASE_ANON_KEY`: Supabase → Project Settings → API → the **anon / publishable** key. Never the service role key.
- `INSTAGRAM_FEED_URL`: from Behold (step 5). Until then, leave it empty and the strip shows built-in photos.

## 4. Create the Vercel project
1. Vercel (same team as the portal) → Add New → Project → import **k5-website**.
2. Framework Preset: **Other**. No build command. Root Directory and output: leave default.
3. Deploy. Check the preview link on desktop and phone.

## 5. Connect Instagram (Behold)
1. Katie's Instagram must be a Business or Creator account.
2. Create a Behold account on the **Starter plan or higher**. The free plan only returns 6 posts and updates once a day, which is too few for tagged spots.
3. Connect @the.doggie.doula, then **Add Feed → JSON**, and set Number of Posts to **50**.
4. In the feed settings, add `k5dogservices.com`, `www.k5dogservices.com` and the Vercel preview domain to the domain whitelist.
5. Paste the feed URL (`https://feeds.behold.so/...`) into `config.js`. Photos and Reels then update on their own; Reels play in a pop-up.

### Hashtags: where Katie's posts land
Katie adds a hashtag to the **caption** (not a comment). The newest post with that tag fills the spot. No tag yet = the built-in photo stays.

| Hashtag | Where it shows |
|---|---|
| `#k5hero` | Big photo at the top |
| `#k5pennee`, `#k5bailee`, `#k5mylee`, `#k5koko` | Photo on that mom's litter card (k5 + her first name) |
| `#k5puppies` | Litter card photo when there's no mom-specific post |
| `#k5adoption` `#k5breeding` `#k5whelping` `#k5training` `#k5care` | Photo on that service strip |
| `#k5girlpennee` `#k5girlbailee` `#k5girlmylee` `#k5girlkoko` | That Golden Girl's portrait |
| `#k5classroom` / `#k5kids` | Classroom visits / In-studio kids sessions card |
| `#k5tips` | Every tagged post fills the Resource Library strip |
| `#k5katie` | Photo in "Meet the Doggie Doula" |
| `#k5hide` | Keeps a post out of "Latest from the pups" (it can still fill a tagged spot) |

Everything else simply appears in "Latest from the pups". The site reads the newest 50 posts, so a tagged spot keeps its photo until 50 newer posts push it out; re-post or re-tag to refresh.

**To add or move a spot:** put `data-ig-tag="yourtag"` on any `<img>` in index.html (or `data-ig-strip="yourtag"` on a strip). List two tags, like `data-ig-tag="k5pennee k5puppies"`, to try the first and fall back to the second.

## 6. Point the domain (when ready to switch off the old site)
1. Vercel project → Settings → Domains → add `k5dogservices.com` and `www.k5dogservices.com`.
2. In GoDaddy DNS, change only the records Vercel lists (usually the `@` A record and the `www` CNAME).
3. **Do not touch the MX, TXT or other email records**, or katie@k5dogservices.com email will stop working.
4. The old WordPress site goes offline once DNS switches, so keep its login until you have checked the new page.

## Placeholders to fill (search for `[` in index.html)
- Canine Care one-line description
- Classroom visits and kids sessions: ages, length and pricing
- Resource Library membership tiers and pricing

## What updates by itself
- **Litters:** whatever is marked `show_on_website` in the portal, grouped as Available to reserve, Coming soon or Planned. Finished litters (completed, sold out, archived) hide themselves. If none are on, visitors see a friendly "new litters are announced here first" note.
- **Instagram:** the newest posts from the Behold feed, plus tagged posts in their spots.
- **Waitlist emails:** saved to `website_waitlist` in Supabase (Table Editor to view or export).

## Tested
Chromium at 1280px desktop and 390px phone: litter cards and filters, hiding finished litters, Instagram strip and pop-up, hashtag placement (mom-specific and fallback tags, untagged spots keep their photo, #k5hide), waitlist submit, phone menu, no sideways scrolling. JavaScript lint (oxlint): 0 errors.
