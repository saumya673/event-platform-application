import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getRedis } from "@/db/redis";

const SESSION_COOKIE = "session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export async function createSession(userId: string, orgId: string) {
  const sessionId = randomBytes(32).toString("base64url");

  const redis = await getRedis();
  await redis.set(
    `session:${sessionId}`,
    JSON.stringify({ userId, orgId, createdAt: Date.now() }),
    { EX: SESSION_TTL_SECONDS },
  );

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, sessionId, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}
