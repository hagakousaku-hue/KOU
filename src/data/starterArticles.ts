import type { Article } from '../types/blog';
import heroMacbookCover from '../assets/images/hero_apple_macbook_1797143465852.jpg';
import ipadTravertineCover from '../assets/images/card_ipad_creative_1797143467473.jpg';
import mechanicalKeyboardCover from '../assets/images/card_mechanical_keyboard_1797143468187.jpg';
import iphoneCameraCover from '../assets/images/card_iphone_camera_1797143470159.jpg';
import deskArchitectureCover from '../assets/images/card_desk_architecture_1797143470755.jpg';

export const STARTER_ARTICLES: Omit<Article, 'authorId'>[] = [
  {
    id: 'macbook-pro-m4-pro-field-review',
    title: 'MacBook Pro (M4 Pro) 長期実用レビュー：開発とローカルAI実行で見えた静かな革命',
    slug: 'macbook-pro-m4-pro-field-review',
    excerpt:
      'スペースブラックの筐体質感からユニファイドメモリ帯域の恩恵まで。数ヶ月の日常開発・動画書き出し・ローカルLLM推論を通して見えた、M4 Proモデルを選ぶべき理由を検証します。',
    category: 'Apple製品',
    coverImage: heroMacbookCover,
    coverCaption:
      'Fig. 1 — 自然光が入るデスク上のMacBook Pro 14インチ（スペースブラック）とStudio Displayの2画面構成。',
    status: 'published',
    isFeatured: true,
    readingMinutes: 6,
    tags: ['MacBook Pro', 'Apple Silicon', 'M4 Pro', 'ローカルAI'],
    specs: [
      { label: 'チップ', value: 'Apple M4 Pro（14コアCPU / 20コアGPU）' },
      { label: 'メモリ', value: '48GB ユニファイドメモリ（273GB/s）' },
      { label: 'ディスプレイ', value: '14.2インチ Liquid Retina XDR（ナノテクスチャ）' },
      { label: 'バッテリー', value: '実測 13〜15時間（IDE + ブラウザ常時稼働）' },
    ],
    authorName: 'Haga Kousaku',
    publishedAt: '2026-12-10',
    isStarterPreview: true,
    content: `## 性能の数値以上に体感できる「無音の余裕」

新しいApple Silicon世代へ移行する際、私たちが最も注目するのはベンチマークスコアのピーク値ではなく、**日常の負荷下でどれだけファンが静かなままか**という点にあります。

14インチのMacBook Pro（M4 Pro / 48GBメモリ構成）をメインマシンとして使い始めてから、TypeScriptの大規模ビルド、Dockerコンテナの複数起動、そしてローカルLLMの推論を同時に走らせても、筐体はひんやりとしたまま無音を保ち続けます。

> 道具としての完成度は、スペックを意識させなくなった瞬間に極まる。

## 273GB/sのメモリ帯域とローカルAIの実用性

M4 Proで大きく引き上げられたユニファイドメモリの帯域幅は、ローカル環境でAIモデルを動かす際に劇的な差を生みます。例えば量子化済みの14B〜32Bクラスのモデルを手元で動かす際、トークン生成速度はメモリ帯域にほぼ比例します。

| 用途シナリオ | 16GBモデルでの挙動 | 48GB / M4 Proでの実用感 |
| :--- | :--- | :--- |
| 小型コード補完モデル (7B) | 快適（同時起動は2アプリまで） | 常駐させても他作業に影響なし |
| 長文要約・翻訳モデル (14B) | メモリ圧迫・スワップ発生 | 毎秒35トークン前後で安定出力 |
| ブラウザ + Xcode + Figma併用 | 断続的なメモリ圧縮 | 1週間再起動なしで軽快 |

## ナノテクスチャディスプレイは選ぶべきか

昼間に窓際で作業する機会が多いなら、ナノテクスチャガラスのオプションは間違いなく投資価値があります。従来のアンチグレアフィルムのようなギラつきが抑えられ、文字の輪郭が滲まないため、長時間の原稿執筆やコードレビューでも目の疲れが明確に軽減されます。

### 購入前に確認したい3つのチェックリスト

- 持ち運び頻度が高いなら、16インチより**14インチ＋外部モニター**の柔軟性が勝る
- ローカルAIや仮想環境を視野に入れるなら、メモリは最低でも36GB〜48GBを推奨
- Thunderbolt 5ポートにより、高速な外付けNVMe SSDとの組み合わせがこれまで以上に快適

## まとめ：今後4年間を託せる確かな作業基盤

派手な外観変更こそありませんが、Thunderbolt 5対応、輝度が向上したディスプレイ、そして高帯域メモリが組み合わさったM4 Pro世代は、過去数年で最も「買い替えの満足度が高い」ラップトップに仕上がっています。`,
  },
  {
    id: 'structured-ai-prompt-workflow',
    title: 'AIを「ただの検索」で終わらせない。調査・構成・推敲を加速する構造化プロンプト設計術',
    slug: 'structured-ai-prompt-workflow',
    excerpt:
      '思いつきの質問を投げるだけでは、AIの回答は凡庸になります。役割・制約・出力フォーマットを分離し、自分専用の思考パートナーとして機能させる実践テンプレートを公開します。',
    category: 'AI活用',
    coverImage: '/assets/aistudio/_________4fcf6f6c.png',
    coverCaption:
      'Fig. 1 — Claude Codeを軸にした構造化プロンプト設計と開発ワークフロー。',
    status: 'published',
    isFeatured: false,
    readingMinutes: 5,
    tags: ['AI活用', 'プロンプト設計', '執筆術', 'ワークフロー'],
    specs: [
      { label: '対象ツール', value: 'Gemini / Claude / ローカルLLM全般' },
      { label: '出力形式', value: 'Markdown構造化テーブル + 箇条書き' },
      { label: '所要時間短縮', value: '下調べ〜初稿構成 約60%短縮' },
    ],
    authorName: 'Haga Kousaku',
    publishedAt: '2026-12-07',
    isStarterPreview: true,
    content: `## なぜ「いい感じにまとめて」は失敗するのか

生成AIを使っていて「どこか教科書的で薄っぺらい回答しか返ってこない」と感じた経験は誰にでもあるはずです。その原因の9割は、モデルの能力不足ではなく**文脈と評価軸の欠如**にあります。

優れた回答を引き出すコツは、最初から完璧な文章を書かせるのではなく、**思考のステップを3段階に分解する**ことです。

## 実践テンプレート：3ブロック構造化プロンプト

普段の記事執筆や技術調査では、以下のシンプルな型をテキストスニペットに登録して呼び出しています。

\`\`\`markdown
# 役割と前提
あなたはガジェットと生産性ツールに精通した編集者です。

# 目的
[テーマ] について、読者が購入前に判断すべき「トレードオフ」を整理してください。

# 制約条件
- 一般的な仕様の羅列は避ける
- メリットと必ずセットで「向かない人の条件」を挙げる
- 結論を急がず、比較表で整理する
\`\`\`

## AIに書かせるのではなく「穴」を見つけさせる

文章そのものをゼロから生成させると、自分の文体や実体験が失われてしまいます。代わりに最も効果が高いのは、**自分で書いた下書きの「論理の抜け漏れ」を指摘させる使い方**です。

1. まず自分の言葉で箇条書きのメモ（300〜500字）を書く
2. AIに「この主張に反論する読者の視点を3つ挙げて」と依頼する
3. 指摘された疑問点への回答を自分の体験ベースで追記する

> AIは筆を代わる存在ではなく、自分の思考を映し出す精密な鏡として使うのが最も心地よい。

この手順を踏むだけで、一次体験の温度感を保ったまま、読み手にとって納得度の高い記事へと磨くことができます。`,
  },
  {
    id: 'ipad-pro-m4-thinking-tool',
    title: 'iPad Pro M4 と Apple Pencil Pro は「パソコンの代わり」ではなく最高の思考用紙になる',
    slug: 'ipad-pro-m4-thinking-tool',
    excerpt:
      '5.1mmという驚異的な薄さがもたらしたのは、処理速度以上に「手に取る心理的ハードルの低下」でした。手書きノートとMarkdownを組み合わせた運用術を紹介します。',
    category: 'Apple製品',
    coverImage: ipadTravertineCover,
    coverCaption:
      'Fig. 1 — 紙のスケッチブックに近い軽快さで持ち出せる11インチiPad ProとApple Pencil Pro。',
    status: 'published',
    isFeatured: false,
    readingMinutes: 4,
    tags: ['iPad Pro', 'Apple Pencil Pro', 'デジタルノート'],
    specs: [
      { label: 'モデル', value: '11インチ iPad Pro (M4 / Wi-Fi)' },
      { label: '厚さ / 重量', value: '5.3mm / 444g' },
      { label: 'ディスプレイ', value: 'タンデムOLED Ultra Retina XDR' },
      { label: '主な用途', value: 'PDF校正、図解メモ、外出先の読書' },
    ],
    authorName: 'Haga Kousaku',
    publishedAt: '2026-12-03',
    isStarterPreview: true,
    content: `## 「PCの代わりになるか」という問いを卒業する

iPad Proがアップデートされるたびに「これでMacは不要になるのか？」という議論が繰り返されます。しかし実際に毎日使い込んでみて確信したのは、**iPadの本質はMacの代替ではなく、思考の初期段階を受け止めるキャンバスである**ということです。

キーボードを装着して無理にマルチタスクをこなすよりも、11インチモデルを単体で持ち歩き、カフェや移動中にApple Pencil Proで図解を書き殴る時間にこそ、このデバイスの真価があります。

## Apple Pencil Proのスクイーズと触覚フィードバック

新しく追加された「スクイーズ（握り込み）」ジェスチャーは、ツールパレットの呼び出しを驚くほど直感的に変えました。

- 画面の隅まで視線を動かさずにペン種や色を変更できる
- 繊細なハプティック（触覚）フィードバックにより、操作が確実に認識されたことが指先でわかる
- バレルロール機能で、蛍光ペンやカリグラフィペンの角度調整が自然

## 手書き図解から記事公開までの流れ

アイデア出しはiPadのフリーボードやノートアプリで行い、構造が固まった段階でスキャン・テキスト化してMac上のブログエディタへ引き継ぎます。役割を明確に分けることで、どちらのデバイスもストレスなく使い続けられます。`,
  },
  {
    id: 'tactile-keyboard-and-audio-gear',
    title: '一日の大半を触れる道具に投資する。静音メカニカルキーボードとモニターヘッドホン選び',
    slug: 'tactile-keyboard-and-audio-gear',
    excerpt:
      'タイピングの打鍵感と作業中の音環境は、集中力の持続時間に直結します。65%レイアウトのカスタムキーボードと高解像度オーディオ機器を半年使って分かった選定基準。',
    category: 'ガジェット',
    coverImage: mechanicalKeyboardCover,
    coverCaption:
      'Fig. 1 — ダークチャコールのウールデスクマット上にまとめた65%キーボードとモニタリングヘッドホン。',
    status: 'published',
    isFeatured: false,
    readingMinutes: 5,
    tags: ['キーボード', 'オーディオ', 'デスク小物', '生産性'],
    specs: [
      { label: '配列', value: '65% コンパクト英語配列（ガスケットマウント）' },
      { label: 'スイッチ', value: '静音リニア軸（押下圧 45g）' },
      { label: 'デスクマット', value: 'メリノウールフェルト（900 × 400mm）' },
    ],
    authorName: 'Haga Kousaku',
    publishedAt: '2026-11-26',
    isStarterPreview: true,
    content: `## 指先が覚える打鍵のリズム

一日に数千文字から数万文字を入力するライターやエンジニアにとって、キーボードは単なる入力装置ではなく「思考を文字へ変換する楽器」に近い存在です。

ガスケットマウント構造と適切な吸音フォームを備えたコンパクトキーボードは、底打ち時の硬い衝撃を吸収し、長時間タイピングしても指先や手首が疲れにくいという明確な利点があります。

### 65%レイアウトを選んだ理由

- ホームポジションからマウスまでの移動距離が最小限に抑えられる
- 独立した矢印キーとPageUp/Downが残るため、文章編集の快適さを損なわない
- デスク上にノートやコーヒーを置く余白が生まれる

## ウールフェルトマットが変える音響と質感

意外と見落とされがちですが、キーボードの下に敷くデスクマットの素材によって打鍵音は大きく変わります。厚手のウールフェルトマットは高周波のカチャつきを和らげ、冬場の腕の冷たさも防いでくれる隠れた名脇役です。`,
  },
  {
    id: 'iphone-and-compact-camera-carry',
    title: 'iPhoneと単焦点コンパクトカメラを両方持ち歩く理由。日常の記録と作品づくりの境界線',
    slug: 'iphone-and-compact-camera-carry',
    excerpt:
      'スマートフォンのカメラがどれほど進化しても、専用の単焦点カメラを持ち出したくなる瞬間があります。ブログの写真撮影で使い分けている2台の役割分担。',
    category: 'ガジェット',
    coverImage: iphoneCameraCover,
    coverCaption:
      'Fig. 1 — チタニウム製iPhoneとブラック塗装のコンパクトカメラ、メモ用リネンノート。',
    status: 'published',
    isFeatured: false,
    readingMinutes: 4,
    tags: ['iPhone', 'カメラ', 'ブログ運営', '写真'],
    specs: [
      { label: 'スマートフォン', value: 'iPhone（ProRAW / 48MP メインカメラ）' },
      { label: 'サブカメラ', value: 'APS-C 単焦点コンパクト（換算35mm F2）' },
      { label: 'データ転送', value: 'USB-C直結 / AirDrop即時取り込み' },
    ],
    authorName: 'Haga Kousaku',
    publishedAt: '2026-11-18',
    isStarterPreview: true,
    content: `## コンピュテーショナルフォトと光学描写の使い分け

ブログに掲載するガジェット写真を撮影する際、私はシーンによってiPhoneと単焦点コンパクトカメラを明確に使い分けています。

iPhoneの強みは、何と言っても**逆光や極端な明暗差がある室内でも破綻しないダイナミックレンジの広さ**と、撮影から数秒でMacへAirDropして記事に組み込めるスピード感です。

一方で、金属のヘアラインや木材のしっとりとした陰影を自然に捉えたいとき、過度なシャープネス補正が入らない専用機の光学描写には代えがたい魅力があります。

## ブログ写真をワンランク上げる3つの意識

1. **照明を混ぜない**: 窓からの自然光をメインにし、室内のオレンジ色の電球は消して撮影する
2. **斜め45度の半逆光**: 製品の立体感と素材の質感が最も美しく浮き上がる角度を探す
3. **余白を残す**: 画面いっぱいに製品を詰め込まず、机の質感や空間を少しだけ写し込む`,
  },
  {
    id: 'architectural-desk-setup-guide',
    title: '集中力が自然と整う「建築的デスク環境」のつくり方。配線整理と素材選びの基本',
    slug: 'architectural-desk-setup-guide',
    excerpt:
      'ガジェットを増やすほど、机の上は雑然としがちです。ウォールナット材と真鍮、最小限のケーブル構成で「座りたくなる書斎」を維持するための設計原則。',
    category: 'その他',
    coverImage: deskArchitectureCover,
    coverCaption:
      'Fig. 1 — モニターシェルフ下にラップトップを格納し、視界のノイズを徹底的に減らしたデスク全景。',
    status: 'published',
    isFeatured: false,
    readingMinutes: 5,
    tags: ['デスク環境', '配線整理', 'モニターシェルフ', '仕事場'],
    specs: [
      { label: 'デスク天板', value: '無垢オーク材（1600 × 750mm）' },
      { label: 'シェルフ', value: 'ウォールナット製モニターライザー' },
      { label: '給電構成', value: 'Thunderbolt 1本で映像出力＋96W給電' },
    ],
    authorName: 'Haga Kousaku',
    publishedAt: '2026-11-09',
    isStarterPreview: true,
    content: `## 視界から「不要な情報」を引き算する

作業効率を高めようとしてモニターやドック、充電器を買い足していくうちに、デスクの上がケーブルと小物の迷路になってしまったことはないでしょうか。

理想のデスク環境を保つ秘訣は、機材のスペックを上げること以上に**視界に入る要素の数を管理すること**にあります。

## 「1本接続」が生む圧倒的な身軽さ

デスク上の配線ストレスをなくす最も確実な方法は、Thunderboltケーブル1本だけで**映像出力・高速データ転送・PC本体への充電**を完結させることです。

- 電源タップやACアダプタはすべて天板裏のケーブルトレーに固定する
- 机の上に見えるケーブルはキーボードの1本（または完全ワイヤレス）だけにする
- モニターシェルフの下にノートPCを格納し、使わないときはデスク面を広く使う

## 経年変化を楽しめる素材をひとつだけ置く

無機質なアルミニウムやプラスチックのガジェットが並ぶ空間には、天然木や真鍮、陶器のマグカップなど、使い込むほどに風合いが増す素材を少し混ぜると全体のバランスが整います。毎日向き合う場所だからこそ、視覚的な静けさを丁寧に設計したいものです。`,
  },
];
