# Scholar Modernizer

[English](README.md) | 日本語

Google Scholar の検索結果に、並べ替え・絞り込み・引用の機能を足す Chrome 拡張機能です。

非公式の拡張機能です。Google とは関係がなく、承認も受けていません。

## できること

- **並べ替え**: 表示中の結果を、関連度、被引用数、年間被引用数、出版年の順にします。
- **絞り込み**: 被引用数の下限や、オープンアクセスのみで絞ります。
- **引用のコピー**: BibTeX、APA、MLA、Chicago、Harvard。形式は Settings で選びます。
- **CSV 書き出し**: ページに表示している論文を保存します。
- **PDF プレビュー**: 検索結果の画面内で開きます。
- **Connected Papers**: 関連研究のグラフへ移動します。
- 結果を詰めて表示し、被引用数、出版年、検索語を目立たせます。

対象は `scholar.google.com` と `scholar.google.co.jp` です。

## 導入方法

1. [Releases](https://github.com/petrologyF/scholar_modernizer/releases) から `scholar_modernizer.zip` をダウンロードして展開します。
2. `chrome://extensions` を開き、**デベロッパーモード**をオンにします。
3. **パッケージ化されていない拡張機能を読み込む**で、展開したフォルダを選びます。
4. Google Scholar で検索します。

## プライバシー

- 解析も、独自のサーバーもありません。
- 設定は Chrome の同期ストレージに保存します。
- **Copy** は、Google Scholar から引用情報を取得します。
- **Preview** と PDF リンクは、掲載元のサイトからファイルを読み込みます。
- **Map** は、論文のタイトルを connectedpapers.com に送ります。

後ろの3つは、クリックしたときだけ通信します。

## 制限

- 並べ替え、絞り込み、書き出しの対象は、表示中の1ページだけです。
- 埋め込み表示を許可しないサイトもあります。その場合は **Open in New Tab** を使ってください。
- Google Scholar の画面が変わると、動かなくなることがあります。

## ライセンス

[MIT](LICENSE)
