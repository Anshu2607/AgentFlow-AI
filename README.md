# AgentFlow AI

### Agentic AI Workflow Automation Platform

AgentFlow AI is a full-stack workflow automation platform that enables users to design, generate, execute and monitor intelligent automations through natural-language instructions and a visual workflow editor.

The platform combines agentic AI, configurable workflow execution, external integrations and event-driven automation within a unified workspace.

## Key Features

### AI-Powered Workflow Generation

- Natural-language workflow generation
- AI-powered planning and validation
- Interactive workflow previews
- Human-in-the-loop approval
- Generation history

### Visual Workflow Editor

- Drag-and-drop node-based editor
- Horizontal and vertical graph layouts
- Configurable workflow nodes
- Conditional branching
- Workflow validation
- Draft and active workflow management

### Workflow Execution Engine

- Dependency-based node execution
- Manual, webhook and scheduled triggers
- Conditional execution paths
- Execution history and node-level results
- Configurable retry policies
- Failure handling and retry attempt tracking

### External Integrations

- HTTP and REST API requests
- SMTP email integration
- Slack messaging integration
- Encrypted credential management
- Credential activation and deactivation

### Automation and Monitoring

- Authenticated webhook endpoints
- HMAC-SHA256 signature verification
- Duplicate webhook event protection
- Cron-based scheduling
- Distributed scheduler claims
- Execution analytics
- In-app failure and recovery notifications

### Account and Workspace Management

- JWT-based authentication
- Access and refresh token handling
- User profile management
- Password management
- Workspace preferences
- Theme, timezone and date formatting
- Execution and notification preferences

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| Workflow visualization | React Flow, Dagre |
| State management | Zustand |
| Analytics visualization | Recharts |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB, Mongoose |
| Artificial intelligence | LangChain, LangGraph, Google Gemini |
| Authentication | JWT, bcrypt |
| Security | Helmet, CORS, Zod, Express Rate Limit |
| Integrations | HTTP APIs, Nodemailer, Slack |
| Development infrastructure | Docker, Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[React Frontend] --> B[Express REST API]
    B --> C[Authentication and Authorization]
    C --> D[Workflow Management]
    C --> E[AI Generation Service]
    E --> F[LangChain and LangGraph]
    F --> G[Gemini API]
    D --> H[Workflow Execution Engine]
    I[Webhook Receiver] --> H
    J[Scheduler Worker] --> H
    H --> K[Node Handlers]
    K --> L[External Integrations]
    H --> M[Execution History]
    H --> N[Notification Service]
    D --> O[(MongoDB)]
    M --> O
    N --> O
    C --> O
```

## Supported Workflow Nodes

| Node | Purpose |
|---|---|
| Manual Trigger | Start a workflow manually |
| Webhook Trigger | Receive authenticated external events |
| Schedule Trigger | Execute workflows using cron schedules |
| AI Agent | Process information using an AI model |
| Condition | Route execution based on conditions |
| Transform | Modify and process workflow data |
| Delay | Pause execution for a specified duration |
| HTTP Request | Communicate with external REST APIs |
| Email | Send email through SMTP |
| Slack | Send messages to Slack channels |
| Output | Return processed workflow results |

## Project Structure

```text
AgentFlow-AI/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── integrations/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── triggers/
│   │   ├── types/
│   │   ├── validators/
│   │   ├── workflows/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── store/
│   │   ├── types/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

## Local Development

### Prerequisites

- Compatible Node.js LTS version
- npm
- Git
- Docker or a MongoDB installation
- Google Gemini API key for AI-powered features

### 1. Configure the database

Start a MongoDB instance and configure the connection URI in the backend environment file.

For an existing local Docker container:

```bash
docker start agentflow-mongodb
```

The local development configuration uses MongoDB port 27018.

### 2. Configure and start the backend

```bash
cd backend
npm install
```

Copy `.env.example` to `.env` and configure the required environment variables.

Generate independent JWT secrets using:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Generate the credential encryption key using:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Start the backend:

```bash
npm run dev
```

Backend URL:

```text
http://localhost:5000
```

### 3. Configure and start the frontend

```bash
cd frontend
npm install
```

Create a frontend `.env` file using `.env.example` as a reference.

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Frontend URL:

```text
http://localhost:5173
```

## API Modules

| API Prefix | Module |
|---|---|
| `/api/health` | Server health |
| `/api/auth` | Authentication |
| `/api/workflows` | Workflow management |
| `/api/executions` | Execution history |
| `/api/dashboard` | Dashboard statistics |
| `/api/ai` | AI workflow generation |
| `/api/credentials` | Credential management |
| `/api/webhooks` | Webhook management and reception |
| `/api/schedules` | Scheduled automation |
| `/api/analytics` | Execution analytics |
| `/api/settings` | Account and workspace settings |
| `/api/notifications` | Notification management |

## Example Automation

A user enters the following instruction:

> Create a workflow that receives a customer complaint, analyzes its sentiment, determines its priority, escalates high-priority complaints and returns a structured result.

AgentFlow AI generates a workflow proposal that can be reviewed, approved, edited, activated and executed.

```mermaid
flowchart TD
    A[Manual Trigger] --> B[AI Agent]
    B --> C{High Priority?}
    C -->|Yes| D[Escalation Transform]
    C -->|No| E[Standard Support Transform]
    D --> F[Output]
    E --> F
```

## Security Design

AgentFlow AI incorporates several application security controls:

- JWT authentication and protected routes
- Resource ownership validation
- Password hashing
- Encrypted credential storage
- Webhook signature verification
- Request validation and payload limits
- API rate limiting
- Browser origin validation
- Restricted credential destinations
- Sensitive response cache protection
- Safe production error responses
- Graceful server shutdown

These controls are intended to reduce common application security risks. They do not constitute an independent security certification.

## Build and Testing

### Backend

```bash
cd backend
npm run typecheck
npm run test
npm run build
```

### Frontend

```bash
cd frontend
npm run lint
npm run build
```

## Production Deployment

Production deployment requires:

- HTTPS frontend and backend access
- A production MongoDB instance
- Secure environment variable configuration
- Correct frontend API routing
- Appropriate reverse proxy configuration
- Secure refresh-token cookie configuration
- Persistent credential encryption keys

## Project Status

Feature implementation is complete for the planned initial release.

Final consolidated functional testing, production compatibility verification and deployment are in progress.

## Project Objectives

AgentFlow AI demonstrates practical implementation of:

- Full-stack TypeScript development
- Agentic AI application architecture
- Visual workflow orchestration
- Event-driven automation
- Secure external integrations
- Background scheduling
- Fault-tolerant execution
- Application observability

## Live Deployment

- Application: https://agent-flow-ai-gamma.vercel.app
- Backend API: https://agentflow-ai-4j70.onrender.com

## Copyright and License

Copyright © 2026 YOUR_LEGAL_NAME. All rights reserved.

AgentFlow AI is distributed under a custom
source-available non-commercial license.

Personal learning and non-commercial evaluation
are permitted under the license terms.

Commercial use, commercial redistribution, sale,
monetization and commercial integration require
prior written permission from the copyright holder.

- [License](LICENSE)
- [Copyright Notice](COPYRIGHT.md)
- [Security Policy](SECURITY.md)

For commercial licensing or partnership inquiries,
contact the repository owner through GitHub.