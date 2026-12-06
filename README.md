# Smart LPG Gas Leakage and Kitchen Safety System Using ESP32

An educational IoT / OOPS mini-project prototype that monitors LPG gas-level changes using an **ESP32 DevKit V1** and an **MQ-2 gas sensor**, triggers local LED/buzzer alerts, and streams live JSON telemetry over USB serial (`115200` baud) to a browser-based dashboard hosted on **GitHub Pages** via the **Web Serial API**.

> **Important Disclaimer:** This is an educational college mini-project prototype. It is **not** a calibrated gas concentration meter or a certified LPG safety device.
>
> **Current Hardware Testing Status:**
> - MQ-2 power connection: Appears established (5V)
> - Real gas-response test: **Not performed** (approved test gas unavailable)
> - Sensor calibration: **Not performed**

## Repository Structure

```text
smart-lpg-gas-safety/
├── firmware/
│   └── smart_lpg_safety/
│       └── smart_lpg_safety.ino   # ESP32 Arduino firmware (115200 baud JSON + threshold control)
├── dashboard/
│   ├── index.html                 # Static Web Serial dashboard
│   ├── style.css                  # Responsive dark UI styling
│   ├── app.js                     # Web Serial API, Simulation Mode, & Canvas chart
│   └── README.md                  # Dashboard usage notes
├── docs/
│   └── project-documentation.md   # Full college mini-project report & viva guide
└── README.md
```

## System Architecture

`ESP32 (GPIO34 ADC + GPIO5/19/22) -> USB Serial (COM5, 115200 baud) -> Web Serial API -> Browser Dashboard -> GitHub Pages`

## Quick Start

1. **Firmware:** Open `firmware/smart_lpg_safety/smart_lpg_safety.ino` in Arduino IDE, select **DOIT ESP32 DEVKIT V1** and **COM5**, and upload.
2. **Dashboard:** Open the GitHub Pages HTTPS URL (or serve `dashboard/` locally on `http://localhost`) in **Google Chrome** or **Microsoft Edge**.
3. **Connect or Simulate:** Click **Connect ESP32 (COM5)** for live hardware telemetry, or **Start Simulation** to demonstrate `SAFE` and `GAS ALERT` states safely without gas.
