# 林学实践平台维护说明

## API Key 使用建议

不建议把 Pl@ntNet API Key 直接写入公开的 `index.html`。HTML 部署到网站后，任何访问者都可以查看源码并复制 Key，可能导致免费额度被耗尽。

当前页面采用“谁使用谁填写”的方式：

1. 访问 Pl@ntNet 开发者平台：https://my.plantnet.org/
2. 注册免费账号并获取 API Key。
3. 在页面“树种智能识别”模块填写 API Key。
4. Key 会保存在当前浏览器的 `localStorage` 中，不会写入源码。

## 当前知识库位置

本项目已增加独立后台页面 `admin.html`。优先建议通过后台维护知识库；如果后台不可用，前台仍保留 `index.html` 内置兜底知识库。

后台接口依赖：

- `APP_CONTENT_KV`：保存知识库与配置
- `ADMIN_TOKEN`：后台口令
- `SILICONFLOW_API_KEY`：开启模型问答时使用

### 树种兜底样例库

变量名：`speciesBank`

用途：当未上传图片、Pl@ntNet 调用失败，或需要展示课堂样例时使用。

字段说明：

- `name`：中文树种名
- `latin`：拉丁学名
- `family`：科属信息
- `keywords`：用于本地关键词匹配
- `traits`：主要识别特征
- `ecology`：生态习性说明

新增示例：

```js
{
  name: "侧柏",
  latin: "Platycladus orientalis",
  family: "柏科 侧柏属",
  keywords: ["侧柏", "柏", "鳞叶", "球果"],
  traits: ["小枝扁平", "叶为鳞形", "球果成熟后木质化"],
  ecology: "耐干旱、耐瘠薄，常用于校园和道路绿化。"
}
```

### 病虫害提示库

变量名：`pestBank`

用途：不做自动诊断，只根据症状关键词生成记录提示和课程建议。

字段说明：

- `name`：可能观察方向
- `keywords`：症状关键词
- `symptom`：需要补充或核对的症状
- `advice`：课程层面的记录和处理建议

### 课程问答知识库

变量名：`qaBank`

用途：课程问答模块的本地知识条目。

字段说明：

- `keys`：触发关键词
- `answer`：回答内容

新增示例：

```js
{
  keys: ["胸径", "测量"],
  answer: "胸径通常指距地面 1.3 米处树干直径。实习记录中应说明测量位置、工具和是否存在分叉、倾斜等特殊情况。"
}
```

## 后台维护方式

1. 打开 `/admin.html`
2. 输入管理员口令（`ADMIN_TOKEN`）
3. 读取当前后台数据或载入模板
4. 上传/编辑知识库
5. 保存到后台

前台学生页面会自动从 `/api/public/app-data` 读取最新知识库和配置。

## 如何发布更新

修改 `index.html` 或 `api/identify-plant.js` 后，需要重新部署到 Vercel 才能让手机端访问到新版本。

当前部署使用 Vercel 预览部署。每次部署会生成一个新的预览网址和 Claim 链接。

## 后续升级成真正后台

如果后续要让教师不改代码也能维护知识库，建议按以下顺序升级：

1. 把 `speciesBank`、`pestBank`、`qaBank` 拆成独立 JSON 文件。
2. 增加一个教师端页面，用表单编辑 JSON。
3. 接入 Supabase、Airtable 或 Google Sheets 作为低成本数据库。
4. 学生端从接口读取最新知识库。

这样仍然保持轻量，但维护体验会更接近真正后台。
