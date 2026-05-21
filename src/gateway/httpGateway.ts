import express from "express";
import cors from "cors";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";
import * as path from "path";

// ─── Proto Loading ────────────────────────────────────────────────────────────

const PROTO_PATH = path.join(process.cwd(), "proto", "weather.proto");

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true,
});

const grpcObject = grpc.loadPackageDefinition(packageDefinition) as any;
const { WeatherService } = grpcObject.weather;

// ─── gRPC Client Helpers ──────────────────────────────────────────────────────

function createClient(grpcAddress: string) {
  return new WeatherService(grpcAddress, grpc.credentials.createInsecure());
}

const promiseUnary = (client: any, method: string, request: object): Promise<any> =>
  new Promise((resolve, reject) =>
    client[method](request, (err: any, response: any) =>
      err ? reject(err) : resolve(response)
    )
  );

// ─── Gateway Bootstrap ────────────────────────────────────────────────────────

export function startHttpGateway(httpPort: number, grpcPort: string): void {
  const app = express();
  const grpcAddress = `localhost:${grpcPort}`;
  const client = createClient(grpcAddress);

  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(process.cwd(), "public")));

  // ── REST: Unary RPC ─────────────────────────────────────────────────────────

  /** GET /api/weather/:city  →  GetCurrentWeather (Unary RPC) */
  app.get("/api/weather/:city", async (req, res) => {
    try {
      const data = await promiseUnary(client, "GetCurrentWeather", { city: req.params.city });
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  /** GET /api/forecast/:city?days=5  →  GetForecast (Unary RPC) */
  app.get("/api/forecast/:city", async (req, res) => {
    try {
      const days = parseInt(req.query.days as string) || 5;
      const data = await promiseUnary(client, "GetForecast", { city: req.params.city, days });
      res.json(data);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ── SSE: Server Streaming RPC ───────────────────────────────────────────────

  /**
   * GET /api/stream/:city  →  StreamWeatherUpdates (Server Streaming RPC)
   *
   * The gRPC stream is bridged to the browser via Server-Sent Events (SSE)
   * because browsers cannot speak raw gRPC. The gRPC stream stays open on
   * the server side and each message is forwarded as an SSE event.
   */
  app.get("/api/stream/:city", (req, res) => {
    res.writeHead(200, {
      "Content-Type":      "text/event-stream",
      "Cache-Control":     "no-cache",
      "Connection":        "keep-alive",
      "X-Accel-Buffering": "no", // Disable nginx buffering for Render/Railway
    });

    // Signal connection open
    res.write('event: connected\ndata: {"status":"connected"}\n\n');

    // Open gRPC server-streaming call
    const call = client.StreamWeatherUpdates({ city: req.params.city });

    call.on("data", (data: any) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    });

    call.on("end", () => {
      res.write("event: end\ndata: {}\n\n");
      res.end();
    });

    call.on("error", (err: Error) => {
      // Ignore cancellation errors — those are expected on client disconnect
      if (!err.message.includes("CANCELLED")) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: err.message })}\n\n`);
      }
      res.end();
    });

    // Cancel the gRPC stream when the browser disconnects
    req.on("close", () => call.cancel());
  });

  // ── Misc ────────────────────────────────────────────────────────────────────

  app.get("/api/cities", (_req, res) => {
    res.json(["Chennai", "Mumbai", "Delhi", "Bangalore", "London", "New York", "Tokyo"]);
  });

  app.listen(httpPort, () => {
    console.log(`✅  HTTP gateway →  http://localhost:${httpPort}`);
    console.log(`\n🌐  Open your browser at http://localhost:${httpPort}\n`);
  });
}
