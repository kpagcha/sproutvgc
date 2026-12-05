// Official events whose regulation the sources don't give and their date gets wrong, by hand, by their number on the
// standings site (the one in its address, standings.limitlessvgc.com/<number>/standings): the regulation they're played on.
// Only for events limitlessvgc.com hasn't filed under a regulation (one live, or over but not filed yet: its list of
// those to come has none, and the standings site never says), dated otherwise into the regulation in force; once filed,
// its own regulation is taken. An event played on the previous regulation right after a change is the usual case.
export const OFFICIAL_OVERRIDES: Readonly<Record<number, string>> = {
  // Regional Las Vegas 2026 (Limitless VGC's 452), on M-C four days after M-D started.
  48: 'M-C',
}
