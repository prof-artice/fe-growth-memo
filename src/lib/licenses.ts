/**
 * アプリ内で表示するライセンス情報。
 * 文面はリポジトリの LICENSE / THIRD-PARTY-LICENSES.md と同一に保つこと。
 */

export type LicenseSection = {
  title: string;
  note?: string;
  text: string;
};

const mitText = (copyright: string) => `MIT License

Copyright (c) ${copyright}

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
SOFTWARE.`;

export const LICENSE_SECTIONS: LicenseSection[] = [
  {
    title: "FE万紫千紅 成長メモ（このアプリ）",
    text: mitText("2026 prof-artice"),
  },
  {
    title: "FEFWRNGSolver",
    note: "成長Seed予測まわりには FEFWRNGSolver（rusted-coil、v1.2.2、https://github.com/rusted-coil/FEFWRNGSolver）から移植した部分が含まれます。",
    text: mitText("2026 rusted-coil"),
  },
];
