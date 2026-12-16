# 断章取义 · Random-Lit-Feed

> ### 👉 [点击进入在线网页版 · Open Live App](https://xyfranzi.github.io/random-lit-feed/)
> `https://xyfranzi.github.io/random-lit-feed/`

[简体中文](#chinese) · [English](#english)

<a id="chinese"></a>

**「断章取义」专注于本地 EPUB 阅读与摘录，不提供云端账号、社交网络或通知功能。** 它将导入的无 DRM EPUB 拆分为自然段落和章节，以社交媒体风格的信息流呈现，支持匿名阅读、本地点赞、私人书评、收藏式书评列表及导出。

## 主要交互

首次打开「片段漫游」默认匿名。点击「导入 EPUB」或将文件拖到导入区，可一次选择多本无 DRM 的 EPUB。已有藏书后，首页的「导入书籍」和「我的书架」都能继续添加。导入至少两位不同作者的作品即可猜作者。

- **片段漫游**：每次在顶部增加最多 10 条，保留原来的顺序。刷新提示可跳回上次阅读位置。滚动到底部自动补充 6 条。放大镜用于搜索原文，标题栏可直接切换匿名显示。点阅读偏好可调整随机方式和参与书籍。
- **随机方式**：默认为均衡穿插，每轮随机打乱书籍顺序。自然穿插按每本书的片段数平方根加权，降低连续抽中同一本书的概率。按片段随机从展示次数最少的候选片段中等概率抽取。导入参与阅读的书会自动刷新一批，并为该书保留一个位置。每本书按片段展示次数优先抽取较少出现的内容，同一批里不会重复抽取同一本书的相同文字。
- **两种身份模式**：显示作者与匿名阅读。片段漫游匿名模式可以直接「揭晓出处」，也可以先从参与阅读的书里猜作者或书名。揭晓后点出处卡片即可从原文继续阅读。右栏按整个书架统计片段、藏书、书评与喜欢。
- **喜欢与评论**：喜欢按原文片段而不是帖子保存；评论是**仅自己可见的书评**，不会发布给其他人。可从“我的书评”统一浏览、编辑、删除，或导出笔记。
- **盲读章节**：默认匿名，作者显示偏好与片段漫游分别保存。右侧章节目录默认收起，匿名时展开只显示序号。盲读直接显示全文，可随机换一篇，或按上一章、下一章顺序阅读。计数按阅读单元计算，较长章节可能分成多段。新版保留 EPUB 原始顺序。旧数据按文件名和段落位置排序，顺序异常时可重新导入同一份 EPUB。
- **文字回声**：可以输入词句、随机选段，也可从帖子、盲读或选中文字进入。以书中片段为起点时可以限定同一本书或其他书籍。结果基于本地字词重叠匹配。
- **上下文**：卡片里可以展开相邻段落或跳到同一章的阅读单元。
- **书架**：导入任意结构合理的无 DRM EPUB，保存书籍信息及文本索引。启发式排除目录、脚注、页码等，不能保证所有出版社的排版都能完整正确处理。
- **备份**：书架提供完整 JSON 备份与恢复（包含书籍文本、feed 历史、点赞、评论）；笔记导出不能用于恢复书库。

## 导出阅读笔记

在「我的书评」里可以按书筛选。选书后只显示和导出这本书的书评，勾选同时导出喜欢时也只包含这本书的记录。点「全部书籍」可清除筛选。

书架的删除确认框会列出本书的书评和喜欢数量。有笔记时可先导出本书的 Markdown 文件。导出不会自动删除书籍。书签和阅读进度请用「备份全部数据」保留。

在「我的书评」或「我的喜欢」展开「导出笔记」。默认导出当前栏目的内容，勾选「同时导出书评和喜欢」即可合并。导出文件保存在本机，包含书名与作者，即使阅读时开启了匿名模式。

- 「合为一篇」生成一个 Markdown 文件，按书分组。「每本书一篇」生成 ZIP，每本书对应一个 Markdown 文件。每本书内按记录时间从新到旧排列，没有时间的旧划线放在最后。没有选定引文的书评附原文开头最多 180 个字符。
- [Notion](https://www.notion.com/help/import-data-into-notion) 在「设置 → 导入」选择「文本和 Markdown」导入单文件，或选择 ZIP 批量导入。
- [Obsidian](https://help.obsidian.md/import/markdown) 可直接把 Markdown 文件拖入笔记库。导出 ZIP 时先解压。
- 单独导出书评时也可选 JSON，保留原有结构化数据。需要恢复整套书库时，请使用书架里的完整备份。

## 读整本与回声

- 从书架封面、片段详情的「阅读原文」或盲读末尾的「继续读这本书」进入阅读器。手机底栏的「我的」包含书架、喜欢和书评。
- 桌面端右栏显示目录，可从顶部切换到全书搜索、书签与喜欢或排版。阅读进度自动保存。选中正文点「喜欢」即可把原句加入「我的喜欢」，也可寻找回声或给已索引的段落写书评。旧划线会自动显示在喜欢列表中。
- 阅读器按 EPUB spine、目录和标题重新排版，显示书内常见格式的位图。它不运行书内脚本，不加载外部资源。复杂表格、固定版式、矢量图和出版社样式可能无法完整还原。
- 旧书可以先用本地文本阅读，在阅读器顶部或书架管理菜单关联同一份 EPUB。按文件哈希核对，原有书评、点赞和片段 ID 保留。
- 回声页面可点击共同用词或「继续回声」，点击路径中的文字回到前面的起点。最近 30 条不同的探索保存在本机，可清空。
- 新版完整备份包含原始 EPUB、封面、进度、书签、喜欢及探索记录，文件可能较大，请妥善保管。仍能导入旧版备份。恢复会替换当前书库的全部内容。

## 技术架构

React 19 + TypeScript + Vite + vite-plugin-pwa；JSZip + DOMParser 解析 EPUB（依据 OPF spine 的实际阅读顺序）；Dexie/IndexedDB 本地持久化；lucide-react 图标。无后端、无数据库服务器、无 LLM API。文件处理全部在当前设备浏览器中进行。

## iPhone / iPad

用 Safari 或 Chrome 打开已部署的 HTTPS 地址（如 [https://xyfranzi.github.io/random-lit-feed/](https://xyfranzi.github.io/random-lit-feed/)），点击底部「分享 → 添加到主屏幕」即可作为独立应用使用。不同设备的 IndexedDB 不自动同步，需通过“完整备份 / 恢复”手动迁移。

## Windows 启动

需 Node.js 20.19+ 或 22.12+（推荐 LTS 22）及 npm。

```powershell
npm install
npm run dev
```

打开终端显示的地址（一般 http://localhost:5173）。

生产构建：`npm run build`，测试：`npm test`。

## 界面语言

默认中文。在桌面侧栏、手机顶部或阅读器的排版面板点击 English（手机上为 EN）或中文即可切换，选择保存在当前浏览器。书籍原文和个人笔记保持原样。支持导入旧版格式的备份。

## 数据注意事项

此工程使用浏览器数据库 `litreels-local-v1` 保存本地数据。删除书籍会同时删除对应的片段、评论、点赞和 feed 帖子。清理浏览器数据可能丢失全部个人记录，务必定期创建完整备份。

## 已知限制

- EPUB 只保存可抽取的文字与来源位置，不保存 EPUB 内的图片、排版和字体；章节超长时按自然段拆分为较短阅读单元。复杂 XHTML 的脚注、目录、题头还可能漏过滤。
- EPUB 可能有数字版权管理（DRM），本项目不提供解锁功能。
- 诗歌的行分隔取决于 EPUB 源码对 `<br>`/段落的使用方式；极短的诗行也可能形成单独片段，未来可增加针对诗歌的“整首抽取”。
- 本地浏览器存储可能被清理或在设备紧张时被回收。
- 书评不公开，未实现多人评论或点赞计数；「喜欢」是你的私人状态。
- 尚无后台 Web Push 通知，也不计划在当前版本加入。

---

<a id="english"></a>

# Random-Lit-Feed

**Live App:** [https://xyfranzi.github.io/random-lit-feed/](https://xyfranzi.github.io/random-lit-feed/)

**Rediscover the words inside your own books.** RandomLitFeed is a local-first EPUB reading and annotation app. It turns DRM-free EPUBs into passages and chapters that you can explore through a social-media-style feed, blind chapter reading, and a full-text reader.

> RandomLitFeed focuses on local EPUB reading and annotation. It does not provide cloud accounts, social networking, or notifications. Books and personal notes stay in the current browser and are not uploaded to a server.

## Features

- **Random passage feed:** Import one or more EPUBs and rediscover their passages. Read anonymously, reveal the source, guess the author or title, view surrounding context, like passages, and write private reviews.
- **Three sampling styles:** Balanced interleaving, natural interleaving, or passage-level random selection. Less-seen passages are prioritized, and duplicate passages are avoided within a batch.
- **Blind chapter reading:** Read complete chapters anonymously, choose another chapter at random, or move through the book in order. Reveal the source and open the full reader whenever you like.
- **Full-text reader:** Follow the EPUB reading order with automatically saved progress, a table of contents, full-book search, typography controls, bookmarks, and text likes.
- **Text Echoes:** Start with entered text, a random passage, or a text selection to find passages with overlapping words. Limit results to the same book or other books.
- **Private reviews and likes:** Personal records stay on this device. Browse, edit, delete, or export them; they are never published to other users.
- **Note export:** Export reviews and likes as Markdown, a ZIP containing one Markdown file per book, or structured review data in JSON. Filter by book before exporting.
- **Full backup and restore:** Back up and restore books, original EPUB files, reading progress, bookmarks, likes, reviews, and exploration history. Older backups can also be imported.
- **Chinese and English, themes, and PWA:** Switch between Chinese and English, light/dark/system themes, and deploy over HTTPS for installation on an iOS Home Screen.

## Getting started

### Requirements

- Node.js **20.19+** or **22.12+** (a supported LTS release is recommended)
- npm

### Install and run in development

```powershell
npm install
npm run dev
```

Open the local URL printed in the terminal, usually `http://localhost:5173`. The Vite development server listens on `0.0.0.0`, so it can also be accessed from other devices on the same network.

### Build, preview, and test

```powershell
npm run build
npm run preview
npm test
```

- `npm run build` runs the TypeScript project build check and creates a production build in `dist/`.
- `npm run preview` serves the production build locally.
- `npm test` runs the test suite with Vitest.

## How to use

### Import books and explore passages

On first launch, choose one or more files with **Import EPUB**, or drag them onto the import area. Add more books from the shelf at any time. Only DRM-free EPUBs are supported. Importing, parsing, and storage happen in the current browser on your device.

The passage feed can show sources or keep them anonymous. Its sampling styles are:

- **Balanced:** Shuffle the book order in each round.
- **Natural:** Weight books by the square root of their passage counts, reducing consecutive passages from the same book.
- **Passage random:** Select randomly among candidate passages with the fewest previous impressions.

Refresh to add up to 10 new passages at the top; scrolling down loads older passages. Search the text, open surrounding context, reveal a source, or continue in the full reader. Import books by at least two different authors to guess the author or title.

### Reading, reviews, and Text Echoes

- Open the full reader from the shelf, a passage source, or a blind-reading chapter. Progress is saved automatically. Use the table of contents, search, font/line-spacing/width controls, bookmarks, and likes on selected text.
- Start a Text Echo from selected text in a passage or the reader. Results use local word-overlap matching; no LLM or external search service is used. Up to 30 recent explorations are stored locally.
- Reviews are private notes visible only in this browser. Manage and export them from **My Reviews** or **My Likes**.
- Filter note exports by book and create one Markdown file, a ZIP with one Markdown file per book, or JSON review data. Markdown files can be imported into [Notion](https://www.notion.com/help/import-data-into-notion) or added to [Obsidian](https://help.obsidian.md/import/markdown).

### Backups and moving between devices

Use the full-backup option on the shelf to preserve all app data. Backups include the original EPUBs and can be large; store them somewhere safe. Restoring replaces the entire current library. Markdown and JSON note exports are not full-library backups.

To move data between devices, create a full backup on the old device and restore it on the new one. IndexedDB data is not synchronized automatically between devices.

## Privacy and data

- There is no backend, cloud account, server database, or third-party AI API. Books and personal notes are not uploaded.
- Books, passages, reading history, progress, bookmarks, likes, reviews, and Echo history are stored in browser IndexedDB. UI preferences are stored in local browser storage.
- Clearing browser data, uninstalling the browser, or storage pressure may erase local data. Create full backups regularly.
- The app stores local data in a browser database named `litreels-local-v1`.
- Deleting a book also deletes its passages, chapters, original EPUB, progress, bookmarks, likes, reviews, and related exploration records.

## Use on iPhone / iPad

Open the hosted HTTPS site in Safari (e.g. [https://xyfranzi.github.io/random-lit-feed/](https://xyfranzi.github.io/random-lit-feed/)) and choose **Add to Home Screen** from the Share menu. The PWA configuration allows the app to launch in a standalone window. Local data remains tied to that device and browser and is not synchronized automatically.

## Tech stack

- React 19, TypeScript, Vite
- vite-plugin-pwa (PWA and static asset caching)
- Dexie / IndexedDB (local persistence)
- JSZip and browser DOMParser (EPUB parsing and ZIP export)
- Vitest (tests) and lucide-react (icons)

## Project structure

```text
src/
├── App.tsx              # App state, navigation, and primary interactions
├── Reader.tsx           # Full-text reader
├── ChapterView.tsx      # Blind chapter reading
├── EchoPage.tsx         # Text Echoes
├── Shelf.tsx            # Library, reading progress, and recent explorations
├── language.tsx         # UI language switching
├── components/          # Import guide, overview, confirmation dialogs, etc.
└── lib/                 # EPUB, database, passage, feed, and export logic
```

## Known limitations

- Only extractable text in EPUBs is processed; DRM is not bypassed. Long chapters may be split into reading units, and footnotes, tables of contents, headers, and footers in complex XHTML may not be filtered accurately.
- The passage feed does not preserve original images, fonts, or layout. The full reader can display common embedded raster images, but may not fully reproduce complex tables, fixed layouts, vector graphics, or publisher styling. Book scripts are not executed and external resources are not loaded.
- Poetry line breaks depend on how the EPUB source uses `<br>` and paragraph markup; short lines may become separate passages.
- Local data depends on browser storage; there is no cloud synchronization. Reviews and likes are private, with no social interactions or push notifications.
