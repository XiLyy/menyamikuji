# めにゃみくじ

**[おみくじを引く](https://xilyy.github.io/menyamikuji/)**

[濵川明那さん](https://www.stardust.co.jp/talent/voiceactor/hamakawameina/)を応援する、非公式のファンおみくじです。ご本人や所属事務所とは関係ありません。

[![桜の咲く神社でおみくじの筒を抱えた招き猫](assets/ogp.jpg)](https://xilyy.github.io/menyamikuji/)

招き猫か「おみくじを引く」を押すと、全36種類の札から一枚が出ます。札には運勢、めにゃっこ運、ラッキーアイテム、ラッキーカラーと、それぞれの絵柄が入っています。文面はすべてこのおみくじのために書いたものです。

## 遊び方

- 「もう一度引く」で何度でも引けます。表示中の札は次の抽選から外れます。
- 「おみくじ帳」では、引いた札を新しい順に見返せます。同じ札を引くと、その札が先頭に移ります。
- 「画像を保存」で縦長のPNG画像（1080 × 1350ピクセル）を作成します。スマートフォンでは画像を長押しして保存することもできます。
- 「Xでシェア」を押すと、めにゃっこ運などを入力した投稿画面が開きます。画像を添える場合は、保存したPNGを投稿画面で選んでください。
- 右上のスピーカーで効果音を切り替えられます。初回はオフです。

おみくじ帳と音の設定は、利用中のブラウザに保存します。端末間の同期はありません。ブラウザのサイトデータを消すと記録も消えます。

## GitHub Pages の更新

[公開サイト](https://xilyy.github.io/menyamikuji/)は、`gh-pages` ブランチのルート（`/`）から配信しています。`main` に変更を保存しただけでは公開サイトに反映されません。

手元で `main` の変更を確認してコミットしたら、次のコマンドで両方のブランチに反映できます。ビルドは不要です。

```sh
git push origin main:main main:gh-pages
```

[Actions](https://github.com/XiLyy/menyamikuji/actions) で「pages build and deployment」が完了したら、公開サイトで抽選と画像保存を確認します。

共有用の画像には `assets/ogp.jpg` を使います。公開先が `https://xilyy.github.io/menyamikuji/` と異なる場合は、`index.html` の `og:url` と `og:image` を公開先に合わせて変更してください。

## 文面と絵柄の編集

[fortunes.js](fortunes.js) では、札ごとに、札番号、運勢、本文、めにゃっこ運、アイテム、色名、色見本の順に指定します。本文には `\n` で改行を2つ入れ、1行を18文字以内にすると、保存用画像にも3行で収まります。「めにゃっこ運」は14文字以内にしてください。

絵柄は `assets/charms/札番号.webp` の正方形の画像です。おみくじ帳が札番号を記録しているため、札を追加するときは新しい番号を使い、[テスト](tests/content.test.cjs)の枚数も更新してください。

## 手元での確認

Python 3 がある環境では、このフォルダーで次のコマンドを実行して [ローカルのページ](http://127.0.0.1:8000/) を開きます。

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

次のコマンドで、画像やフォント、効果音を埋め込んだ単体版を作れます。出力したHTMLファイルはオフラインでも開けます。

```sh
python3 tools/standalone.py ../offline/index.html
```

Node.js 18 以降では、札番号の重複、文字数、画像の有無などを検査できます。

```sh
node --test tests/content.test.cjs
```

## フォント

[Zen Maru Gothic](assets/zenmarugothic-OFL.txt) と [Yuji Syuku](assets/yujisyuku-OFL.txt) を SIL Open Font License 1.1 に従い、使用する文字に絞って同梱しています。文面を変えて文字を追加した場合は、画面と保存画像の両方で書体を確認してください。
