import { timingSafeEqual } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Module,
  Post,
  Res,
  ServiceUnavailableException,
  UnauthorizedException,
} from "@nestjs/common";
import type { Response } from "express";
import { RequestBudget } from "./request-budget";

const GROQ_COMPLETIONS_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";

function matchesToken(authorization: string | undefined, token: Buffer) {
  const supplied = Buffer.from(authorization ?? "");
  return supplied.length === token.length && timingSafeEqual(supplied, token);
}

@Controller()
class InferenceController {
  private readonly groqKey = process.env.GROQ_API_KEY?.trim();
  private readonly token = process.env.INFERENCE_SERVICE_TOKEN?.trim();

  constructor(@Inject(RequestBudget) private readonly requestBudget: RequestBudget) {
    if (!this.groqKey || !this.token || this.token.length < 32) {
      throw new Error("Set GROQ_API_KEY and an INFERENCE_SERVICE_TOKEN of at least 32 characters.");
    }
  }

  @Get("health")
  health() {
    if (!this.requestBudget.isReady) {
      throw new ServiceUnavailableException("Redis is unavailable.");
    }
    return { status: "ok" };
  }

  @Post("v1/chat/completions")
  async stream(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: unknown,
    @Res() response: Response,
  ) {
    if (!matchesToken(authorization, Buffer.from(`Bearer ${this.token}`))) {
      throw new UnauthorizedException();
    }
    if (
      !body || typeof body !== "object" ||
      !("model" in body) || body.model !== GROQ_MODEL ||
      !("stream" in body) || body.stream !== true ||
      !("messages" in body) || !Array.isArray(body.messages) || body.messages.length === 0
    ) {
      throw new BadRequestException("Expected a streaming Outpost model request with messages.");
    }

    let retryAfter: number;
    try {
      retryAfter = await this.requestBudget.reserve();
    } catch {
      if (!response.destroyed) {
        response.status(503).json({ error: { message: "Inference request budget is unavailable." } });
      }
      return;
    }
    if (response.destroyed) return;
    if (retryAfter > 0) {
      response.setHeader("retry-after", retryAfter);
      response.status(429).json({ error: { message: "Inference request rate limit reached." } });
      return;
    }

    const disconnect = new AbortController();
    const timeout = AbortSignal.timeout(120_000);
    const abortUpstream = () => disconnect.abort();
    response.once("close", abortUpstream);

    try {
      const upstream = await fetch(GROQ_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.groqKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.any([disconnect.signal, timeout]),
        redirect: "error",
      });

      response.status(upstream.status);
      response.setHeader("cache-control", "no-store");
      const contentType = upstream.headers.get("content-type");
      if (contentType) response.setHeader("content-type", contentType);
      const retryAfter = upstream.headers.get("retry-after");
      if (retryAfter) response.setHeader("retry-after", retryAfter);

      if (upstream.body) {
        await pipeline(Readable.fromWeb(upstream.body), response);
      } else {
        response.end();
      }
    } catch {
      if (disconnect.signal.aborted || response.destroyed) return;
      if (response.headersSent) {
        response.destroy();
        return;
      }
      response.status(timeout.aborted ? 504 : 502).json({ error: { message: "Groq inference is unavailable." } });
    } finally {
      response.off("close", abortUpstream);
    }
  }
}

@Module({ controllers: [InferenceController], providers: [RequestBudget] })
export class InferenceModule {}
