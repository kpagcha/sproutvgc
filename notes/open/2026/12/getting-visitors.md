# Getting visitors

Written 2026-12-28. Nothing done yet. Related: `notes/ideas/2026/12/hosting.md` (the domain).

## Where it stands

Umami counts correctly, but the only visits it shows are ours and our friends'. Nobody else is finding the site.

Checked on 2026-12-28:

- **The address isn't the cause.** `kpagcha.github.io/sproutvgc/` can be indexed like any other. The pages checked
  (home, damage calculator, Pokémon rankings) return a 200, each with its own title, description, canonical URL and
  structured data (`scripts/seoPages.ts`).
- **The sitemap is live**, with 3,156 pages: `https://kpagcha.github.io/sproutvgc/sitemap.xml`.
- **No sign of Google Search Console**: no verification tag in the live page or the repo, no verification file in
  `public/`.
- **No `robots.txt`.** One under `/sproutvgc/` wouldn't count: crawlers read it only at the root of
  `kpagcha.github.io`, which this repo doesn't serve. So nothing tells crawlers about the sitemap.
- **The GitHub repo** has no stars, description or topics, and had 4 unique visitors in two weeks.

## Likely reasons, biggest first

Our reading, not confirmed; Search Console would tell for the first and the last.

1. Google may barely know the site exists.
2. Few or no sites link to it.
3. It's new (first commit 2026-09-30, search pages 2026-10-11), among Smogon, Showdown, Pikalytics and Limitless.
4. The pages' bodies are empty until JavaScript runs: only the `<head>` is written at build time. Google can render
   them, often later; many other crawlers don't.

## To do

- [ ] Search `site:kpagcha.github.io/sproutvgc` on Google, and write here about how many results it gives. None or a
      handful: not indexed. Hundreds: indexed, but ranking low.
- [ ] Look at Umami's referrers for anything from Google, Reddit or Discord (some apps hide it, and count as direct).
- [ ] Search Console (the owner): add `https://kpagcha.github.io/sproutvgc/` as a "URL prefix" property, and take the
      verification tag.
- [ ] Add the tag to `index.html`, on `main`, and deploy. Then verify, and submit `sitemap.xml`.
- [ ] Import the property into Bing Webmaster Tools.
- [ ] Give the GitHub repo a description and topics.
- [ ] Decide on a domain, before promoting the site widely: moving later means redirects and earning links again. It
      wouldn't bring visits by itself.
- [ ] Write real content into the main pages at build time (text and links in the body, not only the `<head>`), so
      crawlers see it without JavaScript. How is still to be worked out; start with the rankings and the Pokémon pages.
- [ ] Post it where VGC players are: r/VGC, r/stunfisk, Discord servers, X. Check each one's rules on
      self-promotion. Lead with one thing the others lack (the damage solver, the tournament data), not "a new dex".

## Order

Search Console first, as indexing takes weeks and doesn't depend on anything else. The wide post is best kept for after
the redesign ships, with the domain decided. The first visitors will more likely come from posts than from search.
