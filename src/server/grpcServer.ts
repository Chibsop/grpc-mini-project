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

// ─── City Profiles ────────────────────────────────────────────────────────────

interface CityProfile {
  baseTemp: number;
  baseHumidity: number;
  baseWind: number;
  conditions: string[];
}

const CITY_PROFILES: Record<string, CityProfile> = {
  Chennai:    { baseTemp: 35, baseHumidity: 75, baseWind: 15, conditions: ["Sunny", "Partly Cloudy", "Humid", "Hazy"] },
  Mumbai:     { baseTemp: 32, baseHumidity: 80, baseWind: 20, conditions: ["Partly Cloudy", "Humid", "Light Rain", "Overcast"] },
  Delhi:      { baseTemp: 38, baseHumidity: 45, baseWind: 12, conditions: ["Sunny", "Hazy", "Hot", "Clear"] },
  Bangalore:  { baseTemp: 27, baseHumidity: 65, baseWind: 10, conditions: ["Pleasant", "Partly Cloudy", "Mild", "Clear"] },
  London:     { baseTemp: 15, baseHumidity: 70, baseWind: 25, conditions: ["Cloudy", "Drizzle", "Overcast", "Partly Cloudy"] },
  "New York": { baseTemp: 22, baseHumidity: 55, baseWind: 18, conditions: ["Clear", "Sunny", "Partly Cloudy", "Breezy"] },
  Tokyo:      { baseTemp: 26, baseHumidity: 68, baseWind: 14, conditions: ["Partly Cloudy", "Clear", "Sunny", "Humid"] },
};

const WIND_DIRECTIONS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];

// ─── Data Generators ──────────────────────────────────────────────────────────

const rand  = (min: number, max: number) => +((Math.random() * (max - min)) + min).toFixed(1);
const pick  = <T>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

function generateWeather(city: string) {
  const p = CITY_PROFILES[city] ?? CITY_PROFILES["Chennai"];
  const temp = rand(p.baseTemp - 3, p.baseTemp + 3);
  return {
    city,
    temperature:    temp,
    humidity:       rand(p.baseHumidity - 10, p.baseHumidity + 10),
    wind_speed:     rand(p.baseWind - 5, p.baseWind + 5),
    condition:      pick(p.conditions),
    timestamp:      new Date().toISOString(),
    feels_like:     rand(temp - 2, temp + 4),
    wind_direction: pick(WIND_DIRECTIONS),
    uv_index:       rand(1, 10),
    visibility:     rand(5, 20),
  };
}

function generateForecast(city: string, days: number) {
  const p = CITY_PROFILES[city] ?? CITY_PROFILES["Chennai"];
  return Array.from({ length: days }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return {
      date:                 d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
      high:                 rand(p.baseTemp, p.baseTemp + 5),
      low:                  rand(p.baseTemp - 8, p.baseTemp - 3),
      condition:            pick(p.conditions),
      precipitation_chance: rand(0, 80),
    };
  });
}

// ─── RPC Handlers ─────────────────────────────────────────────────────────────

/** Unary RPC — returns a single weather snapshot */
function getCurrentWeather(
  call: grpc.ServerUnaryCall<any, any>,
  callback: grpc.sendUnaryData<any>
) {
  const { city } = call.request;
  console.log(`[gRPC] GetCurrentWeather  ← ${city}`);
  callback(null, generateWeather(city));
}

/** Unary RPC — returns a multi-day forecast */
function getForecast(
  call: grpc.ServerUnaryCall<any, any>,
  callback: grpc.sendUnaryData<any>
) {
  const { city, days } = call.request;
  console.log(`[gRPC] GetForecast         ← ${city} (${days || 5} days)`);
  callback(null, { city, days: generateForecast(city, days || 5) });
}

/** Server Streaming RPC — pushes live updates every 3 seconds until cancelled */
function streamWeatherUpdates(call: grpc.ServerWritableStream<any, any>) {
  const { city } = call.request;
  console.log(`[gRPC] StreamWeatherUpdates ← ${city} (stream opened)`);

  // Send first update immediately
  if (!call.cancelled) call.write(generateWeather(city));

  const interval = setInterval(() => {
    if (call.cancelled) { clearInterval(interval); return; }
    call.write(generateWeather(city));
  }, 3000);

  call.on("cancelled", () => {
    console.log(`[gRPC] StreamWeatherUpdates  → ${city} (stream cancelled)`);
    clearInterval(interval);
  });
}

// ─── Server Bootstrap ─────────────────────────────────────────────────────────

export function startGrpcServer(port: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const server = new grpc.Server();

    server.addService(WeatherService.service, {
      GetCurrentWeather:    getCurrentWeather,
      GetForecast:          getForecast,
      StreamWeatherUpdates: streamWeatherUpdates,
    });

    server.bindAsync(
      `0.0.0.0:${port}`,
      grpc.ServerCredentials.createInsecure(),
      (err, boundPort) => {
        if (err) return reject(err);
        console.log(`✅  gRPC server  →  port ${boundPort}`);
        resolve();
      }
    );
  });
}
