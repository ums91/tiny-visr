# Tiny VISR local ADS-B receiver bridge

This bridge reads the HTML aircraft table from the local receiver UI and exposes normalized JSON to the Tiny VISR GitHub Pages app. It runs on the same computer that opens Tiny VISR; it does not expose the receiver's private IP address to the internet.

## Requirements

- Node.js 18 or newer
- The computer must be able to open `http://192.168.1.141/ac-list.php`
- Tiny VISR is opened from `https://ums91.github.io/tiny-visr/`

## Start on Windows

1. Install Node.js 18+ if it is not already installed: https://nodejs.org/
2. Download or clone this repository.
3. Open PowerShell in the repository folder.
4. Run:

   ```powershell
   npm install
   npm run start:receiver
   ```

5. Keep this PowerShell window open while using Tiny VISR.

The bridge listens only on `127.0.0.1:8787` and reads `http://192.168.1.141/ac-list.php`.

## Test the bridge

Open:

- Health: http://127.0.0.1:8787/health
- Aircraft JSON: http://127.0.0.1:8787/aircraft

The aircraft response should contain an `ac` array. Rows without latitude or longitude are retained in the response but are not plotted by Tiny VISR. Callsigns beginning with `AXB` are identified as Air India Express.

If the receiver IP changes, set the environment variable before starting the bridge:

```powershell
$env:RECEIVER_URL = "http://NEW-RECEIVER-IP/ac-list.php"
npm run start:receiver
```

## Browser permission

The website is HTTPS and the bridge is on localhost. Current browsers may display a local-network access permission prompt. Allow it for Tiny VISR. If the browser blocks the request, check browser site permissions and confirm that the bridge is still running.

## Data handling

The bridge reads the receiver's existing HTML table; it does not log or persist aircraft data. It listens on loopback only, not on the computer's LAN interface. The website tries this local receiver first and falls back to the existing adsb.lol Worker if the bridge is unavailable.

This is a hobby situational-awareness visualization, not an operational aviation display.
