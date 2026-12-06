# Smart LPG Gas Leakage Dashboard

Static frontend dashboard for the **Smart LPG Gas Leakage and Kitchen Safety System Using ESP32**.

## Architecture

`ESP32 (115200 baud) -> USB Serial (COM5) -> Web Serial API -> Browser Dashboard -> GitHub Pages`

- **GitHub Pages** serves static HTML, CSS, and JavaScript over HTTPS.
- **Web Serial API** (in Google Chrome or Microsoft Edge) lets the user explicitly grant permission to connect to the ESP32 on `COM5`.
- **Simulation Mode** lets you safely demonstrate `SAFE` and `GAS ALERT` states without real gas.

## Running Locally

Because the Web Serial API requires a secure context (`https://` or `http://localhost`), serve this folder using any local HTTP server (for example `python -m http.server 8000` inside `dashboard/`) and open `http://localhost:8000` in Chrome or Edge.
