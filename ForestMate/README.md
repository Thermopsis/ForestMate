# github

这是整理后的完整可运行程序目录，包含：

- `index.html`：学生端主页
- `admin.html`：后台维护页
- `api/`：接口目录
- `node-functions/`：Node 代理接口
- `edge-functions/`：边缘函数目录
- `templates/`：知识库模板
- `server.js`：Node 本地服务
- `local_server.py`：Python 本地服务

## 本地运行

当前环境无 Node 时，可直接使用 Python：

```powershell
py -3 .\local_server.py
```

然后访问：

```text
http://127.0.0.1:3000
```

## 部署说明

如果本机安装了 Node.js 和 Vercel CLI，可在本目录执行：

```powershell
vercel --yes
```

首次部署会创建一个预览环境并返回访问链接。
