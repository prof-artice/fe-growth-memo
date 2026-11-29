# サードパーティライセンス / Third-Party Licenses

このアプリには、以下のオープンソースソフトウェアから移植した部分が含まれます。

## FEFWRNGSolver

- リポジトリ: https://github.com/rusted-coil/FEFWRNGSolver
- 使用バージョン: v1.2.2
- Copyright (c) 2026 rusted-coil
- ライセンス: MIT License（全文は下記）

移植したファイルと移植元：

| このアプリのファイル | 移植元（FEFWRNGSolver） |
| --- | --- |
| `src/lib/growth-seed.ts` | Domain の GrowthRandom / GrowthRoll / RandomLevelUp / EffectiveGrowthRates など（成長Seedの乱数・成長判定・実効成長率の計算） |
| `src/lib/growth-rates.ts` | UnitGrowthCatalog.cs / ClassGrowthCatalog.cs（個人・兵種の成長率データ） |
| `src/lib/growth-animals.ts` | AnimalGrowthCatalog.cs / ClassGrowthCatalog.cs（騎乗動物の補正データ） |

なお、FEFWRNGSolver の配布物には .NET ランタイム等の第三者コンポーネントが同梱され、それぞれのライセンスが適用されますが、このアプリにはそれらは含まれていません。

### MIT License

```
MIT License

Copyright (c) 2026 rusted-coil

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## ゲームデータについて

『ファイアーエムブレム 万紫千紅』および関連する名称の権利は、任天堂株式会社・株式会社インテリジェントシステムズに帰属します。このアプリは非公式のファンツールであり、ゲームの画像・音声等の素材は含んでいません。ユニット名・成長率などの数値は、ツールの機能に必要な事実データとして参照しています。
