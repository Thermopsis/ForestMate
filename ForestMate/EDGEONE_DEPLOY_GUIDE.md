# 国内访问部署说明：腾讯 EdgeOne Pages

## 为什么不继续用 Vercel

Vercel 预览域名在中国大陆访问不稳定，学生手机端可能打不开或加载很慢。国内教学场景建议部署到国内云厂商或国内可访问的边缘平台。

## 推荐方案

推荐使用腾讯 EdgeOne Pages。

原因：

- 国内访问稳定性通常优于 Vercel 预览域名。
- 支持静态页面托管。
- 支持 `node-functions` 目录生成接口路由，可继续使用 `/api/identify-plant` 转发 Pl@ntNet API。
- 当前项目不需要构建，上传源码即可。

官方文档：

- EdgeOne Pages：https://edgeone.ai/products/pages
- Node Functions：https://pages.edgeone.ai/zh/document/node-functions

## 项目结构

当前项目已经包含 EdgeOne Pages 所需文件：

```text
index.html
admin.html
api/identify-plant.js
node-functions/api/qa-model.js
node-functions/api/identify-plant.js
edge-functions/api/quota/plantnet.js
edge-functions/api/quota/qa-model.js
edge-functions/api/public/app-data.js
edge-functions/api/admin/app-data.js
edgeone.json
package.json
ADMIN_GUIDE.md
templates/knowledge-base-template.json
templates/knowledge-base-template.txt
```

说明：

- `index.html` 是学生端页面。
- `admin.html` 是教师/管理员后台页面。
- `node-functions/api/identify-plant.js` 是 EdgeOne Pages 的 Pl@ntNet 转发接口。
- `node-functions/api/qa-model.js` 是问答模型代理接口。
- `edge-functions/api/quota/plantnet.js` 是每日全站 180 次请求计数接口。
- `edge-functions/api/quota/qa-model.js` 是问答模型每日限额接口。
- `edge-functions/api/public/app-data.js` 是前台读取后台知识库与开关配置的接口。
- `edge-functions/api/admin/app-data.js` 是后台保存/读取知识库配置的接口。
- `edgeone.json` 将 Node Cloud Functions 最大运行时长显式设置为 10 秒。
- `api/identify-plant.js` 是 Vercel 版本接口，保留是为了兼容旧部署。
- `ADMIN_GUIDE.md` 是课程知识库维护说明。
- `templates/` 提供知识库上传模板。

## Cloud Functions 成本控制

当前代码已加入两层控制：

1. `edgeone.json`：

```json
{
  "nodeFunctionsConfig": {
    "maxDuration": 10
  }
}
```

这会把 Node Cloud Functions 的最大运行时间设置为 10 秒，避免默认 30 秒带来更高 GBs 消耗。

2. `edge-functions/api/quota/plantnet.js`：

该 Edge Function 使用 EdgeOne Pages KV 做全站每日计数。`node-functions/api/identify-plant.js` 在处理 Pl@ntNet 请求前，会先调用 `/api/quota/plantnet` 预占一次额度。超过 180 次后返回 429，不再继续调用 Pl@ntNet。

需要在 EdgeOne Pages 控制台完成 KV 绑定：

1. 进入 KV Storage，开通 KV。
2. 创建命名空间，例如 `forestry_quota`。
3. 在项目的 KV Storage 设置中绑定该命名空间。
4. 变量名填写：`PLANTNET_QUOTA_KV`。

注意：EdgeOne KV 官方说明为最终一致性，全球同步可能存在短暂延迟。普通课堂使用场景下可有效控制每日全站请求量；如果存在高并发刷接口行为，仍建议叠加平台级访问控制或验证码。

## 后台与模型问答配置

当前项目新增了独立后台页面：

- `/admin.html`

后台保存知识库、问答模式和模型开关时，需要以下环境/绑定：

1. `APP_CONTENT_KV`
   - 用途：保存后台上传的知识库与配置。
2. `APP_QUOTA_KV` 或继续使用 `PLANTNET_QUOTA_KV`
   - 用途：保存模型问答次数限制。
3. `ADMIN_TOKEN`
   - 用途：后台口令，保护 `/api/admin/app-data`。
4. `SILICONFLOW_API_KEY`
   - 用途：开启“知识库 + 免费模型 API”时，供 `/api/qa-model` 调用 SiliconFlow。

后台可控制：

- 仅知识库回答
- 知识库 + 免费模型 API
- 模型开关
- 模型名称
- 模型每日次数限制

## 部署步骤

1. 访问腾讯 EdgeOne Pages 控制台。
2. 新建 Pages 项目。
3. 开通并绑定 KV Storage：
   - `PLANTNET_QUOTA_KV` 或 `APP_QUOTA_KV`
   - `APP_CONTENT_KV`
4. 配置环境变量：
   - `ADMIN_TOKEN`
   - `SILICONFLOW_API_KEY`（只在开启模型问答时需要）
5. 选择上传项目文件或连接代码仓库。
6. 上传项目根目录内容，确保 `index.html`、`admin.html`、`node-functions`、`edge-functions`、`templates` 和 `edgeone.json` 在根目录。
7. 构建命令留空，或使用：

```bash
npm run build
```

8. 输出目录选择根目录，或保持平台默认静态输出。
9. 部署完成后，打开 EdgeOne Pages 分配的访问域名。
10. 访问 `/admin.html`，输入 `ADMIN_TOKEN` 后上传知识库。
11. 在学生端测试树种识别、知识库问答和 TXT 导出。

## 自定义域名和备案

如果只是使用 EdgeOne Pages 分配的默认域名，一般不需要你先准备域名。

如果要绑定学校或课程自己的国内域名，通常需要按中国大陆要求完成 ICP 备案。备案流程需要学校或个人主体信息，无法由项目代码代替。

## 备用国内方案

也可以部署到：

- 腾讯云 COS 静态网站 + 云函数
- 阿里云 OSS 静态网站 + 函数计算
- 学校已有服务器或学院网站目录

这些方案通常需要云账号、实名、域名和备案，适合长期正式运行。
