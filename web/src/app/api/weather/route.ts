import { connection } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/weather/config";
import { loadForecast } from "@/weather/load";
import route from "../../../../public/data/everest/route.json";

const query = (path: string) =>
  fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

export async function GET() {
  // Run on request, never at build time. Outside the try block, because Next.js signals this by throwing.
  await connection();
  try {
    const forecast = await loadForecast(route.checkpoints.map((c) => c.id), query);
    // Vercel keeps this for ten minutes, so visitors rarely reach the database.
    return Response.json(forecast, { headers: { "Cache-Control": "public, max-age=60, s-maxage=600" } });
  } catch (error) {
    console.error("Weather unavailable:", error instanceof Error ? error.message : error);
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
