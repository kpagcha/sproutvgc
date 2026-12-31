# Fewer, larger files for a page's code

Written 2026-12-28. Not agreed to, nothing built. Found while measuring the battle simulator on a simulated phone.

## What was seen

- A page's code comes in 80 to 100 small files, most of them shared pieces under 2 KB: 82 for the battle simulator, 96 for the
  damage calculator and the team builder. The build splits a file wherever two pages share something.
- On a CPU slowed 4 times, a mid-range phone's, opening the simulator or the calculator holds the page 120 to 280 ms as the site starts.
  Asking for the files, one `<link>` each, is 45 to 120 of it. Credits, with few, takes about 70 in all.
- Each file is also a request. How much that costs on the live site isn't known: it was measured over HTTP/1.1, six at a time, and
  GitHub Pages serves HTTP/2.

## The idea

Group the shared pieces into a few larger files in the build (Vite's `codeSplitting` groups, in `vite.config.ts`): what nearly every page
uses in one, what the tools share in another, libraries apart, as they change less.

## To watch

- A page would download some code it doesn't use. Too large a group makes light pages heavier, the ones search leads to.
- A larger file changes more often, so more is downloaded again after each deploy.
- The meta's and tournaments' data, the languages and the simulator's worker stay on their own, on demand.

## First steps

1. Measure the live site as it is: a first visit and one after, on a phone's network, for the home page, a dex entry, the rankings and
   the calculator.
2. Try one group, the pieces under 2 KB that most pages share, and compare the same four pages: size, files, and time until they can be used.
3. Keep it only if no page gets slower.
