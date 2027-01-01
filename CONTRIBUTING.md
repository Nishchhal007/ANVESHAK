# Contributing to ANVESHAK

For a first change, reproduce a telemetry problem using a synthetic packet. You can work offline with Node.js 22 or 24. No hardware or cloud account is required for the two commands below.

1. Create a topic branch from main. Run `node backend/test-ai.js` to see example outputs.
2. Copy the sample in `backend/telemetry.test.js` into a new test. Change one field and assert the expected output. Run `node --test backend/*.test.js src/utils/*.test.js` before and after your fix.
3. Keep the packet order in the README consistent with the firmware and parser. For scoring changes, include a before/after example and explain any change to units or calibration assumptions.
4. Open a pull request with the test output. Distinguish simulated results from bench observations.

## Reporting a problem

Give the commit, Node or board version, transport (USB, LoRa or HTTP), and the smallest synthetic input that reproduces it. Replace device identifiers and omit personal data, credentials and location records. For sensitive reports, use GitHub private vulnerability reporting if enabled or contact a maintainer privately.

## Hardware work

Use a controlled bench setup. Do not expose people to gas or stage human falls. Record the board, library versions and calibration state. Use a test fixture or recorded synthetic inputs. A passing software test does not validate a helmet for field use.

## First contributions

Start with the [16-packet walkthrough](docs/history-demo.md). Pick one task and open a [feedback issue](https://github.com/Nishchhal007/ANVESHAK/issues/new?template=demo-feedback.md) with your findings. Check existing issues and pull requests first.

- **Usability**. Use keyboard controls to switch sources, filter by SOS and export the sample. Report any step where focus disappears. Include the browser and screen width.
- **Accessibility**. Check how a screen reader announces a missing Z reading in row 6. Propose a label and test that measured zero is still distinct.
- **Data quality**. Investigate how to surface a count of excluded rows with invalid timestamps. Use a synthetic record and keep the 12-column CSV compatible.

Use `npm test` for the dependency-free tests. With the backend dependencies installed, run `npm --prefix backend run test:integration` for the loopback API test. For UI changes, run `npm ci`, `npm run build` and `npm run lint`. Check the affected view on both a narrow and a desktop screen. Include the exact commands, results and any checks you could not run in your pull request.
