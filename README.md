# 高中生物教师诊断工作台 Demo

本项目现在包含：

- `React + Vite` 前端
- `FastAPI + SQLite` Python 服务端
- `uv` 作为 Python 依赖与运行管理工具
- 智谱 OpenAI 兼容接口接入

## 环境准备

1. 安装前端依赖

```bash
pnpm install
```

2. 安装 Python 依赖

```bash
uv sync --all-groups
```

3. 配置 `.env`

```bash
cp .env.example .env
```

至少补全：

```text
BIGMODEL_API_KEY=你的智谱密钥
BIGMODEL_BASE_URL=https://open.bigmodel.cn/api/coding/paas/v4/
BIGMODEL_MODEL=glm-4.7
DATABASE_URL=sqlite:///./data/biology_demo.db
UPLOAD_ROOT=./data/uploads
```

## 启动方式

先启动后端：

```bash
pnpm dev:backend
```

再启动前端：

```bash
pnpm dev:frontend
```

默认访问地址：

```text
Frontend: http://localhost:5173
Backend:  http://127.0.0.1:8000
```

Vite 已配置 `/api` 代理到本地 FastAPI。

## 测试与构建

前端测试：

```bash
pnpm test
```

后端测试：

```bash
uv run pytest -v
```

前端构建：

```bash
pnpm build
```

## 当前实现

- 前端只保留教师工作台，教师可以新增学生、切换学生、上传作业/试卷文件。
- 文件、单文件诊断记录、批次汇总诊断都保存在本地 SQLite 数据库和本地上传目录。
- 教师端可批量勾选文件发起诊断，并查看学生画像、班级薄弱点分布和批次历史。
- 图片文件直接走智谱多模态模型分析，不使用 OCR。
- PDF 会优先转成页面图片后送模型分析。
- 项目启动时会自动创建默认班级；如果你之前运行过旧版本，旧的 SQLite 结构会在初始化时重建。

## 当前限制

- 当前是单班教师工作台，数据库已预留班级结构，但前端还没有多班切换。
- 暂未提供文件删除、班级名单导入和异步任务队列。
- 智谱真实联调仍需要你在 `.env` 中填入可用 `BIGMODEL_API_KEY`。
