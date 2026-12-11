import "server-only";
import { randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { getRedis } from "@/db/redis";
import { SESSION_COOKIE } from "@/lib/auth/constants";

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export type Session = {
  userId: string;
  orgId: string;
  createdAt: number;
};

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

export const getSession = cache(async (): Promise<Session | null> => {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  if (!sessionId) {
    return null;
  }

  const redis = await getRedis();
  const data = await redis.get(`session:${sessionId}`);

  if (!data) {
    return null;
  }

  return JSON.parse(data) as Session;
});

export async function deleteSession() {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(SESSION_COOKIE)?.value;

  if (sessionId) {
    const redis = await getRedis();
    await redis.del(`session:${sessionId}`);
  }

  cookieStore.delete(SESSION_COOKIE);
}
