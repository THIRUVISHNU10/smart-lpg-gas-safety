# Smart LPG Gas Leakage and Kitchen Safety System Using ESP32

**Course:** College OOPS Mini Project  
**Platform:** ESP32 DevKit V1 (30-pin) + MQ-2 Gas Sensor + Web Serial Dashboard  
**Repository:** `smart-lpg-gas-safety`

---

## 1. Project Title
**Smart LPG Gas Leakage and Kitchen Safety System Using ESP32**

## 2. Abstract
Liquefied Petroleum Gas (LPG) is widely used in domestic kitchens, where undetected gas leaks can lead to fire or explosion hazards. This educational prototype demonstrates an automated gas-level monitoring and alerting system built with an **ESP32 DevKit V1** microcontroller and an **MQ-2** gas sensor. The ESP32 samples the sensor's analog output (scaled safely from 5V to ~1.56V through a 22kΩ / 10kΩ voltage divider), evaluates the reading against a configurable demonstration threshold, drives local visual and audible indicators (Red LED, Green LED, and Buzzer), and streams structured JSON telemetry over USB serial (`115200` baud) to a browser-based dashboard hosted on **GitHub Pages** using the **Web Serial API**. A clearly labelled **Simulation Mode** is also provided for safe classroom demonstrations without releasing gas.

## 3. Problem Statement
Traditional kitchen gas setups lack real-time digital monitoring and remote/desktop telemetry. When a leak occurs, occupants may not notice it immediately, and simple standalone buzzers do not provide live trend visualization or configurable thresholds. There is a need for an affordable, easy-to-demonstrate embedded monitoring prototype that pairs local microcontroller alerts with a clean, accessible real-time web dashboard.

## 4. Objectives
- Read analog sensor values from an MQ-2 gas sensor using the ESP32's 12-bit ADC (`GPIO34`).
- Protect the ESP32 GPIO input (max 3.3V) using a resistive voltage divider (22kΩ + 10kΩ).
- Compare readings against a configurable threshold (default `2000`) to classify `SAFE` vs `GAS ALERT`.
- Control local indicators: Green LED (`GPIO19`) for `SAFE`; Red LED (`GPIO5`) and Buzzer (`GPIO22`) for `GAS ALERT`.
- Stream newline-delimited JSON packets over USB serial (`COM5`, `115200` baud).
- Build a static web dashboard using HTML, CSS, and JavaScript with the **Web Serial API** and host it on **GitHub Pages**.
- Provide a clearly labelled **Simulation Mode** for safe demonstration without real gas.

## 5. Hardware Requirements
| # | Component | Specification / Notes |
|---|---|---|
| 1 | ESP32 DevKit V1 | 30-pin (`ESP32-WROOM-32`, CP2102 USB-to-UART) |
| 2 | MQ-2 Gas Sensor | 5V supply; analog output (`AO`) |
| 3 | Red LED | Alert indicator (with current-limiting resistor) |
| 4 | Green LED | Safe indicator (with current-limiting resistor) |
| 5 | Buzzer | Audible alert indicator |
| 6 | Resistors (LEDs) | Current-limiting resistors for Red and Green LEDs |
| 7 | 22kΩ Resistor | Upper resistor in MQ-2 voltage divider |
| 8 | 10kΩ Resistor | Lower resistor in MQ-2 voltage divider |
| 9 | Breadboard & Jumper Wires | Prototyping interconnections |
| 10 | USB Cable | Data-capable USB cable connecting ESP32 (`COM5`) to PC |

## 6. Software Requirements
- **Arduino IDE / Arduino CLI** with `esp32:esp32` board package (`DOIT ESP32 DEVKIT V1`).
- **Google Chrome or Microsoft Edge** (required for Web Serial API support).
- **Git & GitHub** (source control and **GitHub Pages** static HTTPS hosting).

## 7. System Architecture
```text
ESP32 (GPIO34 ADC + GPIO5/19/22)
   │
   ▼  USB Serial (COM5, 115200 baud, newline-delimited JSON)
Web Serial API (Browser permission prompt)
   │
   ▼
Static Frontend Dashboard (HTML + CSS + JavaScript)
   │
   ▼
GitHub Pages (HTTPS Hosting)
```

### Java vs. JavaScript Architecture Note
- **JavaScript** runs directly inside the web browser, can be hosted as static files on **GitHub Pages**, and accesses the local USB COM port securely via the **Web Serial API** after the user clicks **Connect ESP32** and selects `COM5`.
- **Java** is a compiled general-purpose language (JVM). **GitHub Pages cannot execute a Java backend.** If a pure Java implementation is ever required, it would run as a local desktop application (using a serial library like `jSerialComm`) or a local Java HTTP/WebSocket bridge feeding the frontend.

## 8. Circuit and Wiring Explanation (Provisional)
> **Note:** Physical breadboard wiring must be visually verified before powering the sensor circuit. Never connect a 5V signal directly to an ESP32 GPIO pin (max 3.3V), and do not confuse `VN` (GPIO39, Sensor_VN) with a 5V supply pin.

| Component | ESP32 Pin | Notes |
|---|---|---|
| MQ-2 Analog Output (`AO`) | `GPIO34` (`D34`) | Connected through the 22kΩ / 10kΩ voltage divider |
| Red LED | `GPIO5` (`D5`) | Through a current-limiting resistor to GND |
| Green LED | `GPIO19` (`D19`) | Through a current-limiting resistor to GND |
| Buzzer | `GPIO22` (`D22`) | Positive to `GPIO22`, negative to `GND` |
| Common Ground | `GND` | Shared ground between ESP32, MQ-2, LEDs, buzzer, and divider |

### Voltage Divider Calculation
The MQ-2 outputs up to ~5V on `AO`, whereas the ESP32 ADC pin (`GPIO34`) has a maximum safe input of **3.3V**:
- `MQ-2 AO` → `22kΩ` → `ADC Junction (GPIO34)` → `10kΩ` → `GND`
- Output voltage at `5V` input:
  `V_out = 5V × (10kΩ / (22kΩ + 10kΩ)) = 5V × (10 / 32) ≈ 1.56V`
- `1.56V` is safely below `3.3V`.

## 9. ESP32 Firmware Explanation
Located at `firmware/smart_lpg_safety/smart_lpg_safety.ino`:
- Initializes `Serial` at `115200` baud and sets 12-bit ADC resolution (`0–4095`).
- Configures `GPIO34` as `INPUT` and `GPIO5`, `GPIO19`, `GPIO22` as `OUTPUT`.
- Uses a non-blocking `millis()` timer (`500 ms`) to sample `analogRead(34)`, compare against `gasThreshold` (default `2000`), and update LED/buzzer states.
- Listens for `THRESHOLD:<value>\n` commands (`100–4095`) from the dashboard so the threshold can be adjusted live without reflashing.

## 10. Serial Communication Explanation
Every `500 ms`, the ESP32 emits exactly one valid JSON object per line with no mixed debug text:
```json
{"gasValue":1250,"threshold":2000,"status":"SAFE","redLed":false,"greenLed":true,"buzzer":false,"mode":"HARDWARE"}
```
- **Baud rate:** `115200`
- **Framing:** Newline (`\n`) terminated JSON lines.
- **Resilience:** The dashboard buffers incoming chunks, splits on `\n`, and safely discards any incomplete boot-ROM lines on reset.

## 11. Dashboard Explanation
Located in `dashboard/`:
- **`index.html`:** Semantic layout with header badges, prominent `SAFE` / `GAS ALERT` banner, live metric cards, controls, HTML5 `<canvas>` chart, component status cards, and serial event log.
- **`style.css`:** Responsive dark control-room theme with clear visual contrast between `SAFE` (green), `GAS ALERT` (pulsing red), and `SIMULATION MODE` (amber).
- **`app.js`:** Implements Web Serial connection/disconnection, `THRESHOLD:<value>` transmission, malformed JSON protection, unplug detection, real-time `<canvas>` line chart with dashed threshold line, and **Simulation Mode** (`SAFE` and `GAS ALERT` presets + slider).

## 12. GitHub Pages Hosting Explanation
GitHub Pages serves the static files from the repository over **HTTPS**. HTTPS is required by Chrome and Edge for the **Web Serial API** (`navigator.serial`). A website can never silently access `COM5`—the user must click **Connect ESP32 (COM5)** and explicitly select the port in the browser's permission dialog.

## 13. Working Principle
1. **HARDWARE MODE:** ESP32 reads `GPIO34` every `500 ms`. If `gasValue < threshold`, `SAFE` is active (`Green LED = ON`, `Red LED = OFF`, `Buzzer = OFF`). If `gasValue >= threshold`, `GAS ALERT` is active (`Red LED = ON`, `Buzzer = ON`, `Green LED = OFF`).
2. **SIMULATION MODE:** Software generates demonstration readings around a user-controlled slider so `SAFE` and `GAS ALERT` transitions, threshold updates, and live charting can be demonstrated safely without real gas.

## 14. Testing Results

| Test Suite | Status | Observed Result |
|---|---|---|
| **Test 1: ESP32 Firmware** | **PASSED** | Compiled (`esp32:esp32:esp32doit-devkit-v1`), flashed to `COM5`, verified live JSON output at `115200` baud and live `THRESHOLD:2200` / `THRESHOLD:2000` updates. |
| **Test 2: Web Dashboard (Simulation)** | **PASSED** | Verified locally at `http://localhost:8765`: `SAFE` (reading ~1089 < 2000), `GAS ALERT` (reading ~2664 >= 2000), threshold update to `2800` returning to `SAFE`, live Canvas chart, and zero JS console errors. |
| **Test 3: Web Serial (`COM5`)** | **PENDING USER TEST** | Web Serial API handshake, `115200` baud reader, and disconnect handling implemented; awaiting user selection of `COM5` in Chrome/Edge. |
| **Test 4: Physical MQ-2 Gas Response** | **NOT TESTED** | **NOT TESTED — Real gas-response test not performed because approved test gas is unavailable.** MQ-2 power connection appears established (5V); calibration not performed. |

## 15. Limitations
- **Not a certified safety device:** Thresholds are uncalibrated raw ADC demonstration values (`0–4095`), not PPM concentrations.
- **Physical gas response unverified:** No real LPG/butane test or sensor burn-in calibration has been performed.
- **Browser requirement:** Web Serial API requires Google Chrome or Microsoft Edge over HTTPS (or `localhost`).

## 16. Future Improvements
- Perform controlled MQ-2 preheating/burn-in and PPM calibration curves.
- Add Wi-Fi / MQTT or Telegram/email alert notifications using the ESP32's built-in Wi-Fi.
- Add an automatic exhaust fan relay or solenoid shut-off valve driver in a certified enclosure.

## 17. Conclusion
The **Smart LPG Gas Leakage and Kitchen Safety System Using ESP32** successfully demonstrates end-to-end embedded telemetry: ESP32 firmware with non-blocking JSON serial streaming, live threshold updates, a responsive Web Serial dashboard hosted on GitHub Pages, and a safe Simulation Mode for classroom presentation.
