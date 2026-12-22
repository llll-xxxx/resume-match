# ResumeMatch 开发指南

ResumeMatch 是给求职者用的 Windows 桌面应用，界面以中文为主，匹配规则和改写建议主要面向英文简历。用户把一份 Word 简历用于多个岗位时，需要知道哪些经历已经符合职位描述（JD）、哪些只需调整措辞、哪些要求缺乏事实依据。应用把 JD 和简历并排展示，由用户逐条判断，最后导出独立的 `.docx`，并在申请表里跟踪进度。

**基础简历、项目副本和导出文件各自独立。** 基础简历保留上传时的原件和文本。每个申请项目绑定一个具体版本，单独保存自己的修改。导出时再把修改写入原件的副本。这样，同一份简历可以同时投给多家公司，更新基础简历也不会改变之前投递的版本。

使用方法见 [README.md](README.md)，环境、打包和 Word 验证命令见 [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)。读代码时，先看 [核心类型](features/resume-match/types.ts)，再在 [工作台](features/resume-match/ResumeMatchWorkspace.tsx) 中搜索 `createProject`、`openProject` 和 `exportResume`，就能串起一次申请的完整流程。

[首次运行](#第一次运行) · [按需求找代码](#按需求找代码) · [业务流程](#从导入简历到投递) · [三色匹配示例](#关键词为什么会变色) · [模型调用](#网络请求与模型服务) · [本地存储](#本地数据如何保存) · [验证与发布](#怎样验证改动)

## 项目是怎样演变的

| 阶段 | 做了什么 | 解决的问题 |
| --- | --- | --- |
| 网页原型到本地匹配 | 从 JD 和 Word 对照编辑起步，后来取消了由模型自动提取关键词的做法，移除关键词黑名单，改用本地词库，允许手动补词、集中确认归类 | 相同输入和词库可以复现匹配结果，基础匹配无需密钥，用户能控制个人词库收录什么 |
| 编辑与桌面版 | 统一经历条目（界面称 Bullet）的编辑入口，保留原 Word 样式，加入 Electron、SQLite 和 Windows 安装包 | 用户能反复打开项目，沿用自己的简历模板，日常编辑不依赖托管服务 |
| `v0.1.1-beta`（`ede21fc`） | 加入申请看板、Excel 导出和按关键词概念组织的 Bullet 素材库 | 同时管理多份申请，复用已经核实过的经历和措辞 |
| 该标签之后的工作区代码 | 增加基础简历分类、版本与归档，调整看板列和漏斗展示，完善地点识别、重命名联动和跨格式文本替换 | 区分不同求职方向，保留旧申请的依据，减少重复录入和改字引起的格式变化 |

本文覆盖上述工作区代码。`package.json` 的版本号仍为 `0.1.1-beta`。核对安装包行为时，以对应标签的源码为准。排查本地行为时，先看 `git status --short` 和 `git diff`，未跟踪的新模块和测试也可能已经被引用。

## 第一次运行

使用 Node.js 22.13.0 或更高版本和 npm。首次检出运行 `npm ci`。项目采用 React 19、严格模式 TypeScript 和 Tailwind CSS 4，沿用 Next.js 的页面与路由约定，由 Vinext、Vite 和 Cloudflare 插件构建。启动命令以 [package.json](package.json) 为准。

| 目的 | 命令与实际环境 |
| --- | --- |
| 调整页面、验证本地匹配 | `npm run dev`，本机默认访问 `http://localhost:5173/`。浏览器没有桌面桥接，初始数据为空，刷新后项目会丢失，导出走浏览器下载 |
| 验证保存、重启、密钥和本机文件 | `npm run desktop:dev` 或双击 `start-resume-match.cmd`。[启动脚本](scripts/electron-dev.mjs) 会启动或复用 5173 端口上的页面服务，再通过 `RESUME_MATCH_DEV_URL` 交给 Electron |
| 预览生产构建 | `npm run build` 后执行 `npm start`，由 Wrangler 本地运行 Worker。这条路径不启动 Electron |
| 验证 Windows 分发包 | `npm run desktop:pack` 生成解包目录，`npm run desktop:build` 生成 NSIS 安装包，输出到 `release/`。安装版由 [electron/server.mjs](electron/server.mjs) 在 `127.0.0.1` 随机端口加载 `dist/server/index.js` 和 `dist/client/` |

**桌面开发版与安装版默认共用当前用户的数据。** 启动就可能执行数据库迁移、整理旧记录并自动保存。测试迁移、删除或归档时，先关闭已有实例，用虚构数据和独立目录。在仓库根目录的 PowerShell 中可以这样启动一次测试环境。

```powershell
$originalLocalAppData = $env:LOCALAPPDATA
try {
    $env:LOCALAPPDATA = Join-Path $env:TEMP ("resume-match-" + [guid]::NewGuid().ToString())
    Write-Output $env:LOCALAPPDATA
    npm run desktop:dev
} finally {
    $env:LOCALAPPDATA = $originalLocalAppData
}
```

这段命令只临时改变当前进程及子进程的环境变量。复测重启时复用第一次输出的目录。Word 默认导出位置仍在系统“文档”目录，测试前可在“设置 → 导出与命名”另选目录。

## 按需求找代码

[app/page.tsx](app/page.tsx) 只导出 `ResumeMatchWorkspace`。应用在同一页面内通过 `view` 切换申请项目（`applications`）、基础简历（`resumes`）、Bullet 素材库（`favorites`）和编辑区（`workspace`）。进入编辑区后，`projectReady` 决定显示新建表单还是双栏编辑器。返回列表只切换视图，不能据此判断编辑状态已清空。

下表中工作台指 `features/resume-match/ResumeMatchWorkspace.tsx`。新增界面优先放进同目录的 `components/`，跨组件状态和操作由工作台协调，纯业务规则放在 `domain.ts` 或独立模块。全局 UI 基础组件在 `components/ui/`，与业务组件分开维护。

| 要改的内容 | 从这里开始 | 还要检查 |
| --- | --- | --- |
| 简历分类、导入、版本选择 | [LibraryPage.tsx](features/resume-match/components/LibraryPage.tsx)、[ProjectSetup.tsx](features/resume-match/components/ProjectSetup.tsx)、[resume-family.ts](features/resume-match/resume-family.ts) | 工作台的 `handleResumeUpload`、`setResumeArchived`、`deleteResumeFamily` 和数据库版本元数据 |
| JD 抓取、公司、岗位方向、地点 | [extract-jd/route.ts](app/api/extract-jd/route.ts)、[location.ts](features/resume-match/location.ts)、[domain.ts](features/resume-match/domain.ts) | 新建时的 `createProject`、加载旧项目时的 `normalizeApplicationProject`、看板手动编辑 |
| 申请表、排序、漏斗、导出列 | [ApplicationDashboard.tsx](features/resume-match/components/ApplicationDashboard.tsx)、[application-xlsx.ts](features/resume-match/application-xlsx.ts) | `updateApplicationProject`、[constants.ts](features/resume-match/constants.ts)、`tracking_json` 的读写 |
| 关键词提取、颜色、覆盖率、高亮 | [keyword-lexicon.ts](lib/keyword-lexicon.ts)、[keyword-matcher.ts](lib/keyword-matcher.ts)、[KeywordUi.tsx](features/resume-match/components/KeywordUi.tsx) | `domain.ts` 的归一化和重新匹配、工作台的 `renderJdText`、简历侧的高亮范围 |
| 修改经历、复用历史、撤销 | 工作台的 `applyYellow`、`applyRed`、`applyUserDraft`、`applyHistoricalRecommendation` | `rememberUndo`、`recordBulletHistory`、`adaptHistoricalBullets` 和版式校验 |
| Word 预览、格式、文件名 | [WordResumePreview.tsx](features/resume-match/components/WordResumePreview.tsx)、[docx.ts](features/resume-match/docx.ts) | `buildResumeDocx`、`resolveExportName` 和主进程的 `desktop:export-document` |
| 模型连接、提示词、响应解析 | [lib/llm.ts](lib/llm.ts) 和 [模型路由](app/api/llm) | 前端 `ProviderId`、`PROVIDER_OPTIONS`、工作台设置、请求与预取逻辑 |
| 布局、弹窗或表格 | [globals.css](app/globals.css) 引入 [project-setup.css](app/project-setup.css) 和 [library-overrides.css](app/library-overrides.css) | 同一选择器可能有多处定义。检查最终生效的样式、滚动区域和桌面最小窗口 1120 × 720 |
| 保存、迁移、系统对话框 | [desktop-storage.ts](lib/desktop-storage.ts) → [preload.cjs](electron/preload.cjs) → [main.mjs](electron/main.mjs) → [database.mjs](electron/database.mjs) | 渲染进程的接口类型、IPC 通道、主进程处理函数以及无桌面桥接时的行为 |

## 从导入简历到投递

### 简历分类与项目副本

`ResumeFamily` 是用户自定义的分类，例如 PM、Strategy。分类可为空，因此分类列表单独保存在设置 `resumeFamilies` 中。`ResumeVersion` 对应一次上传，`familyId` 表示归属，`previousVersionId` 记录前一版，`archivedAt` 表示归档。版本显示原文件名，改分类名不改文件名。

上传同类新版会归档该类当前版本，恢复旧版会归档同类其他在用版本。资料库里的“切换版本”只改变正在查看的文件。“新建申请”用 `latestActiveResumeByFamily` 按数组顺序取各分类最后一个未归档版本。不要按 `uploadedAt` 排序，它是本地化的展示文本。

例如，项目 A 使用 PM v1，随后上传 PM v2。项目 B 选择 PM 分类就会用 v2，A 仍凭 `resumeId` 打开已归档的 v1，并恢复 A 自己的 `resumeTexts`。只要 A 还在，工作台就会阻止删除 v1 或整个 PM 分类。这项检查由应用完成，数据库没有相应的外键约束。

### 职位来源与申请记录

`createProject` 优先读取粘贴的正文，仅在正文为空时向 `POST /api/extract-jd` 发送链接。路由读取招聘页的 JSON-LD `JobPosting`，有 Amazon Jobs 和 Google Careers 专门逻辑，也能从 HTML 正文提取文本。需登录、依赖脚本加载或限制访问的页面可能读取失败，保留粘贴入口。修改抓取时保留 URL 和重定向目标检查、超时及错误提示。

公司名称、岗位方向、地点都有推断规则。`resolveJobLocation` 主要识别美国城市和州名，已有具体地点优先，信息为空或只有美国国名时再从 JD 补全。默认项目名为 `YYYYMMDD_公司_职位`。只有新旧名称均符合该格式时，`projectFieldsFromRenamedName` 才把变更的公司或职位同步到结构化字段，避免把自定义标题误当成职位。

`ApplicationProject` 还承载看板中“手动新增”的纯跟踪记录。这类记录没有简历和 JD，也不进入编辑器或“最近申请”。内存中用 `trackingOnly` 区分，当前 `saveProjects` 没有将它写入 `tracking_json`，重载依靠 `normalizeApplicationProject` 识别名称后缀 `_Manual application`。改命名规则时要一起验证旧记录。

- **阶段与结果分开保存。** 阶段依次为 `editing → exported → applied → assessment → interview`。导出成功只把 `editing` 推进到 `exported`，再次导出不会让已投递项目退回。进入投递及后续阶段时补齐申请日期和默认结果 `in_process`，也可以登记 `offer`、`rejected` 或 `withdrawn`。退回前两个阶段会清空日期和结果，保留已记录的里程碑。
- **漏斗和 Excel 共用筛选结果。** `visibleProjects` 决定表格和导出行的顺序与范围。漏斗按当前阶段累计申请数，例如进入 Interview 的申请也计入 Applied 和 Assessment。Offer 按当前结果计数。历史里程碑 `milestones` 不参与计算。Excel 仍包含看板上未展示的用工类型、优先级、简历和覆盖率。调整列顺序时检查职位链接所在的 B 列、覆盖率所在的 N 列、列宽及自动筛选范围。

### 关键词为什么会变色

`conceptId` 关联同一概念的不同说法、个人词库和历史素材。`Keyword.id` 用于当前项目的操作和选中状态。`scanKnownKeywords` 在 JD 中扫描词库，每个概念优先保留较长的命中表达，再按出现位置排列。`matchConceptToResume` 先找相同表达和词形变化，再查同概念的其他说法。

用下面两句虚构文本即可复现三种颜色。将第一句作为 JD，第二句单独写入一个 Word 段落，在没有自定义词条的新环境中创建项目。

> Track market trends, market intelligence and pricing.
>
> Analyzed a market trend and delivered market insights for a new product.

| JD 词语 | 简历中的依据 | 完成匹配后 |
| --- | --- | --- |
| market trends | market trend | 绿色，单复数变化算覆盖 |
| market intelligence | market insights | 黄色，同概念的另一种表达，由用户判断能否替换 |
| pricing | 没有匹配的表述 | 红色，可以忽略、手动编辑、复用素材或请求改写 |

`keywordCoverage` 用绿色项数除以未忽略项数，四舍五入为整数百分比。上例为 33%，忽略 pricing 后为 50%。空列表为 0%，非空列表全部忽略为 100%。这个数衡量选定词的覆盖程度，不能预测招聘系统的筛选结果。导出允许保留未处理项。

修改匹配逻辑时，区分以下三个环节。

1. **首次扫描和恢复项目。** `runInitialKeywordScan` 扫描 JD 后调用 `normalizeStoredKeywords`，打开旧项目也会执行该兼容逻辑。缺少完整 `yellowEdit` 等信息的黄色项会先变红，编辑区随后根据正文重新匹配，可能恢复为黄色。排查颜色变化时应同时查看这三步的输出。
2. **编辑和重新匹配。** `rematchKeywordsLocally` 只复查已有列表，跳过 `ignored` 和 `userApproved`，对已有黄色项保留状态、更新匹配文本。“无需调整”会人工标绿，“不是关键词”会移除该项。“恢复原始简历”重置项目文本，仍沿用当前关键词集合。
3. **手动补词和词库升级。** 划选 JD 先查本地词库，未知词暂存到 `manualTerms`。重新匹配时可以批量请求归类，用户确认后才以 `manual` 来源写入个人词库。修改内置词条时同步更新 `KEYWORD_LEXICON_VERSION`，否则已有用户会继续读旧词库。`upgradeCurrentLexicon` 合并新基础词条并保留手动词条。尽量保持概念 ID 稳定，避免历史记录失去关联。

### 改写、素材复用与撤销

素材库按概念和规范化后的全文去重，记录基础简历中命中的条目，以及经编辑弹窗采用的手动、模型和同义词版本。直接在预览里敲字会修改项目文本，不会逐次写入素材库。根据已有素材再编辑时，可以只改当前项目、更新原记录或另存一个版本。

`adaptHistoricalBullets` 按概念找记录，优先展示使用次数多、更新较近的版本。只有 `sourceText` 在当前简历中能唯一定位时才推荐，缺失该字段的旧记录才拿历史正文定位。原句已改或出现两次都要跳过，不能凭保存的 `sourceIndex` 覆盖另一段经历。采用前还会复查目标文本。

撤销和重做使用当前项目的文本与关键词快照，最多保留 20 步。连续键入时，两次输入间隔超过 750 毫秒才会记录下一步。新建或打开项目会清空撤销栈。素材库、申请进度和已导出的文件不随撤销回退。

### Word 版式与导出

1. **导入。** Mammoth 提取非空文本行，作为 `ResumeVersion.texts`。原文件另存，加载到前端时为 `docxBase64`。项目的 `resumeTexts[i]` 要和原文 `texts[i]` 对齐，候选条目、预览和导出都依赖这一关系。
2. **预览。** `docx-preview` 渲染原件，按原文给段落标记 `data-resume-index`，再填入项目文本。采用建议和写入弹窗草稿时，`fitsOriginalLayout` 用同宽隐藏副本对比段落高度，定位不到段落时回退到字符数。直接编辑预览时，超行会显示提示。预览页数仍需用 Word 核实。
3. **导出。** JSZip 打开原件副本，`replaceTextInWordXml` 只修改 `word/document.xml`。预览与导出各有一套文本替换代码，都会保留公共前后缀，跨多个格式片段时尽量把新文字写入重叠最多的片段。改动任一侧都要核对另一侧，尤其是斜体标签紧接普通正文的情况。
4. **保存。** 命名模板默认 `{projectName}`，还支持 `{company}`、`{jobTitle}`、`{date}`。桌面端先查导出历史，再检查目标目录中的实际文件，重名追加 ` (2)` 等序号。Excel 另走系统“另存为”对话框。

**已知边界。** 缺少原件时仍能显示文本，但不能按原格式导出。XML 替换按首个包含原文的段落定位，找不到会跳过，清空整段时 `buildResumeDocx` 会回退到原文。相同句子出现多次也要单独检查。`applyYellow` 的普通替换分支会遍历所有段落，但只校验目标段落的版式。最终确认框由 `finalCheckPassed` 控制，现有 [校对模块](lib/resume-proofreader.ts) 有单独测试，当前导出流程没有调用它。

## 网络请求与模型服务

粘贴 JD、提取已知词、计算覆盖率、应用本地近义词和导出 Word 都不依赖模型。**配置密钥和模型后，创建、打开或重新匹配项目时可能自动为红色项请求改写，产生外部调用和费用。** 验证离线流程时使用未配置模型的独立环境。用链接读取 JD 也需要联网。

前端通过 `x-llm-api-key` 请求同源 API，路由再调用所选服务商。JD、简历和补充素材作为待处理数据传入，模型无权替用户写入简历或确认词库变更。

| POST 接口 | 输入与处理 |
| --- | --- |
| [`/api/llm/models`](app/api/llm/models/route.ts) | 验证服务商密钥、筛选文本模型、返回推荐模型。也允许用户手动填写模型 ID |
| [`/api/llm/classify-terms`](app/api/llm/classify-terms/route.ts) | 发送待归类词、对应的 JD 上下文和概念目录。服务端核对返回的概念 ID，前端由 `confirmConceptReview` 提交用户确认的归类 |
| [`/api/llm/rewrite`](app/api/llm/rewrite/route.ts) | 发送目标关键词、JD、候选经历或用户草稿。默认 `augment` 补充表述，手动润色用 `replace`。检查目标下标、关键词、长度、原有数字和重复建议，返回建议或提示补充依据 |

`relevantResumeLines` 根据英文动作词、成果和相关性筛选最多三条候选经历，尽量排除联系方式、教育背景等内容。`prefetchRedRewrites` 用两个并发任务处理建议不足三条且没有同概念历史记录的红色项。打开条目时会再查能否复用素材。由于不同项目可能生成相同的关键词 ID，切换项目时要让旧的预取结果失效，并清理尚未完成的请求缓存。

路由最多尝试两轮凑齐 3 至 5 条有效建议。没有有效建议时可返回追问，仅有 1 至 2 条通过时会报错。数字校验只检查原有数字字符串是否仍出现，无法证明新内容属实。模型服务的协议差异集中在 `generateJSON`，其中 OpenAI 走 Responses，Anthropic 走工具调用，其余走 Chat Completions。排查 DeepSeek 空响应、截断或无效 JSON 时还要看这一层的重试。

## 本地数据如何保存

桌面主进程以 `%LOCALAPPDATA%\ResumeMatch\` 为根目录。设置中的“本地数据”显示实际位置。网页通过 `window.resumeMatchDesktop` 调用预加载脚本暴露的有限接口。新增桌面能力时保留上下文隔离、沙箱、IPC 来源校验和参数检查，普通组件不直接调用 Node 文件系统。

| 位置 | 保存的内容 |
| --- | --- |
| `data/database/resume-match.sqlite3` | `node:sqlite` 管理的数据库，启用 WAL。包含 `resumes`、`applications`、`bullet_history`、`app_settings`、`export_history` 和迁移记录 |
| `data/files/resumes/<id>/original.docx` | 按具体版本保存的原件副本，数据库只记录相对路径和提取文本。备份或迁移前关闭应用，连同数据库一起保留整个 `data/` |
| `api-credentials.json` | 按服务商保存经 Electron `safeStorage` 加密的密钥。连接成功后，前端也将密钥放在本次会话的 `sessionStorage`。一般设置表只保存模型选择等配置 |
| `runtime/` | Electron 用户数据目录，与业务数据库分开 |

**三个集合按完整列表保存。** `saveResumes`、`saveProjects` 和 `saveBulletHistory` 都会删除数据库中未出现在传入列表里的记录。移除简历还会删除其原件副本。筛选结果、当前一行或加载失败时的空数组都不能直接传给这些保存接口。

1. 启动时工作台加载快照和密钥，升级词库，用 `migrateInitialResumeCategories` 兼容早期导入的几份简历，再用 `normalizeResumeFamilies` 补齐分类信息。简历、项目、素材和词库加载完成后才把各自的 `*StoreReady` 设为真，防止初始空列表覆盖已有数据。
2. 编辑中的 `resumeTexts`、`keywords`、`manualTerms` 等状态通过 `useEffect` 按 `activeProjectId` 写回 `projects`。看板直接调用 `updateApplicationProject`。新增两处都能修改的字段时，检查切换视图、重开项目后是否会用旧值覆盖新值。
3. 集合变动后先通过 `stage*` 把整份快照交给主进程，再延迟 200 毫秒保存简历和素材、250 毫秒保存项目。窗口关闭和退出前由 `flushStagedData` 补写。设置走独立的 `saveSetting`。

**增加持久化字段时**，沿 `types.ts`、新建默认值、旧记录归一化、界面编辑、数据库写入与读取、导出这条路径逐项检查。申请扩展字段和简历版本信息分别显式写入 `tracking_json`、`metadata_json`，只改 TypeScript 类型会导致重启后丢值。修改表结构时在 `schema_migrations` 后追加事务迁移，现有 1 至 4 依次建立基础表、素材库、申请跟踪字段和简历版本元数据。用临时数据库验证首次建库、旧库升级和再次打开。

## 怎样验证改动

`npm test` 按 [package.json](package.json) 显式列出的顺序运行独立 TypeScript 脚本。新增测试要加入命令。单跑示例为 `node --experimental-strip-types scripts/keyword-matcher.test.ts`。Node 直接加载的运行时依赖使用相对路径和明确的 `.ts` 扩展名，前端的 `@/` 别名由构建工具解析。

| 改动范围 | 对应的 `scripts/` 测试 | 自动测试之外还需确认的行为 |
| --- | --- | --- |
| 词库、匹配、素材 | `keyword-matcher.test.ts`、`bullet-history.test.ts` | 用上面的三色示例检查忽略、恢复和重开。验证 `A/B testing`、`P&L ownership` 不会只凭最后一个词命中 |
| 项目和简历版本 | `resume-versions.test.ts`、`project-name.test.ts`、`job-location.test.ts` | 用同一分类的两个版本建不同项目，关闭后重开，核对旧项目的原件、修改和归档状态 |
| 申请表与 Excel | `application-xlsx.test.ts` | 混合普通项目和手动记录，筛选后对照漏斗数字、Excel 行数、职位链接和百分比 |
| Word 与校对 | `docx-format.test.ts`、`resume-proofreader.test.ts` | 用带混合格式的虚构简历测试编辑、撤销、重做、同名导出。在安装 Word 的 Windows 上用 [验证脚本](scripts/verify_docx_with_word.ps1) 核对分页 |

提交代码前按开发说明运行 `npm run lint`、`npm run typecheck`、`npm test` 和 `npm run build`。涉及模型或抓取时，用模拟响应覆盖超时、无效数据和切换项目后的迟到响应。涉及桌面接口时，在 Electron 中检查重启后数据能否恢复。测试脚本通过不能代替上述界面和文件验证。

[Windows 发布工作流](.github/workflows/release-windows.yml) 由推送 `v*` 标签或手动指定已有标签触发，执行检查、构建并发布安装包。含连字符的标签会标成预发布。普通开发验证用本地构建即可。测试和日志中不要使用真实简历、申请记录或密钥。提交前排除 `.env*`、测试数据库、导出文件、`dist/`、`release/` 和本机运行状态。
