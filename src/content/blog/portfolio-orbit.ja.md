このサイト自体がプロジェクトだ。GitHub のアクティビティをスクリーンショットで見せる代わりに、3D の軌道システムとして描画している。各コントリビューションの日が、傾いたシェルの中をコンパクトな核の周りで周回するノードになり、回転させたり、ズームインしたり、任意の日のカウントを読んだりできる。その背後には説明する価値のある三つの要素がある。純粋なデータモデル、Three.js のシーン、そして散在するスクリプトから本格的なテストスイートへの移行だ。

## ブラウザなしでテストできる純粋なモデル

シーンは GitHub のことを何も知らない。日の配列（`{ date, count }`）を受け取り、モデルがそれを軌道位置に変換する。強度で半径、日付で位相、シェルで傾き。このモデルは DOM に触れない純粋な TypeScript なので、Node 上でミリ秒単位でテストできる:

```ts
import { describe, expect, it } from 'vitest';
import { orbitPosition } from '../src/three/constellationModel';

describe('constellation', () => {
  it('places stronger days on outer shells', () => {
    const weak = orbitPosition({ date: '2026-12-01', count: 1 }, 0);
    const strong = orbitPosition({ date: '2026-12-01', count: 40 }, 0);
    expect(strong.radius).toBeGreaterThan(weak.radius);
  });
});
```

モデルをシーンから分離すると二重に報われる。ロジックのテストは WebGL なしで動き、シーンはカメラ、ライティング、アニメーションだけを気にすればよい。

## 散在するスクリプトから Vitest へ

以前は手で実行するしかなく、誰も偶然には実行しない六つの検証スクリプト（`verify-blog.mts`、`verify-terrain.mts`、…）があった。同じアサーションを保ったまま Vitest へ移行した。10 ロケール間の翻訳の対応関係、GitHub スナップショットの整合性（365 日連続、所有リポジトリのスター合計）、記事メタデータ、CV のルート。いまでは一つのコマンドですべてをカバーする:

```bash
npm test        # 7 suites, ~930 lines of tests
npm run typecheck
npm run build
```

i18n のテストがいちばん元が取れる。10 個の辞書すべてがまったく同じキーを持ち、`{count}` プレースホルダーが翻訳で失われていないことを要求する。スペイン語のキーを新しく追加すると、マージ前にドイツ語、日本語、アラビア語にも追加するようテストが強制する。

## 自前のサーバーなしで新鮮なデータ

GitHub のスナップショットはブラウザでスクレイピングしていない。毎日の cron（06:00 UTC）が Void 経由で Cloudflare Worker 上で実行され、REST API に問い合わせ、結果を 7 日間の TTL で KV に保存する。フロントエンドはそれを `/api/github` から読み、KV が応答しなければ同梱の JSON にフォールバックする。GitHub API は日々のコントリビューション履歴を再構築できないので、各同期は前回の履歴を引き継ぎ、リポジトリ、スター、最近のコミットだけを置き換える:

```ts
// routes/api/github.ts — KV first, bundle as fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

結果は高速な静的ページで、昨日のアクティビティも表示され、トークンは Worker のシークレットとして保存されているのでクライアント側にキーはない。そしてこれらすべてが[リポジトリ](https://github.com/nglmercer/memelser-portafolio)にあるので、ポートフォリオ自体が証拠として機能する。Three.js/WebGL、TypeScript を使った Vue 3、Vize と Biome のツール群、Vitest のテスト、そして Cloudflare 上へのエッジデプロイだ。
