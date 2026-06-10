# AGENTS.md - 纸片人男友

## 项目概览
虚拟男友聊天应用，面向18-28岁年轻女性，提供有情感深度的沉浸式聊天体验。
支持3个角色（温柔学长/霸道总裁/阳光学弟），集成LLM对话+TTS语音+图像生成三种AI能力。

## 技术栈
- Next.js 16 (App Router) + React 19 + TypeScript 5
- Tailwind CSS 4 + shadcn/ui
- coze-coding-dev-sdk (LLM/TTS/ASR/ImageGeneration)
- Supabase PostgreSQL (用户注册/登录)
- bcryptjs (密码哈希加密)

## 构建与测试命令
- 开发：`pnpm dev`（端口5000）
- 构建：`pnpm build`
- 类型检查：`pnpm ts-check`
- Lint：`pnpm lint`
- 生产启动：`pnpm start`

## 目录结构（关键文件）
```
src/
├── app/
│   ├── page.tsx              # 角色选择首页（需登录）
│   ├── chat/[id]/page.tsx    # 聊天页面（核心页面，含亲密度追踪）
│   ├── login/page.tsx        # 登录页面
│   ├── register/page.tsx     # 注册页面
│   ├── profile/page.tsx      # 用户个人页（游戏记录列表）
│   ├── layout.tsx            # 根布局
│   ├── globals.css           # 全局样式
│   └── api/
│       ├── characters/route.ts    # GET 角色列表
│       ├── chat/route.ts          # POST SSE流式聊天
│       ├── tts/route.ts           # POST 语音生成
│       ├── asr/route.ts           # POST 语音识别（用户语音转文字）
│       ├── generate-image/route.ts # POST 图像生成
│       ├── game-records/route.ts  # GET/POST 游戏记录（亲密度里程碑）
│       └── auth/
│           ├── register/route.ts  # POST 用户注册
│           └── login/route.ts     # POST 用户登录
├── lib/
│   ├── characters.ts         # 角色配置数据+系统提示词+参考图缓存
│   ├── intimacy.ts           # 亲密度等级配置+里程碑定义
│   └── utils.ts              # 通用工具函数
├── storage/
│   └── database/
│       ├── shared/schema.ts       # Drizzle表结构定义（users表）
│       └── supabase-client.ts     # Supabase客户端初始化
└── components/ui/            # shadcn/ui 组件
public/
├── ref-linyuan.png           # 林屿安头像
├── ref-guyanzhou.png         # 顾衍舟头像
└── ref-luxingye.png          # 陆星野头像
```

## 核心架构
- **SSE流式聊天**：前端发送消息→后端调LLM stream→SSE逐chunk返回→前端解析
- **IMG.标记机制**：LLM回复中`IMG. 描述`行触发前端调图像生成API
- **混合触发方案**：系统提示词引导3~5轮发图，前端兜底8轮未发强制触发
- **参考图一致性**：每角色首次生成图时创建参考图，后续图生图锚定面部
- **上下文管理**：保留最近40条消息，超出丢弃最早
- **用户认证**：注册/登录，bcrypt哈希密码，localStorage存登录态，未登录跳转/login

## 编码规范
- TypeScript strict模式，禁止隐式any
- 仅使用pnpm管理依赖
- 后端API必须使用HeaderUtils.extractForwardHeaders转发请求头
- 'use client' 组件中动态数据用useEffect+useState，避免hydration问题
