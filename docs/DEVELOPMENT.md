# 开发、测试与部署

从项目根目录执行命令。推荐使用与 [GitHub Pages 工作流](../.github/workflows/pages.yml) 相同的 Node.js 24。普通构建与 Node 测试只依赖标准库。

## 构建前准备

克隆[年表仓库](https://github.com/Chrunge/Chinese-Dynasty-Timeline)到相邻目录 `../02-中国朝代时间线`。目录名不同时，在 PowerShell 里设置 `$env:DYNASTY_HISTORY_ROOT` 为年表仓库根目录的绝对路径。已发布的页面、完整离线包都可以独立打开。

## 日常工作

1. 写明这次修改的目标、涉及的卷和需要保留的链接。例如“调整某一时期的国名标注，其他年份的位置和缩放保持不变”。
2. 用 [架构说明](ARCHITECTURE.md) 找到代码边界，用 [资料手册](DATA.md) 找到资料和编号。改历史条目时核对年代、地望、人物参与和史源。
3. 修改源文件，为可独立判断的规则增加单元测试。同步更新资料口径、示例和相应的集成测试。
4. 重新构建并运行下面的校验。改动阅读界面、路由或加载策略时，加跑相关浏览器测试。
5. 比较源文件和 `dist/` 的差异，一并提交。推送前核对目标分支和 GitHub Pages 发布范围。

```sh
node build.mjs
node build.mjs --check
node --test
git diff --check
```

`--check` 只比较应生成的文件与现有内容。出现“不一致”时，先确认差异来自预期修改，再重新构建。架构检查会确认三种入口的脚本顺序、语法、阅读器数量、源码覆盖和指定的依赖边界。

## 同步和验证七份本地数据库

```sh
node build.mjs --sqlite
node build.mjs --check --sqlite
```

第一条同时生成网站与数据库，第二条只读核验。每个库会校验完整性、外键、记录正文和关联。生成器只更新带项目标识和对应库名的 SQLite 文件。日常构建不会刷新它们，修改资料后需重新执行第一条。本地库不提交，重新克隆后可用同一条命令恢复。

## 三类验收

| 范围 | 怎么验证 | 通过标准 |
| --- | --- | --- |
| [单元测试](../tests/unit) | `node --test` | 纪年、跨卷事件顺序、政权筛选、地图投影、状态和缓存按预期工作 |
| [集成测试](../tests/integration) | 同一命令 | 分卷和地名引用有效，七库可读，脚本和离线链接存在 |
| [浏览器测试](../tests/browser) | 单独执行下表脚本 | 页面实际可操作，关键链接、网络失败重试、后退和离线深链接通过 |

浏览器测试使用本机 Chrome 和 Playwright。没有 Playwright 时可在项目目录用 `npm install --no-save --package-lock=false playwright` 安装。截图写入本地 `.validation/`。以全站导航验收为例，执行 `node tests/browser/runtime-browser.mjs`。以下文件均在 `tests/browser/`。

| 文件 | 核对内容 |
| --- | --- |
| `runtime-browser.mjs` | 模拟网站子目录和本地文件访问，检查分卷、失败重试、前进后退、时间轴与按需加载 |
| `library-browser.mjs` | 七类检索、古今异名、同名异地、人物资料、跨卷跳转与来源 |
| `domains-browser.mjs` | 疆域分期、图例、来源和定位 |
| `journeys-browser.mjs` | 69 篇专题逐站巡查、播放、检索和重访 |
| `browser.mjs` | 城濮专题、桌面与窄屏、拖动和触控 |
| `west-browser.mjs`、`east-browser.mjs`、`han-browser.mjs`、`medieval-browser.mjs` | 西周、春秋战国、秦汉与三国至清，核对事件和三种桌面尺寸 |

## 两站共同修改资料

1. 在年表项目里修改分卷、传记或 `data/shared/`。运行 `node build.mjs`、`node build.mjs --check` 和 `npm test`。
2. 在地图项目里运行 `node build.mjs --sqlite`、`node build.mjs --check --sqlite` 和 `node --test`。无需复制资料文件或运行同步脚本。
3. 若原件已改而未重建，构建会指出过期文件。编号、地点或时期冲突时，对照两站原件再修正。单纯的分卷选图差异见[资料手册](DATA.md#两站如何核对)。
4. 发布时先提交并推送年表，等待年表检查通过，再推送配套地图。地图工作流只读年表 `master` 上的 `data/`、`dist/history-core.json` 和 `dist/release.json`。两站各自发布，年表推送不会自动改动已发布的地图。

## 发布、验收与恢复

[发布工作流](../.github/workflows/pages.yml) 在推送到 `master` 或手动触发后，检查已提交的静态网站，运行 Node 测试，再发布整个 `dist/`。浏览器验收由本地执行。站点使用仓库子路径，发布包保留两级资料目录 `packs/` 和 `history/`。离线包也需复制整个 `dist/`。

发布后核对[首页](https://chrunge.github.io/Chinese-Dynasty-Map-Timeline/)、[三国 238 年](https://chrunge.github.io/Chinese-Dynasty-Map-Timeline/three-kingdoms.html#year=CE238)、[孔子专题](https://chrunge.github.io/Chinese-Dynasty-Map-Timeline/journeys.html#route=confucius&step=1)和资料库。若有回归，在修复分支复现问题、补测试。需恢复旧版时，用 `git revert` 撤销相应提交，保持代码、资料和静态产物版本一致，再按同一流程验收发布。

## 地形和地理数据重建

[AWS Terrain Tiles / Mapzen](https://registry.opendata.aws/terrain-tiles/) 的 237 块高程栅格分三级绘制，使用 Web Mercator 投影。全国底图 `overview.webp` 为 6656 × 5120，列国图 `relief.webp` 为 4608 × 4096，中原局部 `central.webp` 为 3584 × 2560。`tools/geography/relief.py` 还生成全国和区域两张预览图。海岸线、省级界线及地名由 [tools/geography/geography.py](../tools/geography/geography.py) 转换成 `data/geography/geography.json`，构建时写入网页。

日常修改无需重建地形。重建时准备 Python、NumPy、Pillow、Shapely、pyshp，按顺序执行以下命令。下载文件按 [SHA-256 清单](../tools/geography/elevations.json) 校验。

```sh
python tools/geography/download.py
python tools/geography/relief.py
python tools/geography/hydrology.py
node build.mjs
```

[地形数据署名](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)

Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. Global ETOPO1 terrain data courtesy of the U.S. National Oceanic and Atmospheric Administration.
