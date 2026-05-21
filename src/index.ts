import { startGrpcServer } from "./server/grpcServer";
import { startHttpGateway } from "./gateway/httpGateway";

const GRPC_PORT = parseInt(process.env.GRPC_PORT || "50051");
const HTTP_PORT = parseInt(process.env.PORT      || "3000");

(async () => {
  try {
    console.log("⚡  gRPC Weather Dashboard\n");
    await startGrpcServer(GRPC_PORT);
    startHttpGateway(HTTP_PORT, String(GRPC_PORT));
  } catch (err) {
    console.error("❌  Failed to start servers:", err);
    process.exit(1);
  }
})();
