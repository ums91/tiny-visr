# Tiny VISR ADS-B proxy (Cloudflare Worker)

This Worker makes the free adsb.lol JSON endpoint readable by the GitHub Pages browser app. It does not scrape Flightradar24 and requires no API key.

## Deploy

1. Create a free Cloudflare account and open **Workers & Pages**.
2. Create a Worker named `tiny-visr-adsb`.
3. Paste the contents of `worker/adsb-proxy.js` into its editor and deploy.
4. Copy its public URL, for example `https://tiny-visr-adsb.<your-subdomain>.workers.dev`.
5. In GitHub, open **ums91/tiny-visr → Settings → Secrets and variables → Actions → Variables**.
6. Add repository variable `ADSB_PROXY_URL` with the Worker URL (no trailing slash).
7. Re-run the **Deploy Tiny VISR to GitHub Pages** workflow.

Test the Worker by opening:
`https://YOUR-WORKER.workers.dev/aircraft?lat=33.9877778&lon=74.7744444&radius=40`

It should return JSON with an `ac` array. An empty array means no aircraft were returned in that radius at that moment.

## Rate limits and attribution

The anonymous adsb.lol tier currently documents 500 requests/day per IP. Tiny VISR polls every 300 seconds (288 scheduled polls/day per active browser session), not every few seconds. The Worker caches successful responses for 90 seconds. Multiple viewers can increase upstream requests; honour HTTP 429 and Retry-After responses.

ADS-B data is provided by adsb.lol under ODbL 1.0. Keep attribution visible and review the provider's current terms and limits before wider use. Coverage around Srinagar depends on volunteer receiver availability. This is a hobby visualisation, not an operational aviation display.
