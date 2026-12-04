import { randomUUID } from "node:crypto";
import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from "@nestjs/common";
import { createClient } from "@redis/client";

const WINDOW_MS = 60_000;
const COMMAND_TIMEOUT_MS = 1_000;

// A single Redis operation makes the limit consistent across service instances.
// Use Redis's clock so different host clocks share the same rolling window.
const RESERVE_REQUEST = `
local key = KEYS[1]
local window = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local time = redis.call("TIME")
local now = time[1] * 1000 + math.floor(time[2] / 1000)

redis.call("ZREMRANGEBYSCORE", key, "-inf", now - window)
local count = redis.call("ZCARD", key)
if count >= limit then
  local nextSlot = count - limit
  local entry = redis.call("ZRANGE", key, nextSlot, nextSlot, "WITHSCORES")
  return tonumber(entry[2]) + window - now
end

redis.call("ZADD", key, now, ARGV[3])
redis.call("PEXPIRE", key, window)
return 0
`;

@Injectable()
export class RequestBudget implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RequestBudget.name);
  private readonly key = process.env.INFERENCE_REDIS_KEY?.trim() || "outpost:groq:requests";
  private readonly limit = Number(process.env.INFERENCE_REQUESTS_PER_MINUTE ?? "30");
  private readonly client?: ReturnType<typeof createClient>;

  constructor() {
    const url = process.env.INFERENCE_REDIS_URL?.trim();
    if (!url) return;
    if (!Number.isSafeInteger(this.limit) || this.limit < 1) {
      throw new Error("INFERENCE_REQUESTS_PER_MINUTE must be a positive integer.");
    }

    this.client = createClient({
      url,
      disableOfflineQueue: true,
      commandOptions: { timeout: COMMAND_TIMEOUT_MS },
    });
    let loggedConnectionError = false;
    this.client.on("ready", () => { loggedConnectionError = false; });
    this.client.on("error", () => {
      if (loggedConnectionError) return;
      loggedConnectionError = true;
      this.logger.warn("Redis is unavailable. New inference requests will return 503 until Redis recovers.");
    });
  }

  onModuleInit() {
    void this.client?.connect().catch(() => {});
  }

  onModuleDestroy() {
    if (this.client?.isOpen) this.client.destroy();
  }

  get isReady() {
    return !this.client || this.client.isReady;
  }

  async reserve(): Promise<number> {
    if (!this.client) return 0;
    if (!this.client.isReady) throw new Error("Redis is not ready.");

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        this.client.eval(RESERVE_REQUEST, {
          keys: [this.key],
          arguments: [String(WINDOW_MS), String(this.limit), randomUUID()],
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Redis request timed out.")), COMMAND_TIMEOUT_MS);
        }),
      ]);
      if (typeof result !== "number" || !Number.isSafeInteger(result) || result < 0) {
        throw new Error("Redis returned an invalid request budget.");
      }
      return Math.ceil(result / 1000);
    } finally {
      clearTimeout(timer);
    }
  }
}
