# BikeLogger Web

[Open the logger / 計測画面](https://motomak.github.io/BikeLogger-Web/)

Experimental motorcycle lean angle and GPS logger. The UI is in Japanese. No account, tracking SDK, map API or routing server. Navigation is outside this first release.

## 0.1.2 · BIKE dashboard

Tap the tire while stationary to recalibrate. Use MAP for the night theme and the gear for GPS settings. LogViewer lists local rides and exports CSV. Dashed controls mark unavailable features.

## First test

1. Open in Safari on iPhone or Chrome on Android over HTTPS. If installing on the home screen, launch from that icon online once. Wait for **圏外起動の準備完了** before testing offline.
2. While parked, hold the phone upright in portrait with the screen facing you. Tap START, grant motion and optional location access, then stay still for one second.
3. Tilt the top right and check that the right peak increases. Check the left side too. Tap STOP and open 走行ログ to export CSV.

Keep the app visible. Hiding it ends recording. Estimates can drift and have not been validated on an iPhone or for riding decisions. Operate only while parked. The app stores logs locally in browser storage, which can be cleared or run out of space. CSV may include precise coordinates. Keep a backup and remove location data before sharing.

## 日本語

停車中に縦向きで固定し、START を押してモーションと必要に応じて位置情報を許可します。約1秒静止し、左右に傾けて最大値の方向を確認してください。画面を隠すと記録が終了します。走行中の判断には使えません。ログはブラウザ内に保存し、アプリから送信しません。大事な記録は「走行ログ」から CSV に保存してください。iPhone 実機の検証はこれからです。

## Contributing

Serve the repository root with `python3 -m http.server 8000` and visit http://localhost:8000/ on the same computer. For phones use HTTPS. Run `node test.cjs` for simulated motion tests. Bump the cache version in sw.js when changing assets. Issues and pull requests are welcome in Japanese or English. Include device, OS, browser and reproduction steps. Please omit real ride logs.

GPL-3.0. See [LICENSE](LICENSE).
