# 七库与资料维护

在 `data/` 修改 JSON 或地理资源。构建时，分卷资料、快照和专题按稳定编号关联。网站与本地 SQLite 由同一批记录生成。直接改生成物会在下次构建时丢失。

## 资料清单

| 资料库 | 记录 | 如何识别 |
| --- | ---: | --- |
| [疆域](../data/territories) | 668 | 101 条分界或设治等图录、16 条西周分封、551 条有归属的分卷活动区。按卷和类型区分 |
| [政权](../data/polities) | 126 | 含地方势力。以全站编号关联，分卷名称、时期、都邑和旧编号见 `spans` |
| [人物](../data/people) | 715 | 以人物编号归集异名、生平、履历与出处 |
| [事件](../data/events) | 458 | 十二卷的 495 条记述按对照表聚合，`accounts` 保留分卷叙事与考据说明 |
| [专题](../data/topics) | 69 | 篇号对应站序、地点、路线和相关史事，共 496 站 |
| [地名](../data/places) | 769 | 包括都邑、专题站点与史事地点。同名异地保留独立编号 |
| [史源](../data/sources) | 1,542 | 按引用范围和原始书目编号计数。同一文献可在不同分卷分别引用 |

[自然地理资源](../data/geography) 提供地形、海岸、河湖及现代参照。疆域图录与活动区域的证据和精度不同，不能把所有色块都当作疆界。区域沿用其他分卷的归属资料时，取本卷起点时最后有效的归属和卷内变化。没有适用归属的地块不另建索引。

[政权对照](../data/polities/identities.json) 处理不同分卷共用同一旧编号的情况。例如曹国、曹操势力，以及后凉、后梁。事件和地址继续使用分卷旧号。更改对照后同时检查政权、事件和疆域三库。找不到明确引用编号的早期事件沿用原文考据说明。

## 查询本地数据库

运行 `node build.mjs --sqlite`，每个库目录会生成一个 `index.sqlite`。可以用 SQLite 工具打开。每库都有 `records(id,title,year,body)` 和 `relations(record_id,target_kind,target_id)`。正文保留完整 JSON，`year` 用于单年事件，跨期记录的年份见正文。关联是有方向的，可以按目标反查。

例如打开 `data/events/index.sqlite`，查询赤壁之战的两个分卷入口及其人物和专题。

```sql
SELECT id, title, year, json_array_length(body, '$.accounts') AS accounts
FROM records WHERE title = '赤壁之战';

SELECT target_kind, target_id
FROM relations
WHERE record_id = 'qin-han/liu-qh-067-ce208'
  AND target_kind IN ('people','topics');
```

跨库联查时，从项目根目录打开事件库，再附加人物库。以下查询只显示史事条目明确关联的人物。

```sql
ATTACH DATABASE 'data/people/index.sqlite' AS people;
SELECT e.title, p.title
FROM main.records AS e
JOIN main.relations AS r ON r.record_id = e.id
JOIN people.records AS p ON p.id = r.target_id
WHERE e.title = '赤壁之战' AND r.target_kind = 'people';
```

## 分卷与纪年

[分卷目录](../data/polities/volumes.json) 控制先后顺序和数据读取方式。构建时校验首尾衔接、任期和地点。下表以秦汉卷为例。

| 环节 | 资料与职责 |
| --- | --- |
| 纪年 | [秦汉快照](../data/events/snapshots/qin-han-timeline.json) 保存 38 条任期、26 项史事和对应书目。同步时解析实际承位日期引用 |
| 分期和政权 | [秦汉卷](../data/polities/qin-han.json) 指定起止、阶段、年表主体、政权与驻地变动。每条政权的起止都包含当年 |
| 地理资料 | [地名库](../data/places/gazetteer.json) 用稳定编号连接异名、今地、坐标、显示时段与[参考书目](../data/sources/historical-sources.json) |
| 版图 | [地区与归属](../data/territories/qin-han-lands.json) 按时间先后记录变化，地区可共用一组变化。归属为 `-` 时留白 |
| 史事与专题 | [史事](../data/events/qin-han-events.json) 用地名编号定位，`entry` 引用时间线编号，地图补入事件填写 `source`。秦汉专题按站引用史事，参考 [H02](../data/topics/H02.json) |
| 校验与渲染 | [数据装配](../tools/build/han-data.mjs) 连接各表，[分卷校验](../tools/build/volume.mjs) 核对时间、地名、归属与引用。[年份与政权计算](../src/domain/period.js) 由地图、专题和测试共用，[跨卷导航](../src/app/navigation.js) 管理年份与地点跳转 |

三国至清采用 `medieval`，由 [八卷数据装配](../tools/build/medieval.mjs) 读取各卷的分期、史事及同名的 `-timeline.json` 纪年快照。以[宋辽金](../data/events/liao-jin-song.json)为例，`events` 使用公元年份，专题保存在独立的 [topics](../data/topics) 目录。调整地点或年代后，年表与专题一起更新。八卷共有 344 条任期记录。上游将多件史事合为一条时，地图选其中一件按年定位，同组其他节点另行编写。专题用 `source` 指定站点书目，见 [Q08](../data/topics/Q08.json)。

- [地名](../data/places/medieval-places.json)记录时段、异名、今地和坐标。[政权](../data/polities/medieval-states.json)按年份列出名称和代表驻地。
- [地区](../data/territories/medieval-lands.json)记录色块和历次归属，按公元年份递增。修改共用地区会影响所有覆盖该年的分卷。补充书目见[参考文献](../data/sources/medieval-references.json)。

若采取单卷独立维护，可参照秦汉，在分卷目录登记 `chronology`，在 `tools/build/files.mjs` 登记资料编号，并提供同名的分卷、纪年快照、地区和事件文件。书写年份时显式使用“前221”或“公元25”。上游快照与内部计算沿用《中国朝代时间线》的连续坐标，前1年为 1，公元1年为 0，公元2年为 -1。链接中的正整数仍指公元前，公元年份使用 `CE` 前缀。旧三卷的原件保留原格式，经适配后共用计算和渲染。

### 资料库如何连接地图

```mermaid
flowchart TD
  A[中国朝代时间线] -->|按需同步| B[纪年与人物快照]
  B --> C[分卷装配与人物索引]
  D[地名与异名、分期、政权和史事] --> C
  C --> E[统一事件编号与日期]
  F[专题目录及每篇站点和路径] --> G[装配专题与核对史源]
  E --> G
  G --> H[生成地图、人物、史事与专题的双向引用]
  H --> I[十二卷年表与专题目录]
  H --> J[资料库索引、人物、专题、分卷底图和检索包]
  I -->|按需加载| J
```

| 编辑内容 | 维护位置和规则 |
| --- | --- |
| 人物 | [人物快照](../data/people/people.json) 从十套资料同步，750 条人物记录按编号合并为 707 项。[人物补充](../data/people/identities.json) 保存异名及地图独立收录的 8 人，包括徐霞客、马谡、拔都、旭烈兀和张巡。履历中的 `reference` 单列相关年表条目和年份，人物在场须另有依据。 |
| 史事 | [史事对照](../data/events/events.json) 的 `groups` 明列同一事件的各卷地址，`id` 须为其中之一。分卷原有链接保持独立。`details` 可加人物编号和日期。 |
| 时间 | [日期处理](../tools/build/chronology.mjs) 支持公历年、月、日及区间。用 `calendar: "gregorian"`、`from`、可选的 `to` 和 `approx`。15 件史事标到月或日。只有年份的条目保留编辑位置，旧历原文留在叙述里。 |
| 地名 | [地名对照](../data/places/locations.json) 以 12 组地点编号串联各卷的相关地名。先秦都邑从当年有效的政权驻地生成。异地同名分别保存，迁都时在对应分卷调整驻地与时段。 |
| 检索 | [资料装配](../tools/build/library.mjs) 编译双向引用和离线分包。[资料库界面](../src/search/library.js) 负责检索、人物详情与分包读取。 |

### 新增或校订专题

1. 在[篇目清单](../data/topics/index.json) 的 `files` 登记编号，新建同名 JSON。可参照[柏举之战](../data/topics/B15.json)或[辛亥革命](../data/topics/Q08.json)。填写 `id`、`title`、`tag`、`intro`、`categories`、`people`、`tracks`、`steps` 和 `paths`。无对应资料的列表用空数组。
2. 每站写明分卷 `volume`、主体 `actor`、出处 `source` 和史料标记 `kind`。用 `event` 引用本卷史事，可继承年份、标题、正文、地点和相关人物。先秦地点与书目见[共用资料](../data/topics/journeys.json)。缺少默认值时补齐 `year`、`site`、`heading`、`story`。站点年份使用内部连续坐标，从早到晚递减，同年可重复。
3. 站点 `people` 引用人物编号。`approx` 表示约年，`date` 可写阶段。`evidence` 可分别说明 `time`、`place` 与 `presence`。人物参与、指挥与本人抵达分别判断。
4. 在 `paths` 中用 `from`、`to` 指定站号，从 1 起算。`track` 是线索序号，从 0 起算。`type` 选 `journey`、`military` 或 `association`。前两类的 `certainty` 取 `inferred` 或 `documented`，关联取 `context`。每段 `sources` 引用篇内书目。没有关系的站点可不连，同地重访共用地点编号。
5. [专题地名和书目](../data/topics/topic-atlas.json) 收录分卷地名库之外的站点。每个地点需要坐标、今地说明和可供对照的现代城市。境外城市见[现代地点补充](../data/places/medieval-modern.json)。仅见于专题的地名会从资料库直接打开该站。
6. 选读专题用 `tag` 指定分组，`related` 列出对读篇号，构建时生成反向链接。路径可用 `via` 记录依次经过的地点，每项为地点名、经度、纬度。例见[玄奘西行](../data/topics/ST06.json)。采用欧亚底图的专题设置 `map` 为 `eurasia`。[欧亚河湖数据](../data/geography/eurasia.json) 随该专题加载。准备好 Natural Earth 缓存后可运行 `python tools/geography/eurasia.py` 重新生成。
7. [专题装配](../tools/build/journeys.mjs) 核对地点、时序、文献、路径和史事。[目录](../src/topics/catalog.js) 负责筛选与搜索，[阅读页](../src/topics/routes.js) 负责站点、图层和播放。更改站序后核对已有链接，并按[开发手册](DEVELOPMENT.md)验证。

## 先秦地图与自然地理

- [data/polities/west.json](../data/polities/west.json) 保存西周图的史事叙述、地望、王世说明和分期变化。`tools/build/west-data.mjs` 在构建时把它与纪年快照合并。
- [data/territories/west-fiefs.json](../data/territories/west-fiefs.json) 记录分封关系与补绘地区。[data/territories/east-lands.json](../data/territories/east-lands.json) 记录都邑与地区归属，按公元前年份从大到小排列，归属值 `-` 表示暂停着色。[data/events/east-events.json](../data/events/east-events.json) 按原史事编号定位。[data/events/chapters.json](../data/events/chapters.json) 保存分期与补入节点。
- [data/topics/atlas.json](../data/topics/atlas.json) 保存史事、列国、活动区域、水道和山名。坐标按经度、纬度排列。`xy` 表示地点，`label` 只调整国名排版。修改资料请保留现有标识，以便旧链接继续使用。
- [data/geography/landscape.json](../data/geography/landscape.json) 管理专题、史源、古湖泽、晋在河内的地块和现代水道补线。修改 [data/geography/coast.json](../data/geography/coast.json) 的岸带后，运行 `python tools/geography/hydrology.py` 重新裁切现代陆地并生成 `data/geography/hydrology.json`。该流程同时执行 `tools/geography/geography.py`。
