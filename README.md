# moon-phase

任意日時の月相と照度を計算するブラウザ完結型のツール。
Julian Date と朔望月 (synodic month, 29.530588853 日) から phase を計算し、SVG で terminator (明暗境界) を描画します。

![moon-phase screenshot](./assets/screenshot.png)

## 機能

- 任意の日時を入力すると、その瞬間の **位相 (0–1)**、**月齢 (日)**、**照度 (%)**、**満ち欠け方向**、**位相名** (新月 / 三日月 / 上弦の月 / …) を表示
- SVG で月面を描画 (terminator を ellipse arc で描く)
- **次の新月**、**次の満月** の自動計算
- 月カレンダー (1 ヶ月分の各日の月相をミニ SVG で並べる)
- ± 1 日 / ± 1 週のジョグボタン
- 完全クライアントサイド (依存なし、ビルドなし)

## 実装メモ

### Julian Date

```
JD = unix_ms / 86400000 + 2440587.5
```

`2440587.5` は **1970-01-01 00:00 UTC の Julian Date**。Unix epoch を基準に天文学的な日数に変換するための定数。

### 位相

参照新月の JD (`2451550.1` = 2000-01-06 14:24 UTC) からの経過日数を朔望月で割って小数部を取る:

```js
const phase = ((jd - 2451550.1) / 29.530588853) % 1;
```

`phase` は `[0, 1)` で、0 が新月、0.25 が上弦の月、0.5 が満月、0.75 が下弦の月。

### 照度

```js
const illumination = (1 - Math.cos(2 * Math.PI * phase)) / 2;
```

これは「太陽光が月面に対してなす角度」のコサインを線形変換しただけのもの。新月で 0、上弦/下弦で 0.5、満月で 1。

### 精度

**平均朔望月による近似**。実際の新月/満月とは ±12 時間程度の差が出ることがあります。地球軌道の楕円性 (近日点/遠日点) や月軌道の摂動は考慮していません。

「今日が満月かどうか」の用途には十分。秒単位の正確さが必要な場合は ELP-2000 のような完全な摂動展開が必要。

## 開発

```bash
npm test         # node --test で純粋ロジックをテスト
npm run serve    # python3 -m http.server 8080
```

## ライセンス

MIT

---

## 関連リンク

- 💡 **ライブデモ**: TBD
- 📝 **解説記事**: TBD

🛠 *Built by [SEN LLC](https://sen.ltd) as part of an ongoing series of small, focused developer tools.*

<!-- sen-publish:links -->
## Links

- 🌐 Demo: https://sen.ltd/portfolio/moon-phase/
- 📝 記事: https://qiita.com/sen-ltd/items/c63e15709147173407ab
- 📝 dev.to: https://dev.to/sendotltd/computing-moon-phase-in-150-lines-of-javascript-julian-date-synodic-month-and-svg-terminator-1o3k
<!-- /sen-publish:links -->
