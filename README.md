# 程威的个人导航

这是一个可直接部署到 Cloudflare Pages 的个人导航页，支持响应式布局、搜索引擎、分类网址、天气、空气质量和 Markdown 备忘录。

## 主要功能

- 分类和网址支持新增、编辑、删除与排序，新网址会自动获取站点图标。
- 搜索引擎可以自由管理，默认提供 Bing、Google、秘塔、Yandex、抖音、维基百科和淘宝搜索。
- 顶部根据 IP 地址显示日期、时间、城市天气和空气质量。
- 桌面端分类显示在左侧、备忘录显示在右侧，手机端自动切换为上下布局。
- 备忘录只显示名称，点击名称后使用弹窗渲染 Markdown 正文。
- 登录后创建的备忘同步到 Cloudflare KV，并显示锁图标。
- 未登录创建的备忘只保存在当前浏览器，未登录状态只能管理这类本机备忘。

## Cloudflare Pages 配置

1. 在 Cloudflare 控制台创建一个 KV 命名空间，例如 `chengwei-navigation`。
2. 打开 Pages 项目 → **设置** → **绑定** → **KV 命名空间绑定**。
3. 变量名称必须填写 `NAV_DATA`，并选择刚创建的命名空间。
4. 重新部署项目。

### 修复 `NAV_DATA KV binding is missing`

这个错误表示 Pages Functions 已经运行，但生产环境没有取得 KV 绑定。按以下步骤处理：

1. 在 Cloudflare 控制台进入 **Workers & Pages → KV**。
2. 如果还没有命名空间，选择 **Create instance**，创建一个专用于本项目的 KV，例如 `chengwei-navigation`。
3. 返回 **Workers & Pages**，打开实际承载当前域名的 **Pages 项目**，不要打开同名 Worker。
4. 进入 **Settings → Bindings → Add → KV namespace**。
5. **Variable name** 必须准确填写 `NAV_DATA`，区分大小写且不要添加空格。
6. 在 **KV namespace** 中选择第 2 步创建的命名空间并保存。
7. 如果控制台区分 Production 和 Preview，请至少为 **Production** 配置；需要测试预览网址时再给 Preview 配置。
8. 重新部署一次生产版本，绑定不会自动应用到已经存在的旧部署。
9. 访问 `https://你的域名/api/state`，正常时应返回带有 `version`、`engines`、`memos` 和 `categories` 的 JSON。

如果绑定后仍报错，检查自定义域名是否指向刚刚配置绑定的那个 Pages 项目，以及当前访问的是生产部署还是预览部署。

### 部署后样式异常或分类消失

项目通过带版本号的 `styles.css` 和 `app.js` 地址避免新 HTML 混用旧资源，并通过 `_headers` 要求浏览器和 Cloudflare 重新验证静态文件。重新部署时必须同时上传：

- `index.html`
- `styles.css`
- `app.js`
- `_headers`
- `functions/` 整个目录

部署完成后先打开首页源代码，确认存在 `<meta name="app-version" content="20260802-2">`；再打开 `https://你的域名/styles.css?v=20260802-2`，确认能看到 `.content-layout`、`.memo-board` 等最新样式。如果页面仍异常，先使用强制刷新（Windows：`Ctrl+F5`），再检查 `/api/state`。

如果 CSS 和 JS 已是新版、但首页源代码没有上述 `app-version`，说明本次部署没有上传当前 `index.html`，或者自定义域名仍指向旧的生产部署。必须把整个项目目录作为一次完整部署发布，不能只替换 CSS、JS 或 `functions/`。

构建命令填写 `exit 0`，输出目录填写 `.`（项目根目录）。`functions/` 中的接口会由 Cloudflare Pages 自动部署。

> 重要：不要使用 Cloudflare 控制台中的拖拽上传部署本项目。拖拽上传不会编译 `functions/` 目录，登录、云端保存和“删除所有数据”都会失效。请使用 Git 集成，或者在项目根目录通过 Wrangler 部署：`npx wrangler pages deploy . --project-name=<项目名称>`。

## 编辑方式

双击页面底部版权文字，输入初始密码 `admin888`。进入后可新增、编辑、删除分类与网址，也可管理搜索引擎和修改密码。

如果尚未绑定 KV，页面仍可编辑，但更改只保存在当前浏览器中；绑定后会自动使用云端数据。

## 备忘录限制

- 云端备忘和本机备忘合计最多显示 50 条。
- 每条名称最多 80 个字符。
- 每条正文按 UTF-8 实际大小限制为 5120 字节（5KB）。
- 全部导航状态的接口限制为 500,000 个序列化字符，因此 50 条满容量备忘通常仍不会超过总限制。
- 页面和 Cloudflare 接口会分别校验容量。超限时保存会被拒绝，不会覆盖原有云端数据。

## 数据与恢复

Cloudflare KV 使用以下主要键：

- `navigation-state`：分类、网址、搜索引擎和登录备忘。
- `password-hash`：管理员密码哈希。

登录后可在“导航设置”中使用“删除所有数据”。该操作会清除云端导航状态、密码、兼容的旧版数据以及当前浏览器缓存，然后恢复代码内置默认内容，登录密码恢复为 `admin888`。操作不可撤销。

如果重新部署后页面异常，优先检查：

1. Pages 项目是否仍然绑定正确的 `NAV_DATA` KV。
2. `functions/api/` 是否随本次部署成功发布。
3. 浏览器是否仍保留旧版缓存。
4. 云端是否存在旧结构或手工写入的异常数据。

确认无需保留旧数据后，再使用“删除所有数据”恢复默认状态。

### 手动删除 KV 数据

先在浏览器打开已部署网站的 `/api/state`：

- 返回导航 JSON，说明 Pages Functions 和 KV 基本正常。
- 返回 404 或网页 HTML，说明 `functions/` 没有成功部署。
- 返回 `NAV_DATA KV binding is missing`，说明 KV 绑定名称或环境配置不正确。

可以在 Cloudflare 控制台进入 **Workers & Pages → KV → 对应命名空间 → KV Pairs**，删除 `navigation-state` 和 `password-hash`。删除后密码恢复为 `admin888`，页面会重新使用代码内置默认内容。

也可以使用 Wrangler：

```powershell
npx wrangler login
npx wrangler kv namespace list
npx wrangler kv key list --namespace-id="<KV_NAMESPACE_ID>" --remote
npx wrangler kv key delete "navigation-state" --namespace-id="<KV_NAMESPACE_ID>" --remote
npx wrangler kv key delete "password-hash" --namespace-id="<KV_NAMESPACE_ID>" --remote
```

如果需要连同 KV 命名空间一起彻底删除：

```powershell
npx wrangler kv namespace delete --namespace-id="<KV_NAMESPACE_ID>"
```

删除命名空间后，需要重新创建 KV、重新绑定为 `NAV_DATA` 并再次部署。KV 数据在全球节点间同步，删除后短时间内仍可能读到旧值。

## 维护约定

以后每次修改页面功能、数据结构、部署方式或容量限制时，都应同步更新本 `README.md`。
