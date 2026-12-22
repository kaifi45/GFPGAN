# Northstar demo app

Northstar is a separate, installable dashboard alongside the GFPGAN Python package. It includes forex charts with an optional live-data connector, a searchable trading-cost guide, a sample marketing campaign table, a daily task workflow, and a browser-based share-link and install prompt.

## Run locally

From the repository root, run the app server:

```bash
python market-app/server.py
```

Then open `http://localhost:8000`. A local HTTP server is required for the installable-app and offline-cache features; opening `index.html` directly from disk will not enable them. To share an install link with other people, host the `market-app` folder on an HTTPS static web host and share that hosted URL.

## Public demo and hosted live-data backend

The GitHub Pages workflow publishes the sample-data demo at [https://kaifi45.github.io/GFPGAN/market-app/](https://kaifi45.github.io/GFPGAN/market-app/) once Pages is enabled for the repository. Pages serves static files only, so that link intentionally shows sample forex data.

For live quotes, deploy the full app using the root `render.yaml` blueprint on Render. Configure `TWELVE_DATA_API_KEY` in the Render service's environment settings; do not add the key to the repository. The Render URL will be your secure, same-origin app/API URL. Deployment requires your own Render account and provider key; the repository cannot create a hosting account or configure your private provider credentials.

## Configure live forex quotes

The app uses Twelve Data's `time_series` API through a small server-side proxy. Obtain an API key from Twelve Data and set it in the server environment; never put the key in `app.js` or any browser-visible file.

```bash
export TWELVE_DATA_API_KEY="your-provider-key"
python market-app/server.py
```

The dashboard refreshes the selected pair once per minute and displays the provider timestamp. The server caches each pair for one minute to reduce API calls. Provider plans, quotas, market coverage, and exchange delays vary; confirm the data license and latency with Twelve Data before production use. Without a configured key, the API returns an explicit not-configured response and the page keeps the quotes and chart clearly labeled as sample data.

## Demo limitations

Campaign, event, and marketing figures are illustrative sample data. Forex quotes become live only when the server is configured with a valid data-provider key; otherwise they remain sample data. The trading-cost guide is general education; actual broker charges vary. No trading, broker, news, economic-calendar, or email integration is included. Checklist and campaign edits are temporary and do not sync or persist. The workspace profile is a visual placeholder; there is no real login, password storage, or user management.

Before using this with real users, implement server-side authentication and role-based access, and configure provider credentials securely in the hosting environment. Never put provider secrets or user passwords in frontend code.
