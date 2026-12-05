# FE万紫千紅 成長メモ

『ファイアーエムブレム 万紫千紅』のレベルアップ成長を記録するアプリです。

- GitHub pages版: https://prof-artice.github.io/fe-growth-memo/
- Android版: このリポジトリの手順で APK を作成できます（下記「APKの作成手順」）

記録データはブラウザ（アプリ内 WebView）の localStorage に保存されます。

## 機能

- レベルアップ記録：上がった能力の記録、確定、スキップ（前詰め）、元に戻す
- 兵種の管理：階級ごとの兵種選択、兵種に合わせた初期値の最低保証
- 成長Seed予測（[FEFWRNGSolver](https://github.com/rusted-coil/FEFWRNGSolver) v1.2.2 の仕様を移植）
  - 「記録する」の下の入力欄から16進数キーパッドで Seed を入力
  - 入力後は Seed が自動で進行し、修正するとその回以降を再計算、スキップすると Seed を1つ前倒し
  - その Seed で成長が予測される能力を緑色で強調（入力欄・記録一覧）
  - 保証数は第3部より前の規則（原則2種、保証なしユニットは0）が既定。「第三部」トグルで保証なし（K=0）に切り替え可能
- 兵種スキル補正：戦車兵の道（Lv35〜/Lv45〜）、戦象兵の道（Lv45〜）をレベルで自動判定
- 騎乗動物補正：対象兵種では騎乗動物（22頭）と親密度（0〜5）を選択可能。戦車兵は動物補正が2倍
- 転職推奨：入力中のレベル／次のレベルで、今の兵種より上がる能力が多い兵種がある場合に「現在転職推奨」「次回転職推奨」ボタンを表示。候補はレベル帯（Lv1〜5 平民のみ、Lv6〜20 初級、Lv21〜35 初級＋中級、Lv36〜45 初級＋中級＋上級、Lv46〜 最上級まで）で制限
- CSV / TSV の読み込み・書き出し

## 開発

前提：Node.js

```sh
npm install
npm run dev        # 開発サーバー（ポート8080）
npm run build      # 本番ビルド
npm run typecheck  # 型チェック
npm test           # テスト
```

技術構成：TanStack Start + React 19 + Vite + Tailwind CSS v4（TypeScript）。

主なファイル：

- `src/components/growth-memo.tsx`：メイン画面
- `src/lib/growth.ts`：記録まわりの基本ロジック
- `src/lib/growth-seed.ts`：Seed の乱数・成長判定・転職推奨
- `src/lib/growth-rates.ts`：個人・兵種の成長率と兵種階級のマスタデータ
- `src/lib/growth-animals.ts`：騎乗動物のマスタデータ

## APKの作成手順

Android アプリは、オフライン版の単一HTMLを WebView で表示する薄いラッパーです（パッケージ名 `jp.fe.growthmemo`、Android 7.0 / minSdk 24 以降、targetSdk 35）。

### 前提ツール

- Node.js
- JDK 11 以上（`javac`、`keytool` を使用）
- Android SDK：platform `android-35` と build-tools `35.0.0`
  - SDK の場所は環境変数 `ANDROID_SDK_ROOT` で指定します（未指定時は `/tmp/android-sdk`）

### 手順

```sh
# 1. 依存をインストール
npm install

# 2. オフライン版HTMLを生成（public/fe-growth-offline.html が出力されます）
npm run build:standalone

# 3. APKをビルド
ANDROID_SDK_ROOT=/path/to/android-sdk sh android/build.sh
```

成果物は `android/fe-growth-memo.apk` です。

### build.sh が行うこと

1. `public/fe-growth-offline.html` を `android/assets/index.html` にコピー
2. アイコン（`public/__grok/icon-180.png`）を `android/res/mipmap-xxhdpi/ic_launcher.png` にコピー
3. `aapt2` でリソースのコンパイルとリンク（assets を同梱）
4. `android/src/jp/fe/growthmemo/MainActivity.java` を `javac` でコンパイルし、`d8` で dex 化して APK に追加
5. `zipalign` のあと、環境変数で渡された署名鍵で署名し、`apksigner verify` で検証

### 署名について

- 署名鍵はリポジトリに含めません。ビルド時に環境変数 `KEYSTORE_FILE`（キーストアへのパス）、`KEYSTORE_PASSWORD`、`KEY_ALIAS`、`KEY_PASSWORD` で渡します。未設定の場合はエラーで停止します。
- ローカルで署名してビルドする例：

```sh
KEYSTORE_FILE=/path/to/keystore.p12 KEYSTORE_PASSWORD=... KEY_ALIAS=... KEY_PASSWORD=... \
  VERSION_CODE=905 VERSION_NAME=0.9.5 \
  ANDROID_SDK_ROOT=/path/to/android-sdk sh android/build.sh
```

- バージョンは環境変数 `VERSION_CODE` / `VERSION_NAME` で指定します（未指定時は `1` / `dev`）。
- 同じ鍵で署名した APK は、インストール済みの旧バージョンへ上書きインストールできます。鍵を作り直すと署名が変わり、上書きできなくなるため、その場合は旧アプリをアンインストールしてから入れてください。
- 鍵ファイルとパスワードを失うと更新版を出せなくなります。必ずリポジトリ外にバックアップしてください。

## リリース手順（GitHub Actions）

公式リリースは GitHub Actions で作成します。署名鍵はリポジトリの Secrets（`ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_KEY_ALIAS`、`ANDROID_KEY_PASSWORD`）に登録されています。

1. GitHub の Actions タブで「Release APK」ワークフローを開く
2. 「Run workflow」からバージョン（例：`0.9.5`）を入力して実行する
3. ビルド・署名が自動で行われ、`v<バージョン>` のリリースが APK 付きで作成されます

## ライセンス

このアプリのコードは [MITライセンス](LICENSE) で提供します。

成長Seed予測まわりには [FEFWRNGSolver](https://github.com/rusted-coil/FEFWRNGSolver)（rusted-coil、v1.2.2、MITライセンス）から移植した部分が含まれます。移植部分の著作権表示とライセンスは [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md) を参照してください。

## 免責事項

- 本アプリは非公式のファンメイドツールです。任天堂株式会社および株式会社インテリジェントシステムズとは一切関係ありません。
- 『ファイアーエムブレム』および『ファイアーエムブレム 万紫千紅』に関する権利は、各権利者に帰属します。
- 成長予測はゲーム内仕様の解析に基づく推定であり、実際のゲーム内の結果と異なる場合があります。予測結果の正確性は保証しません。
- 記録データはブラウザ（WebView）の localStorage に保存されるため、ブラウザのデータ削除や端末の変更などで失われることがあります。大切なデータはバックアップ機能で書き出してください。
- 本アプリの利用は自己責任でお願いします。本アプリの利用によって生じたいかなる損害についても、作者は責任を負いません。
