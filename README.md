# Prerendered pages: one inline Flight script per React write since Next.js 16.5

Created from the official [`reproduction-template`](https://github.com/vercel/next.js/tree/canary/examples/reproduction-template).

A prerendered App Router page carries its RSC (Flight) payload as inline
`<script>self.__next_f.push([1,"…"])</script>` tags. Since 16.5 the prerendered HTML contains one
such script per write React makes to the Flight stream (about 4–5 KB each) instead of one per
~64–77 KB of payload — about 17× more inline scripts for the same payload. The same tree rendered
per request (`force-dynamic`) is emitted as a single script on every version.

## What was added to the template

- `app/big-table.tsx` — a large tree of Server Components (a generated table, 10,000 rows by
  default; set `ROWS` to change it) plus one small Client Component (`app/counter.tsx`).
- `app/static-page/page.tsx` — renders it as a prerendered (static) route.
- `app/dynamic-page/page.tsx` — the same tree with `export const dynamic = 'force-dynamic'`.
- `scripts/count-inline-flight.mjs` and the `count` npm script — starts `next start`, fetches both
  routes and counts the inline `self.__next_f.push([1,"…"])` scripts and their payload size.

## Steps

```bash
npm install
npm run build
npm run count        # PORT=3001 npm run count to use another port
```

To test another version: `npm install next@16.5.1 --save-exact` (or `next@16.4.6`), then build and
count again.

## Results

Inline flight scripts in the response (payload 7,925 KB in every case):

| next | `/static-page` (prerendered) | median script payload (chars) | `/dynamic-page` (`force-dynamic`) |
| --- | ---: | ---: | ---: |
| 16.4.6 | 106 | 76,968 | 1 |
| 16.5.0-canary.26 | 106 | 76,968 | 1 |
| 16.5.0-canary.27 | 1,772 | 4,769 | 1 |
| 16.5.1 | 1,772 | 4,769 | 1 |
| 16.6.0-canary.8 | 1,772 | 4,769 | 1 |

First affected canary: `16.5.0-canary.27`, whose release notes include vercel/next.js#100142; `16.5.0-canary.26` is unaffected.

The count grows linearly with the payload: with `ROWS=100` (81 KB) the prerendered page has
1 script on 16.4.6 and 22 on 16.5.1. `next build --webpack` gives the same counts as Turbopack.

Measured with Node.js 24.23.0, react / react-dom 19.3.1.

## Measured on real phones

The repro was built three times (16.4.6, 16.5.1 and 16.6.0-canary.8), served with `next start`, and loaded on two Android phones in Chrome 158 over USB (`adb reverse`, the same brotli-compressing proxy for every build).

- **Runs:** every run is a fresh load with the cache disabled. Builds are interleaved, with the order rotated on each run, and metrics are read through the Chrome DevTools Protocol.
- **Taps:** on the Galaxy they are real `adb shell input tap` events. On the Redmi they are DevTools touch events, because MIUI blocks `adb` input injection without a SIM.
- **Redmi preconditions:** a run started only on a fresh tab, with ≥ 2 GB free RAM, CPU cores at full clock and under 50 °C, and an idle host.

Medians, with min–max in brackets.

**`/static-page` (prerendered, ≈7.9 MB RSC payload)**

| | 16.4.6 | 16.5.1 | 16.6.0-canary.8 |
|---|---|---|---|
| inline `self.__next_f.push` scripts | 106 | 1,772 | 1,772 |
| **Galaxy S25 Ultra** (Snapdragon 8 Elite), n = 6 | | | |
| DOMContentLoaded | 754 ms (689–823) | 817 ms (737–859) | 758 ms (729–803) |
| counter hydrated (React `onClick` attached) | 884 ms (843–999) | 911 ms (865–1,005) | 905 ms (777–983) |
| Total Blocking Time | 141 ms | 142 ms | 143 ms |
| INP, tap ≈ 0.5 s after load | 524 ms (352–752) | 728 ms (640–784) | 720 ms (360–880) |
| INP, tap after the page settled | 184 ms | 184 ms | 184 ms |
| **Redmi Note 10 Pro** (Snapdragon 732G), n = 8 | | | |
| DOMContentLoaded | 3,002 ms (2,895–3,131) | 3,231 ms (3,075–3,345) | 3,276 ms (3,019–3,338) |
| counter hydrated (React `onClick` attached) | 3,565 ms (3,456–3,681) | 3,797 ms (3,657–3,928) | 3,844 ms (3,624–3,917) |
| Total Blocking Time | 557 ms | 539 ms | 542 ms |
| INP, tap ≈ 0.7–0.85 s after load | 1,788 ms (1,600–2,120) | 1,892 ms (1,720–2,000) | 1,932 ms (1,584–2,112) |
| INP, tap after the page settled | 840 ms | 836 ms | 840 ms |

**Same version, same payload: one inline script vs. many** (16.5.1, `/dynamic-page` vs. `/static-page`)

| | `/static-page` (1,772 scripts) | `/dynamic-page` (1 script) |
|---|---|---|
| Galaxy S25 Ultra: DOMContentLoaded / hydrated (n = 6 / 4) | 817 / 911 ms | 725 / 824 ms |
| Redmi Note 10 Pro: DOMContentLoaded / hydrated (n = 8 / 4) | 3,231 / 3,797 ms | 2,882 / 3,403 ms (−11% / −10%) |

What this shows:

- **Galaxy S25 Ultra:** no difference beyond run-to-run variation between 16.4.6 and 16.5.x.
- **Redmi Note 10 Pro:** DOMContentLoaded and hydration are 7–9% later on 16.5.x. The ranges only just touch, so this is consistent but not decisive across versions.
- **On the Redmi, on 16.5.1 alone**, the same payload delivered as one script (the dynamic route) loads and hydrates 10–11% sooner than as 1,772 scripts, beyond run-to-run variation. That isolates the cost of the script count itself. On the Galaxy the same comparison stays within run-to-run variation.
- **Unchanged on every build:** Total Blocking Time and taps after the page settled.
- **Third-party scripts can amplify it a lot.** On the same Redmi, a larger production page (≈12 MB payload, 4,187 inline scripts on 16.5.x) that also runs a tag manager reached DOMContentLoaded about 4 s later on 16.5.x than on 16.4.6. The medians were 6.2 s vs 2.2 s (n = 6), while first paint, hydration and tap responses were unchanged. With the tag manager blocked, the same page measured 2.3 s vs 1.8 s (n = 4, ranges overlap), so the tag manager accounts for most of that delay. Our working explanation is that it does work for each inline script as the page is parsed; we haven't identified which tag does it. That case is not part of this repro.
