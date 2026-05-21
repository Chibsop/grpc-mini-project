# ⚡ gRPC Weather Dashboard

A real-time weather dashboard built to showcase **gRPC** with Node.js + TypeScript. Demonstrates two core gRPC patterns — **Unary RPC** and **Server Streaming RPC** — through a polished, live-updating UI.

---

## Architecture

```
Browser (fetch + EventSource)
         │
         ▼
┌────────────────────────┐
│   HTTP Gateway         │  :3000  (Express)
│   REST  +  SSE         │  ← translates HTTP ↔ gRPC
└──────────┬─────────────┘
           │  gRPC / Protocol Buffers / HTTP-2
           ▼
┌────────────────────────┐
│   gRPC Server          │  :50051
│   Node.js + TypeScript │  ← business logic + mock data
└────────────────────────┘
```

Browsers can't speak raw gRPC, so the Express gateway acts as a thin bridge:  
REST calls are forwarded as **Unary** gRPC calls, and the **Server Streaming** call is forwarded to the browser as Server-Sent Events (SSE).

---

## gRPC Methods

| Method | RPC Type | What it does |
|---|---|---|
| `GetCurrentWeather` | **Unary** | Returns a single weather snapshot for a city |
| `GetForecast` | **Unary** | Returns a 5-day forecast for a city |
| `StreamWeatherUpdates` | **Server Streaming** | Pushes live weather data every 3 seconds |

---

## Project Structure

```
grpc-weather-dashboard/
├── proto/
│   └── weather.proto          # Service contract (source of truth)
├── src/
│   ├── server/
│   │   └── grpcServer.ts      # gRPC server + mock weather data
│   ├── gateway/
│   │   └── httpGateway.ts     # Express REST + SSE ↔ gRPC bridge
│   └── index.ts               # Entry point (starts both servers)
├── public/
│   └── index.html             # Weather dashboard UI
├── package.json
├── tsconfig.json
└── Procfile                   # For Railway / Render
```

---

## Getting Started

### Prerequisites
- **Node.js 18+**

### Install & Run (Development)

```bash
git clone https://github.com/YOUR_USERNAME/grpc-weather-dashboard.git
cd grpc-weather-dashboard
npm install
npm run dev
```

Open **http://localhost:3000** in your browser.

### Production Build

```bash
npm run build   # compiles TypeScript → dist/
npm start       # runs dist/index.js
```

---

## Deployment

### Railway (Recommended — free tier)

1. Push this repo to GitHub
2. Go to [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub repo**
3. Select your repo — Railway auto-detects Node.js
4. Railway sets `PORT` automatically; the app reads it via `process.env.PORT`
5. Click **Deploy** ✅

### Render

1. Push to GitHub
2. Go to [render.com](https://render.com) → **New Web Service** → connect your repo
3. Set:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm start`
4. Deploy ✅

### Fly.io

```bash
npm install -g flyctl
flyctl auth login
flyctl launch          # follow prompts
flyctl deploy
```

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP gateway port (set by hosting platform) |
| `GRPC_PORT` | `50051` | Internal gRPC server port |

---

## Tech Stack

- **[@grpc/grpc-js](https://www.npmjs.com/package/@grpc/grpc-js)** — gRPC runtime for Node.js
- **[@grpc/proto-loader](https://www.npmjs.com/package/@grpc/proto-loader)** — Dynamic `.proto` loading
- **[Express](https://expressjs.com/)** — HTTP gateway
- **TypeScript 5** — Type safety end-to-end
- **Server-Sent Events (SSE)** — Browser-compatible streaming bridge
