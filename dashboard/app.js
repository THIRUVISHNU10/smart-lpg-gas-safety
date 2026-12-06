(() => {
  "use strict";

  const BAUD_RATE = 115200;
  const MAX_POINTS = 40;
  const SIM_INTERVAL_MS = 500;
  const ADC_MAX = 4095;

  // DOM elements
  const connectionBadge = document.getElementById("connectionBadge");
  const connectionText = document.getElementById("connectionText");
  const modeBadge = document.getElementById("modeBadge");
  const modeText = document.getElementById("modeText");
  const browserNotice = document.getElementById("browserNotice");

  const alertBanner = document.getElementById("alertBanner");
  const alertIcon = document.getElementById("alertIcon");
  const alertTitle = document.getElementById("alertTitle");
  const alertMessage = document.getElementById("alertMessage");
  const bannerReading = document.getElementById("bannerReading");
  const bannerThreshold = document.getElementById("bannerThreshold");

  const dataSourceTag = document.getElementById("dataSourceTag");
  const gasValueDisplay = document.getElementById("gasValueDisplay");
  const thresholdDisplay = document.getElementById("thresholdDisplay");
  const statusDisplay = document.getElementById("statusDisplay");
  const lastUpdateDisplay = document.getElementById("lastUpdateDisplay");

  const connectBtn = document.getElementById("connectBtn");
  const disconnectBtn = document.getElementById("disconnectBtn");
  const thresholdSlider = document.getElementById("thresholdSlider");
  const thresholdInput = document.getElementById("thresholdInput");
  const applyThresholdBtn = document.getElementById("applyThresholdBtn");

  const startSimBtn = document.getElementById("startSimBtn");
  const stopSimBtn = document.getElementById("stopSimBtn");
  const simStateLabel = document.getElementById("simStateLabel");
  const simGasSlider = document.getElementById("simGasSlider");
  const simGasReadout = document.getElementById("simGasReadout");
  const simSafePreset = document.getElementById("simSafePreset");
  const simAlertPreset = document.getElementById("simAlertPreset");

  const redLedDot = document.getElementById("redLedDot");
  const redLedState = document.getElementById("redLedState");
  const greenLedDot = document.getElementById("greenLedDot");
  const greenLedState = document.getElementById("greenLedState");
  const buzzerDot = document.getElementById("buzzerDot");
  const buzzerState = document.getElementById("buzzerState");
  const espDot = document.getElementById("espDot");
  const espState = document.getElementById("espState");

  const logBox = document.getElementById("logBox");
  const clearLogBtn = document.getElementById("clearLogBtn");
  const canvas = document.getElementById("gasChart");
  const ctx = canvas.getContext("2d");

  // Application state
  let port = null;
  let reader = null;
  let readableStreamClosed = null;
  let keepReading = false;
  let isConnected = false;

  let simTimer = null;
  let isSimulating = false;
  let currentThreshold = 2000;
  let history = [];
  let badJsonCount = 0;

  function logEvent(message, level = "info") {
    const time = new Date().toLocaleTimeString();
    const entry = document.createElement("div");
    entry.className = `log-entry ${level}`;
    entry.textContent = `[${time}] ${message}`;
    logBox.appendChild(entry);
    while (logBox.children.length > 80) {
      logBox.removeChild(logBox.firstChild);
    }
    logBox.scrollTop = logBox.scrollHeight;
  }

  function setConnectionUI(state) {
    connectionBadge.setAttribute("data-state", state);
    if (state === "connected") {
      connectionText.textContent = "ESP32: CONNECTED";
      espState.textContent = "CONNECTED (115200 baud)";
      espDot.className = "comp-dot on-green";
      connectBtn.disabled = true;
      disconnectBtn.disabled = false;
    } else if (state === "waiting") {
      connectionText.textContent = "ESP32: WAITING FOR DATA";
      espState.textContent = "PORT OPEN — WAITING";
      espDot.className = "comp-dot on-amber";
      connectBtn.disabled = true;
      disconnectBtn.disabled = false;
    } else {
      connectionText.textContent = "ESP32: DISCONNECTED";
      espState.textContent = "DISCONNECTED";
      espDot.className = "comp-dot off";
      connectBtn.disabled = false;
      disconnectBtn.disabled = true;
    }
  }

  function setModeUI(mode) {
    const normalized = mode === "simulation" ? "simulation" : "hardware";
    modeBadge.setAttribute("data-mode", normalized);
    if (normalized === "simulation") {
      modeText.textContent = "MODE: SIMULATION MODE";
      dataSourceTag.textContent = "SOURCE: SIMULATION";
    } else {
      modeText.textContent = "MODE: HARDWARE MODE";
      dataSourceTag.textContent = "SOURCE: HARDWARE";
    }
  }

  function updateOutputsUI(redOn, greenOn, buzzerOn) {
    redLedState.textContent = redOn ? "ON" : "OFF";
    redLedDot.className = redOn ? "comp-dot on-red" : "comp-dot off";

    greenLedState.textContent = greenOn ? "ON" : "OFF";
    greenLedDot.className = greenOn ? "comp-dot on-green" : "comp-dot off";

    buzzerState.textContent = buzzerOn ? "ON" : "OFF";
    buzzerDot.className = buzzerOn ? "comp-dot on-amber" : "comp-dot off";
  }

  function applyTelemetryPacket(packet) {
    const gasValue = Number(packet.gasValue);
    const threshold = Number(packet.threshold);
    if (!Number.isFinite(gasValue) || !Number.isFinite(threshold)) {
      return false;
    }

    const isAlert = gasValue >= threshold || packet.status === "GAS ALERT";
    const statusText = isAlert ? "GAS ALERT" : "SAFE";
    const redOn = Boolean(packet.redLed);
    const greenOn = Boolean(packet.greenLed);
    const buzzerOn = Boolean(packet.buzzer);
    const mode = packet.mode === "SIMULATION" ? "simulation" : "hardware";

    setModeUI(mode);

    gasValueDisplay.textContent = String(Math.round(gasValue));
    thresholdDisplay.textContent = String(Math.round(threshold));
    statusDisplay.textContent = statusText;
    statusDisplay.style.color = isAlert ? "#fca5a5" : "#6ee7b7";
    lastUpdateDisplay.textContent = `Last update: ${new Date().toLocaleTimeString()}`;

    bannerReading.textContent = String(Math.round(gasValue));
    bannerThreshold.textContent = String(Math.round(threshold));

    if (isAlert) {
      alertBanner.className = "alert-banner alert";
      alertIcon.textContent = "ALERT";
      alertTitle.textContent = "GAS ALERT — Threshold Exceeded";
      alertMessage.textContent =
        `Reading (${Math.round(gasValue)}) >= Threshold (${Math.round(threshold)}). ` +
        `Red LED command: ${redOn ? "ON" : "OFF"} | Buzzer command: ${buzzerOn ? "ON" : "OFF"}.`;
    } else {
      alertBanner.className = "alert-banner safe";
      alertIcon.textContent = "OK";
      alertTitle.textContent = "SAFE — Normal Monitoring";
      alertMessage.textContent =
        `Reading (${Math.round(gasValue)}) is below Threshold (${Math.round(threshold)}). ` +
        `Green LED command: ${greenOn ? "ON" : "OFF"}.`;
    }

    updateOutputsUI(redOn, greenOn, buzzerOn);

    history.push({
      value: gasValue,
      threshold: threshold,
      time: new Date().toLocaleTimeString([], { hour12: false, minute: "2-digit", second: "2-digit" })
    });
    if (history.length > MAX_POINTS) {
      history.shift();
    }
    drawChart();
    return true;
  }

  function drawChart() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = 270;

    if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
      canvas.width = width * dpr;
      canvas.height = height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padLeft = 56;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 34;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    // Grid & Y-axis labels
    ctx.strokeStyle = "#1e293b";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Segoe UI, sans-serif";
    ctx.lineWidth = 1;

    const yTicks = [0, 1024, 2048, 3072, 4095];
    yTicks.forEach((tick) => {
      const y = padTop + plotH - (tick / ADC_MAX) * plotH;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(String(tick), padLeft - 8, y);
    });

    // Axes lines
    ctx.strokeStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop);
    ctx.lineTo(padLeft, padTop + plotH);
    ctx.lineTo(padLeft + plotW, padTop + plotH);
    ctx.stroke();

    // Axis titles
    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Recent Samples (500 ms interval)", padLeft + plotW / 2, height - 10);

    // Threshold line
    const activeThreshold = history.length > 0 ? history[history.length - 1].threshold : currentThreshold;
    const threshY = padTop + plotH - (Math.min(ADC_MAX, Math.max(0, activeThreshold)) / ADC_MAX) * plotH;
    ctx.save();
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(padLeft, threshY);
    ctx.lineTo(padLeft + plotW, threshY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#fca5a5";
    ctx.textAlign = "left";
    ctx.fillText(`Threshold: ${activeThreshold}`, padLeft + 6, Math.max(padTop + 10, threshY - 8));

    if (history.length === 0) {
      ctx.fillStyle = "#64748b";
      ctx.textAlign = "center";
      ctx.font = "13px Segoe UI, sans-serif";
      ctx.fillText("Connect ESP32 or Start Simulation to view live readings", padLeft + plotW / 2, padTop + plotH / 2);
      ctx.restore();
      return;
    }

    // Plot gas reading line
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.4;
    ctx.beginPath();

    history.forEach((pt, idx) => {
      const x =
        history.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (MAX_POINTS - 1)) * plotW;
      const clamped = Math.min(ADC_MAX, Math.max(0, pt.value));
      const y = padTop + plotH - (clamped / ADC_MAX) * plotH;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Latest point marker
    const lastPt = history[history.length - 1];
    const lastX =
      history.length === 1
        ? padLeft + plotW / 2
        : padLeft + ((history.length - 1) / (MAX_POINTS - 1)) * plotW;
    const lastY = padTop + plotH - (Math.min(ADC_MAX, Math.max(0, lastPt.value)) / ADC_MAX) * plotH;

    ctx.fillStyle = lastPt.value >= lastPt.threshold ? "#ef4444" : "#10b981";
    ctx.beginPath();
    ctx.arc(lastX, lastY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  async function sendSerialCommand(commandText) {
    if (!port || !port.writable) {
      return false;
    }
    const writer = port.writable.getWriter();
    try {
      const encoded = new TextEncoder().encode(`${commandText}\n`);
      await writer.write(encoded);
      return true;
    } catch (err) {
      logEvent(`Failed to send command to ESP32: ${err.message}`, "error");
      return false;
    } finally {
      writer.releaseLock();
    }
  }

  async function readSerialLoop() {
    const decoder = new TextDecoderStream();
    readableStreamClosed = port.readable.pipeTo(decoder.writable);
    const inputStream = decoder.readable;
    reader = inputStream.getReader();

    let buffer = "";
    try {
      while (keepReading) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!value) continue;

        buffer += value;
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;

          try {
            const parsed = JSON.parse(line);
            const valid = applyTelemetryPacket(parsed);
            if (valid && !isConnected) {
              isConnected = true;
              setConnectionUI("connected");
              logEvent("Verified live JSON telemetry from ESP32.", "ok");
            }
          } catch (_jsonErr) {
            badJsonCount += 1;
            if (badJsonCount <= 5 || badJsonCount % 10 === 0) {
              logEvent(`Ignored malformed serial line (${badJsonCount}): ${line}`, "warn");
            }
          }
        }
      }
    } catch (err) {
      if (keepReading) {
        logEvent(`Serial read interrupted: ${err.message}`, "error");
      }
    } finally {
      try {
        reader.releaseLock();
      } catch (_) {}
      reader = null;
    }
  }

  async function connectESP32() {
    if (!("serial" in navigator)) {
      logEvent("Web Serial API is not supported in this browser. Use Chrome or Edge.", "error");
      return;
    }

    if (isSimulating) {
      stopSimulation();
    }

    try {
      logEvent("Requesting serial port permission (select COM5)...");
      port = await navigator.serial.requestPort();
      await port.open({ baudRate: BAUD_RATE });

      keepReading = true;
      isConnected = false;
      badJsonCount = 0;
      history = [];
      setModeUI("hardware");
      setConnectionUI("waiting");
      logEvent(`Opened serial port at ${BAUD_RATE} baud. Waiting for ESP32 JSON stream...`, "ok");

      // Sync current dashboard threshold to ESP32
      await sendSerialCommand(`THRESHOLD:${currentThreshold}`);

      readSerialLoop();
    } catch (err) {
      logEvent(`Connection failed: ${err.message}`, "error");
      await disconnectESP32();
    }
  }

  async function disconnectESP32() {
    keepReading = false;
    isConnected = false;

    if (reader) {
      try {
        await reader.cancel();
      } catch (_) {}
    }
    if (readableStreamClosed) {
      try {
        await readableStreamClosed.catch(() => {});
      } catch (_) {}
      readableStreamClosed = null;
    }
    if (port) {
      try {
        await port.close();
      } catch (_) {}
      port = null;
    }

    setConnectionUI("disconnected");
    logEvent("ESP32 serial connection closed.", "warn");
  }

  async function startSimulation() {
    isSimulating = true;
    setModeUI("simulation");
    simStateLabel.textContent = "RUNNING";
    simStateLabel.style.background = "rgba(245, 158, 11, 0.25)";
    simStateLabel.style.color = "#fde68a";
    startSimBtn.disabled = true;
    stopSimBtn.disabled = false;

    if (port && port.writable) {
      const simVal = Number(simGasSlider.value);
      await sendSerialCommand(`SIM:${simVal}`);
      logEvent(
        `ESP32 Simulation Mode started (SIM:${simVal}). Adjust slider to control physical LEDs and buzzer.`,
        "warn"
      );
      return;
    }

    history = [];
    logEvent("Browser Simulation Mode started (ESP32 not connected).", "warn");

    const emitSimulatedSample = () => {
      if (!isSimulating) return;
      const base = Number(simGasSlider.value);
      const jitter = Math.round((Math.random() - 0.5) * 30);
      const simValue = Math.max(0, Math.min(ADC_MAX, base + jitter));
      const isAlert = simValue >= currentThreshold;

      applyTelemetryPacket({
        gasValue: simValue,
        threshold: currentThreshold,
        status: isAlert ? "GAS ALERT" : "SAFE",
        redLed: isAlert,
        greenLed: !isAlert,
        buzzer: isAlert,
        mode: "SIMULATION"
      });
    };

    emitSimulatedSample();
    simTimer = setInterval(emitSimulatedSample, SIM_INTERVAL_MS);
  }

  async function stopSimulation() {
    isSimulating = false;
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    simStateLabel.textContent = "STOPPED";
    simStateLabel.style.background = "#334155";
    simStateLabel.style.color = "#f1f5f9";
    startSimBtn.disabled = false;
    stopSimBtn.disabled = true;

    if (port && port.writable) {
      await sendSerialCommand("SIM:OFF");
      setModeUI("hardware");
      logEvent("ESP32 returned to HARDWARE MODE (SIM:OFF).");
      return;
    }

    if (!isConnected) {
      setModeUI("hardware");
    }
    logEvent("Simulation Mode stopped.");
  }

  async function applyThreshold() {
    const parsed = parseInt(thresholdInput.value, 10);
    if (!Number.isFinite(parsed) || parsed < 100 || parsed > ADC_MAX) {
      logEvent("Threshold must be a number between 100 and 4095.", "error");
      thresholdInput.value = String(currentThreshold);
      thresholdSlider.value = String(currentThreshold);
      return;
    }

    currentThreshold = parsed;
    thresholdSlider.value = String(parsed);
    thresholdDisplay.textContent = String(parsed);
    bannerThreshold.textContent = String(parsed);
    logEvent(`Threshold updated to ${currentThreshold}.`, "ok");

    if (port && port.writable) {
      const sent = await sendSerialCommand(`THRESHOLD:${currentThreshold}`);
      if (sent) {
        logEvent(`Sent THRESHOLD:${currentThreshold} to ESP32.`, "ok");
      }
    }
    drawChart();
  }

  // Event listeners
  connectBtn.addEventListener("click", connectESP32);
  disconnectBtn.addEventListener("click", disconnectESP32);

  thresholdSlider.addEventListener("input", () => {
    thresholdInput.value = thresholdSlider.value;
  });
  applyThresholdBtn.addEventListener("click", applyThreshold);

  startSimBtn.addEventListener("click", startSimulation);
  stopSimBtn.addEventListener("click", stopSimulation);

  async function pushSimulatedLevel(val) {
    simGasReadout.textContent = String(val);
    if (isSimulating && port && port.writable) {
      await sendSerialCommand(`SIM:${val}`);
    }
  }

  simGasSlider.addEventListener("change", () => {
    pushSimulatedLevel(simGasSlider.value);
  });
  simGasSlider.addEventListener("input", () => {
    simGasReadout.textContent = simGasSlider.value;
  });
  simSafePreset.addEventListener("click", () => {
    simGasSlider.value = "1100";
    pushSimulatedLevel("1100");
  });
  simAlertPreset.addEventListener("click", () => {
    simGasSlider.value = "2650";
    pushSimulatedLevel("2650");
  });

  clearLogBtn.addEventListener("click", () => {
    logBox.innerHTML = "";
  });

  window.addEventListener("resize", drawChart);

  if ("serial" in navigator) {
    navigator.serial.addEventListener("disconnect", async (event) => {
      if (port && event.target === port) {
        logEvent("ESP32 USB cable unplugged.", "error");
        await disconnectESP32();
      }
    });
  } else {
    browserNotice.classList.remove("hidden");
    browserNotice.textContent =
      "Web Serial API is unavailable in this browser/context. To connect to COM5, open this dashboard in Google Chrome or Microsoft Edge over HTTPS (GitHub Pages) or localhost. Simulation Mode still works here.";
    connectBtn.disabled = true;
  }

  // Initial state
  setConnectionUI("disconnected");
  setModeUI("hardware");
  drawChart();
  logEvent("Dashboard ready. Click 'Connect ESP32 (COM5)' for hardware or 'Start Simulation' for demo.");
})();
