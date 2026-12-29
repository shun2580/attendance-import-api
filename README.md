# 勤怠連携 API(attendance-import-api)

勤怠のシステムから受け取った勤怠データを保存し、管理職が部下の残業時間や業務の負荷を確かめられるようにする API。架空の会社・架空のデータで作る。

## 今あるもの

今あるのは骨組みだけ。Hono のサーバーの起動、状態を返す入口 1 つ、それを確かめる Vitest の試験 1 本がある。勤怠データの受け取り、一覧、データベース、認証はまだ作っていない。

## 仕様

仕様は [`docs/spec.md`](docs/spec.md)。項目には次の印が付いている。

- 【本人】持ち主が考えて決めた
- 【採用】Claude の提案を、持ち主が検討して採用した
- 【提案】Claude の提案で、持ち主の承認待ち。まだ決まっていないので、作らない

[`docs/first-memo.md`](docs/first-memo.md) は、AI の案を見る前に持ち主が書いた最初のメモ。

## 起動と試験

必要な物は Node.js(版は `.node-version` に書いた物)。部品を取ってくる道具は、Node.js に付いている npm を使う。

```bash
npm ci --ignore-scripts   # 部品を package-lock.json のとおりに入れる
npm test                  # 試験(Vitest)
npm run typecheck         # 型の検め
npm run build             # dist/ へ変換する
npm start                 # 起動する(build の後)
```

起動すると、この機械の中からだけ届く口 `127.0.0.1:3000` で待ち受ける。`http://127.0.0.1:3000/healthz` を呼ぶと `{"status":"ok"}` が返る。

`bash scripts/ci/test.sh` は、CI と同じ順(部品の入れ直し・型の検め・試験・build)をまとめて打つ。

## AI を使った開発

このプロジェクトは、AI エージェント(Claude Code。モデルは Anthropic の Claude)を使って開発している。

- コードと試験は、AI エージェントが書く。文書もおもに AI エージェントが書くが、最初のメモ(`docs/first-memo.md`)は持ち主が書いた。
- 仕様は持ち主が決める。自分で考えた事と、AI の提案を検討して採用した事を、印で分けて書いている。
- 持ち主は、作業の前に受け入れの条件(何ができれば完成か)を承認する。
- 持ち主は PR を読み、説明できるようになってから承認する。
- すべての PR に持ち主の承認が要る(`.github/CODEOWNERS`)。
- 雛形を入れた後の PR は、書いた側とは別の文脈で動く AI もレビューする。

## ライセンス

MIT License。全文は [`LICENSE`](LICENSE)。
