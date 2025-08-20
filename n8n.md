# プロジェクトについて
### 目的
- n8nの試運転
- notionコンテンツをwordpressに投稿する

# ワークフロー全体図
![workflow.png](workflow.png)

# n8nサマリ

### pros
- 保守性が高そう
- AIを組み込みやすい
- dockerですぐに試せる
- ビルトインの機能が豊富

### cons
- ビルトインの機能が貧弱
  - NotionAPIからコンテンツを得る際、太字など装飾文字の情報が抜ける
    - APIを直接たたけば解決されるが、それなら最初からコードで書きたい
- ランニングコストが高い
- 実装時間はさほど変わらない
  - 手軽さの反面、n8n固有の問題がある
- ループ処理に弱い

### 無料プランでできないこと
- 環境変数の利用
- ワークフローの共有
  - 可能といえば可能だが、環境変数を使えない関係で機密情報をべた書きする必要があり、それごと共有することに・・・

# ハマりどころ

### wordpressのrest API有効化
- wp/wp-config.phpに以下を設定
```php
define( 'WP_ENVIRONMENT_TYPE', 'local' );
```


### wordpressのパーマリンク設定
- コンソールの設定で、パーマリンクを基本から変更する
- 参考：https://zenn.dev/ryomaryoma1010/articles/db740072efd5b5

### HTTP Requestの画像アップロード
- ファイル名や`mime type`等のパラメータは、GUIのbinaryからは直接取れない
- 対応
  - codeノードを使用し、jsonに各フィールドを追加

### ifで処理を分けた際に順序関係が失われる（画像など）
- jsonフィールドにindexを追加し、最後にsortする

### 画像のURLをAIがそのまま読んでくれない
- geminiもgptも同じ症状があった
- 日本語をエンコードした文字列がなんか変な感じになるらしい
- 対応
  - 画像のファイル名を現在時刻にする

# コード

### attach index
```javascript
return $input.all().map((item, i) => {
  item.json.index = i
  return item
});
```

### extract image params
```javascript
let data = $input.all()
const now = Date.now()
const binary_data = data[0].binary.data
let binary_json = {
  "file_name": now,
  "file_extention": binary_data.fileExtension,
  "mime_type": binary_data.mimeType
}
data[0].json["binary"] = binary_json
return data
```

### upload image to wp
#### header paraeters
- `Content-Disposition`
```
attachment; filename="{{ $json.binary.file_name }}.{{ $json.binary.file_extention }}"
```

### sort items as origina
```javascript
$input.first().json.data.sort((a, b) => a.index - b.index)
return $input.all()
```

# プロンプト
```
あなたはHTML変換のエキスパートです。  
次のJSON配列を、WordPressの投稿本文として使えるHTMLに変換してください。

【要件】
- 各要素の "content" を順番にHTML化してください
- "type" が "paragraph" の場合は <p>タグで囲んでください
- "content" が空文字の場合は空行を入れてください
- 出力にはマークダウンのコードブロック（```html など）や余計な説明、コメント、JSON構造を一切含めず、HTMLのみを返してください

【JSON】
 {{ JSON.stringify($json.data) }}
```

<p>太字と細文字</p>\n<p>コード とそうでないやつ</p>\n<p>画像</p>\n<img src="http://localhost:8080/wp-content/uploads/2025/08/E382B9E382AFE383AAE383B3E382B7E383A7E38383E38388_2025-06-15_005119-8.png" />\n<p>空行</p>\n<p></p>\n<p>ページ</p>\n<p>aa</p>\n<p>ヴぉー</p>