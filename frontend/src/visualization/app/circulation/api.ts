import type { AtmosphereSnapshot } from "./types";

const configuredBase = String(import.meta.env.VITE_API_BASE_URL || "").replace(
  /\/+$/,
  "",
);

export function atmosphereApiUrl(time: string): string {
  const query = new URLSearchParams({ time });
  return `${configuredBase}/api/atmosphere/snapshot/?${query.toString()}`;
}

export async function fetchAtmosphereSnapshot(
  time: string,
  signal?: AbortSignal,
): Promise<AtmosphereSnapshot> {
  const response = await fetch(atmosphereApiUrl(time), {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!response.ok) {
    let message = "全球大气场暂时无法获取。";
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) message = payload.detail;
    } catch {
      // 非 JSON 错误页保留统一提示。
    }
    throw new Error(message);
  }
  return (await response.json()) as AtmosphereSnapshot;
}

