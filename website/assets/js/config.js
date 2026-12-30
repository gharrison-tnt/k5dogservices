/* K5 website settings. Safe to commit: these keys are meant to be public.
   Fill in the three values below, then commit. Nothing else needs editing. */
window.K5_CONFIG = {
  // Supabase > Project Settings > API: Project URL
  SUPABASE_URL: 'https://iuqbvcrvkxnjvjpadhki.supabase.co',

  // Supabase > Project Settings > API: the anon / publishable key (NOT the service role key)
  SUPABASE_ANON_KEY: 'sb_publishable_NChnj0KMZrOnA1QfVo5U9Q_vTwzDZzf',

  // Behold > your JSON feed > Feed URL, e.g. https://feeds.behold.so/XXXXXXXX
  // Leave empty to show the built-in photo strip until Instagram is connected.
  INSTAGRAM_FEED_URL: 'https://feeds.behold.so/VyrEjzJyK3xU0t3N9rn9',

  // How many posts the "Latest from the pups" strip shows (the feed itself should fetch 50, see README)
  INSTAGRAM_POST_COUNT: 10,

  // Posts with this hashtag still feed their tagged spots but stay out of "Latest from the pups"
  INSTAGRAM_HIDE_TAG: 'k5hide',

  // Show sample litters when the portal returns none (use only for previews, keep false in production)
  SHOW_SAMPLE_LITTERS: false
};
