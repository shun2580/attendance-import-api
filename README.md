# 勤怠連携 API(attendance-import-api)

勤怠のシステムから受け取った勤怠データを保存し、管理職が部下の残業時間や業務の負荷を確かめられるようにする API。架空の会社・架空のデータで作る。

## 今あるもの

Hono のサーバーの起動、状態を返す入口 1 つ、データベース(PostgreSQL)の表 3 つ(会社・社員・勤怠)と、それを作る移行、架空の見本データ、これらを確かめる Vitest の試験がある。受け取った勤怠データ 1 件を確かめる部品(`src/attendance/record.ts`。まだどこからも呼ばれない)もある。勤怠データの受け取り、一覧、認証はまだ作っていない。サーバーは、まだデータベースを読み書きしない。

## 仕様

仕様は [`docs/spec.md`](docs/spec.md)。項目には次の印が付いている。

- 【本人】持ち主が考えて決めた
- 【採用】Claude の提案を、持ち主が検討して採用した
- 【提案】Claude の提案で、持ち主の承認待ち。まだ決まっていないので、作らない

[`docs/first-memo.md`](docs/first-memo.md) は、AI の案を見る前に持ち主が書いた最初のメモ。

## 起動と試験

必要な物は Node.js(版は `.node-version` に書いた物)と Docker(Compose を含む)。部品を取ってくる道具は、Node.js に付いている npm を使う。

まっさらな写しで全部を確かめる命令は 1 つ。CI と同じ順(部品の入れ直し・型の検め・試験用のデータベースの起動・試験・build・データベースの停止)で進む。

```bash
bash scripts/ci/test.sh
```

開発用のデータベースは次のように使う。

```bash
npm ci --ignore-scripts   # 部品を package-lock.json のとおりに入れる
npm run db:up             # データベースを起こす
npm run db:migrate        # 表を作る(何度打ってもよい)
npm run db:seed           # 架空の会社と社員を入れる(何度打っても増えない)
bash scripts/db.sh psql   # 中を見る(終わる時は \q)
npm run db:down           # 止める(中のデータは消える)
```

データベースはネットワークの口を開かない。この repo の中の `.db/` に置かれる unix の socket だけでつなぐ。パスワードは無く、socket を使えるのは起こした本人だけ。サーバーの起動では表を変えない。表を変えるのは `npm run db:migrate` だけ。

試験だけを打ち直す時は、試験用のデータベースを起こしてから打つ(開発用のデータは使わない)。

```bash
bash scripts/db.sh up test
npm test
bash scripts/db.sh down test
```

そのほか。

```bash
npm run typecheck         # 型の検め
npm run build             # dist/ へ変換する
npm start                 # サーバーを起動する(build の後)
```

起動すると、この機械の中からだけ届く口 `127.0.0.1:3000` で待ち受ける。`http://127.0.0.1:3000/healthz` を呼ぶと `{"status":"ok"}` が返る。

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
