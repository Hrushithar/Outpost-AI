import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { InferenceModule } from "./inference.module";

async function bootstrap() {
  const host = process.env.INFERENCE_SERVICE_HOST?.trim()
    || (process.env.VERCEL === "1" ? "0.0.0.0" : "127.0.0.1");
  const port = Number(process.env.PORT ?? process.env.INFERENCE_SERVICE_PORT ?? "3101");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("The inference service port must be between 1 and 65535.");
  }

  const app = await NestFactory.create<NestExpressApplication>(InferenceModule);
  app.useBodyParser("json", { limit: "1mb" });
  app.enableShutdownHooks();
  await app.listen(port, host);
  console.log(`Inference service listening on http://${host}:${port}`);
}

void bootstrap().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Inference service failed to start.");
  process.exitCode = 1;
});
