这个网站本身就是项目。与其展示我 GitHub 活动的截图，我把它渲染成一个 3D 轨道系统：每个贡献日都是一个节点，在倾斜的壳层中围绕紧凑的核运行，你可以旋转、放大，并读取任意一天的数量。在它背后有三个值得解释的部分：纯粹的数据模型、Three.js 场景，以及从零散脚本迁移到真正的测试套件。

## 一个纯粹、无需浏览器即可测试的模型

场景对 GitHub 一无所知。它接收一个日期数组（`{ date, count }`），由模型将其转换为轨道位置：半径取决于强度，相位取决于日期，倾角取决于壳层。这个模型是纯 TypeScript，没有 DOM，因此在 Node 中只需几毫秒即可完成测试：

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

把模型与场景分离有两重好处：逻辑测试无需 WebGL 即可运行，而场景只需关心相机、光照和动画。

## 从零散脚本到 Vitest

以前有六个验证脚本（`verify-blog.mts`、`verify-terrain.mts`、…），必须手动运行，而且没有人会顺手执行它们。我把它们迁移到了 Vitest，并保留相同的断言：10 个语言环境的翻译一致性、GitHub 快照的一致性（连续 365 天、自有仓库 star 总和）、文章元数据和 CV 路由。现在一条命令就能覆盖全部：

```bash
npm test        # 7 suites, ~930 lines of tests
npm run typecheck
npm run build
```

i18n 测试最有价值：它要求全部 10 个词典拥有完全相同的键，且没有任何 `{count}` 占位符在翻译中丢失。当我新增一个西班牙语键时，测试会迫使我在合并前补上德语、日语和阿拉伯语版本。

## 无需自有服务器的新鲜数据

GitHub 快照并非在浏览器中抓取。一个每日 cron（06:00 UTC）通过 Void 在 Cloudflare Worker 中运行，查询 REST API，并把结果以 7 天 TTL 存入 KV；前端从 `/api/github` 读取它，如果 KV 没有响应则回退到打包好的 JSON。GitHub API 无法重建每日贡献历史，因此每次同步都会沿用之前的历史，只替换仓库、star 和最近的提交：

```ts
// routes/api/github.ts — KV first, bundle as fallback
const cached = await KV.get('github-snapshot', 'json');
return cached ?? bundledSnapshot;
```

结果是：一个快速的静态页面，却仍能显示昨天的活动；而且由于 token 作为 Worker secret 存储，客户端上没有任何密钥。既然这一切都放在[代码仓库](https://github.com/nglmercer/memelser-portafolio)里，作品集本身就成为了证据：Three.js/WebGL、带 TypeScript 的 Vue 3、Vize 与 Biome 工具链、Vitest 测试，以及 Cloudflare 上的边缘部署。
