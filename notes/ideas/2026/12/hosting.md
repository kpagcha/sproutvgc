# Hosting, a private repo and a domain

Written 2026-12-21. Nothing decided; for when we buy a domain or want the repo private. Related:
`notes/archived/2026/12/accounts.md` (link previews, the domain).

## What happened

On 2026-12-21 the repo was briefly made private. GitHub's free plan serves Pages only from public repos, so Pages was
switched off and the deploy failed ("Get Pages site failed", 404). Made public again, Pages re-enabled. If it's ever
made private again without GitHub Pro, the site goes down the same way.

## Vercel

- **Hosting would move well**: it serves `dist/` and falls back to the app on any path (no `404.html` trick; the
  pre-rendered pages for search are still worth keeping), a function could give `/t/:slug` its own preview tags on
  the site's own address (instead of the Cloudflare Worker), custom domains and HTTPS are easy, and every pull request
  gets a preview.
- **The workflows wouldn't**: they're GitHub Actions, not part of Pages, and keep working with any host. Vercel runs
  short functions and crons, not jobs of hours. Ours check the repo out, regenerate data, commit and open pull requests
  (`gen-data`, tournaments, usage stats, upstream check), run up to 5 hours (the online tournaments' backfill), and
  install tools (`pg_dump`, `age` for the backup). Even Pro ($20 a month per member: crons at any rate, functions of
  minutes, and newer products, Workflow and Sandbox, for long jobs; check their limits and prices) would mean
  rewriting all of it against GitHub's API, paid by usage. So: Actions keeps the workflows whatever hosts the site;
  Vercel would deploy each push, the scheduled deploys calling a deploy hook (about 48 a day at most, within Hobby).
- **Hobby is non-commercial only**: premium features would mean Pro.
- **Cloudflare Pages may fit better** if we move: commercial use allowed for free, unlimited bandwidth, and the Workers
  the link previews plan on. Moving changes the deploy step and the site's address, so only with a domain, the
  `github.io` address redirecting to it.

## A private repo: GitHub Pro

GitHub Pro ($4 a month) serves Pages from a private repo and gives 3,000 Actions minutes a month for private repos
(public repos: free and unlimited). Our usage, measured over the two weeks before 2026-12-21:

| Workflow           | Runs | Minutes   |
| ------------------ | ---- | --------- |
| Deploy             | 104  | 271       |
| Online tournaments | 27   | 186       |
| Upstream check     | 27   | 48        |
| Usage stats        | 4    | 26        |
| Tournaments        | 2    | 13        |
| **All**            |      | **≈ 545** |

About 1,200 minutes a month, plus about 60 for the backup and keep-alive; billed per job rounded up to the minute, so
say 1,300 to 1,500. About half of Pro's 3,000.

- **Risk: the online tournaments' backfill** can run up to 300 minutes (`--online-budget`); its runs average about 7
  now, but a few long ones in a month would eat the margin. Lower the budget if we go private.
- **Risk: minutes run out, every workflow stops** until the month resets, the backup included. Set a small spending
  limit in billing rather than lose backups.
- **Is private worth it?** Nothing secret is in the repo: `.env`'s keys are public by design, the database password
  is a GitHub secret, the backups are encrypted. Private only keeps the code from being copied. Public is free and
  unlimited.

## The domain

Any registrar works with GitHub Pages (a `CNAME`, and the DNS records GitHub asks for). **Cloudflare Registrar** is
the pick: at cost, no markup on renewals, and the link previews already plan on Cloudflare's DNS and a Worker, so the
domain lives where they do. Porkbun or Namecheap are fine too. Vercel's registrar only if we host on Vercel.

What follows a domain: `notes/archived/2026/12/accounts.md`, Link previews, Moving to a domain later (share links, OAuth
redirect URLs, `seoPages`' URLs and the sitemap, a redirect from `kpagcha.github.io/sproutvgc`), and email sign-in.

## All the options

Considered so far, and others that could work. Prices and limits as we know them in December 2026; check before
choosing.

### Hosting the site

| Option                                             | Cost                          | Good                                                                                   | Catch                                                                                  |
| -------------------------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **GitHub Pages** (now)                             | Free (public repo)            | Nothing to change; deploys from Actions                                                | No server code: link previews need a Worker on another address; private repo needs Pro |
| **GitHub Pages behind Cloudflare** (with a domain) | Domain only                   | Keeps Pages; a Worker route catches `/t/*` on the site's own address                   | DNS through Cloudflare's proxy (SSL mode "Full")                                       |
| **Cloudflare Pages**                               | Free                          | Commercial use, unlimited bandwidth, Workers built in, SPA fallback                    | New deploy step and address; Pages Functions' free quota (100k requests a day)         |
| **Vercel** Hobby / Pro                             | Free / $20 a month per member | Easiest custom domain, functions for previews, PR previews                             | Hobby non-commercial; doesn't replace the workflows                                    |
| **Netlify**                                        | Free tier, then paid          | Like Vercel: functions, redirects, PR previews                                         | Usage-based limits on the free tier; same as Vercel for the workflows                  |
| **A VPS** (Hetzner, about €4 a month)              | €4+ a month                   | Runs anything: the site, the workflows, the backups, even Postgres instead of Supabase | We patch, secure and back it up ourselves                                              |

### Running the workflows

| Option                                       | Cost                               | Good                               | Catch                                                                                  |
| -------------------------------------------- | ---------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------- |
| **GitHub Actions, public repo** (now)        | Free, unlimited                    | Everything works as is             | The code is public                                                                     |
| **GitHub Actions, private repo, GitHub Pro** | $4 a month                         | Same workflows; Pages from private | 3,000 minutes a month; about half used (see above)                                     |
| **Actions with a self-hosted runner**        | A machine that's on                | Unlimited minutes, private or not  | Our own machine or a VPS must stay up; a private repo still needs Pro for Pages        |
| **Vercel crons, Workflow, Sandbox**          | Pro + usage                        | Next to a Vercel-hosted site       | Everything rewritten against GitHub's API; metered                                     |
| **Cloudflare Workers cron triggers**         | Free / $5 a month                  | Cheap, next to the Worker          | Short jobs only (seconds to minutes); no repo, no tools: only the keep-alive would fit |
| **GitLab CI**                                | 400 free minutes a month (private) | A full CI like Actions             | Moving the repo, or mirroring it; fewer free minutes than GitHub Pro                   |

### Keeping the code private without paying

- **Split the repo**: the site public, a private repo for what's worth hiding, if anything ever is. Little in ours is.
- **Public as now**: nothing secret is in it (see above).

### The domain

| Registrar                           | Good                                                              | Catch                                              |
| ----------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------- |
| **Cloudflare Registrar** (the pick) | At cost, no markup on renewals; DNS and Workers in the same place | DNS must be Cloudflare's; not every extension sold |
| **Porkbun**                         | Cheap, simple, free WHOIS privacy                                 | DNS elsewhere if we want Cloudflare's proxy        |
| **Namecheap**                       | Popular, cheap first year                                         | Renewals cost more                                 |
| **Vercel**                          | One click if hosted there                                         | Marked up; only worth it on Vercel                 |

## Leaning

GitHub Pages and Actions, public, as now: free, no limits. With a domain, bought at Cloudflare, the site served by
GitHub Pages through Cloudflare's proxy, a Worker for `/t/*`. GitHub Pro only if the code must be private.
