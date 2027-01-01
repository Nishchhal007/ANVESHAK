# ANVESHAK v1.0.0 candidate checks

The software can be evaluated with synthetic data. The bench checks below still need results on real boards. A passing build does not establish sensor accuracy, radio range or suitability for mine use.

## Changes to review

- History can read the local server without a Firebase login. The local buffer spans the last 100 packets across devices. A restart clears it.
- Filter by device, local time and marked test traffic. A missing accelerometer axis now leaves the calculated magnitude empty. All-zero axes still produce 0 g. Old stored zeros cannot be distinguished from previously substituted zeros.
- History records now include `device` and `isSimulated`. The CSV retains the existing 12 columns. Consumers should allow empty `G_Force` values. Empty objects and arrays submitted to the HTTP endpoint return 400.
- [Try sample](history-demo.md) exposes a reproducible 16-packet example that stays in the browser.

## Results for this change

| Environment | Result |
| --- | --- |
| Node.js 22.24.0 with UTC and 24.24.0 with Asia/Kolkata | 51 unit checks and one HTTP integration check passed on each |
| Vite production build | Passed |
| Chromium at 320, 390 and 1440 pixels | Sample, pagination, SOS search, CSV download, unavailable sources and device selection passed. Local history responses were simulated for browser checks. |
| Arduino CLI 1.6.1, ESP32 Dev Module, core 2.0.17 | Helmet and gateway compiled with the versions below. The builds used 324,849 and 297,201 bytes of flash respectively. No boards were flashed. |

The lint run reports seven existing warnings in AuthContext, TelemetryContext and Settings. Firebase with a signed-in account and the physical equipment still need verification. Repeat the checks on the final release commit.

## Software checks

Run from the repository root with Node.js 22.12+ or 24. Use a clean directory without live credentials or connected hardware.

```sh
npm ci --ignore-scripts
npm ci --prefix backend --ignore-scripts
npm test
npm --prefix backend run test:integration
node backend/test-ai.js
npm run build
npm run lint
```

The integration test runs the actual server on an ephemeral loopback port with Firebase and serial discovery disabled. For an HTTP-only development server, set `SERIAL_ENABLED=false` in `backend/.env`. Keep the default for USB or LoRa. Follow the [walkthrough](history-demo.md) at phone and desktop widths and verify the downloaded file.

## Compile the two sketches

With Arduino CLI and Python 3 with pyserial available, run the following from the repository root. The default sketch configuration has Wi-Fi HTTP and Blynk disabled.

```sh
arduino-cli core update-index --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core install esp32:esp32@2.0.17 --additional-urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli lib install "LoRa@0.8.0" "Adafruit BusIO@1.17.4" "Adafruit GFX Library@2.0.1" "Adafruit SSD1306@2.5.18" "DFRobotDFPlayerMini@1.0.6"
arduino-cli compile --fqbn esp32:esp32:esp32 hardware/anveshak_esp32_firmware
arduino-cli compile --fqbn esp32:esp32:esp32 hardware/anveshak_gateway
```

## Bench record

Use the same candidate commit for both boards and the dashboard. Record the SHA, date, board revisions, firmware flags, dependency versions and calibration state alongside sanitized traces. Leave untested items open. Use a controlled fixture without exposing people to gas or staging human falls.

| Check | Evidence to capture | Observed result |
| --- | --- | --- |
| SOS and cancellation | Button action, OLED and local alarm, matching dashboard transitions | Pending |
| Motion event | Test fixture input, reported fall and reset, history row | Pending |
| Missing, zero and valid readings | Reference values, raw packet, table and CSV for each case | Pending |
| USB and LoRa | Helmet and gateway sequence, dashboard packet and timestamp for both paths | Pending |
| Disconnect and reconnect | Last known reading, stale indication, first new reading and any duplicate alerts | Pending |

Before publishing a stable release, review failures, verify the candidate commit still matches the recorded results and attach the sanitized evidence. Record unresolved limitations in the release notes.
