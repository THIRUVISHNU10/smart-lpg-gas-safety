/*
 * Smart LPG Gas Leakage and Kitchen Safety System Using ESP32
 * Board: ESP32 DevKit V1 (30-pin, ESP32-WROOM-32)
 *
 * Provisional Pin Assignments:
 *   - MQ-2 Analog Output (via 22k/10k voltage divider): GPIO 34 (ADC1_CH6)
 *   - Red LED (with current-limiting resistor):        GPIO 5
 *   - Green LED (with current-limiting resistor):      GPIO 19
 *   - Active Buzzer:                                   GPIO 22
 *
 * Note: This is an educational prototype. The threshold (default 2000) is a
 * demonstration setting, not a calibrated gas concentration or certified limit.
 */

#include <Arduino.h>

// Pin definitions
constexpr uint8_t MQ2_PIN       = 34;
constexpr uint8_t RED_LED_PIN   = 5;
constexpr uint8_t GREEN_LED_PIN = 19;
constexpr uint8_t BUZZER_PIN    = 22;

// Serial and timing configuration
constexpr unsigned long SERIAL_BAUD       = 115200;
constexpr unsigned long READ_INTERVAL_MS  = 500;

// ADC and threshold bounds (ESP32 12-bit ADC: 0 - 4095)
constexpr int ADC_MIN           = 0;
constexpr int ADC_MAX           = 4095;
constexpr int DEFAULT_THRESHOLD = 2000;
constexpr int MIN_THRESHOLD     = 100;
constexpr int MAX_THRESHOLD     = 4095;

int gasThreshold = DEFAULT_THRESHOLD;
bool simulationActive = false;
int simulatedGasValue = 1100;
unsigned long lastReadTime = 0;
String serialInputBuffer = "";

void applyOutputs(bool isAlert, bool &redState, bool &greenState, bool &buzzerState) {
  if (isAlert) {
    redState    = true;
    greenState  = false;
    buzzerState = true;
  } else {
    redState    = false;
    greenState  = true;
    buzzerState = false;
  }

  digitalWrite(RED_LED_PIN, redState ? HIGH : LOW);
  digitalWrite(GREEN_LED_PIN, greenState ? HIGH : LOW);
  digitalWrite(BUZZER_PIN, buzzerState ? HIGH : LOW);
}

void processSerialCommand(const String &rawCommand) {
  String cmd = rawCommand;
  cmd.trim();
  if (cmd.length() == 0) {
    return;
  }

  // Support "THRESHOLD:2500" format from the web dashboard
  if (cmd.startsWith("THRESHOLD:")) {
    String valueStr = cmd.substring(10);
    valueStr.trim();

    // Validate that all characters are digits before converting
    if (valueStr.length() == 0) {
      return;
    }
    for (size_t i = 0; i < valueStr.length(); i++) {
      if (!isDigit(valueStr.charAt(i))) {
        return;
      }
    }

    int newThreshold = valueStr.toInt();
    if (newThreshold >= MIN_THRESHOLD && newThreshold <= MAX_THRESHOLD) {
      gasThreshold = newThreshold;
    }
    return;
  }

  // Support "SIM:2650" or "SIM:OFF" for safe physical LED/buzzer demonstration
  if (cmd.startsWith("SIM:")) {
    String arg = cmd.substring(4);
    arg.trim();
    if (arg.equalsIgnoreCase("OFF")) {
      simulationActive = false;
      return;
    }
    if (arg.length() == 0) {
      return;
    }
    for (size_t i = 0; i < arg.length(); i++) {
      if (!isDigit(arg.charAt(i))) {
        return;
      }
    }
    int simVal = arg.toInt();
    if (simVal >= ADC_MIN && simVal <= ADC_MAX) {
      simulatedGasValue = simVal;
      simulationActive = true;
    }
  }
}

void handleIncomingSerial() {
  while (Serial.available() > 0) {
    char c = static_cast<char>(Serial.read());
    if (c == '\n' || c == '\r') {
      if (serialInputBuffer.length() > 0) {
        processSerialCommand(serialInputBuffer);
        serialInputBuffer = "";
      }
    } else {
      // Prevent unbounded buffer growth on malformed input
      if (serialInputBuffer.length() < 64) {
        serialInputBuffer += c;
      } else {
        serialInputBuffer = "";
      }
    }
  }
}

void setup() {
  Serial.begin(SERIAL_BAUD);

  pinMode(MQ2_PIN, INPUT);
  pinMode(RED_LED_PIN, OUTPUT);
  pinMode(GREEN_LED_PIN, OUTPUT);
  pinMode(BUZZER_PIN, OUTPUT);

  // Configure 12-bit ADC resolution (0-4095)
  analogReadResolution(12);

  // Start in safe state until first reading
  bool redState = false;
  bool greenState = true;
  bool buzzerState = false;
  applyOutputs(false, redState, greenState, buzzerState);

  lastReadTime = millis();
}

void loop() {
  handleIncomingSerial();

  unsigned long now = millis();
  if (now - lastReadTime >= READ_INTERVAL_MS) {
    lastReadTime = now;

    int gasValue = simulationActive ? simulatedGasValue : analogRead(MQ2_PIN);
    if (gasValue < ADC_MIN) gasValue = ADC_MIN;
    if (gasValue > ADC_MAX) gasValue = ADC_MAX;

    bool isAlert = (gasValue >= gasThreshold);
    bool redState = false;
    bool greenState = false;
    bool buzzerState = false;
    applyOutputs(isAlert, redState, greenState, buzzerState);

    // Emit one valid JSON object per line with no extra debug text
    Serial.print("{\"gasValue\":");
    Serial.print(gasValue);
    Serial.print(",\"threshold\":");
    Serial.print(gasThreshold);
    Serial.print(",\"status\":\"");
    Serial.print(isAlert ? "GAS ALERT" : "SAFE");
    Serial.print("\",\"redLed\":");
    Serial.print(redState ? "true" : "false");
    Serial.print(",\"greenLed\":");
    Serial.print(greenState ? "true" : "false");
    Serial.print(",\"buzzer\":");
    Serial.print(buzzerState ? "true" : "false");
    Serial.print(",\"mode\":\"");
    Serial.print(simulationActive ? "SIMULATION" : "HARDWARE");
    Serial.print("\"}\n");
  }
}
