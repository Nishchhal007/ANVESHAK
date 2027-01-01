# Try a telemetry export

[Video walkthrough, 28 seconds](Anveshak-demo.mp4) · [Report a difference](https://github.com/Nishchhal007/ANVESHAK/issues/new?template=demo-feedback.md)

The opening photographs show an earlier bench setup. All dashboard values in the video come from the [sample generator](../src/utils/demoHistory.js), which sends 16 example frames through the [gateway parser](../backend/lora-parser.js) inside the browser. It makes no writes to the server or Firebase. You can leave the helmet unplugged.

From the project root, run `npm ci` and `npm run dev` with Node.js 22.12+ or 24. Open the Vite address. The local server may be unavailable. Select **History → Try sample** to work offline after installation.

| Action | What to look for |
| --- | --- |
| Open the sample | The badge says **SIMULATED** and the device is **DEMO**. |
| Inspect **MQ-2 gas** | The peak is 1,120 ADC counts. The sample has no calibrated ppm readings. |
| Select **Acceleration** | The Z axis and magnitude have a gap in row 6. Both X and Y are measured zeros. |
| Search for `SOS` | One record shows both an SOS and a fall. The unfiltered table has five alert rows. |
| Choose **Export simulated CSV** | The download has a header plus 16 rows. Search affects the table only. |
| Switch to **Local server** | The sample disappears. A disconnected server shows a retry message and disables export. |

Rows are numbered from the first data row, excluding the header. Times move with the local clock. Compare columns, not exact timestamps.

## Inspect the CSV

The sixth data row has `720` in `MQ2_ADC`. The `Accel_Z` and `G_Force` cells are empty. In the tenth data row, `Alert_Event` includes both the SOS and the fall. The two events belong to one packet.

For a local integration check, run `npm ci --prefix backend` and `npm --prefix backend run test:integration`. The test starts an isolated server on a loopback port, submits synthetic JSON, reads the history and checks the CSV. It disables serial discovery and Firebase.

## Report a problem

Give the commit, browser, screen width, source and row number in the [feedback form](https://github.com/Nishchhal007/ANVESHAK/issues/new?template=demo-feedback.md). Describe the expected and observed results. Share only the sample data.
