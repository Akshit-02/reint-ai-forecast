import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from"); // target window start
  const to = searchParams.get("to"); // target window end
  const horizonHours = Number(searchParams.get("horizon") ?? "4");

  if (!from || !to) {
    return NextResponse.json(
      { error: "Missing from/to params" },
      { status: 400 },
    );
  }

  try {
    const url = new URL(
      "https://data.elexon.co.uk/bmrs/api/v1/datasets/WINDFOR/stream",
    );
    url.searchParams.set("publishDateTimeFrom", "2024-01-01T00:00:00Z");
    url.searchParams.set("publishDateTimeTo", "2024-01-31T23:59:59Z");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), { next: { revalidate: 300 } });
    if (!res.ok) throw new Error(`Elexon error: ${res.status}`);

    const raw: any[] = await res.json();

    const fromTs = new Date(from).getTime();
    const toTs = new Date(to).getTime();
    const horizonMs = horizonHours * 60 * 60 * 1000;

    // Group forecasts by startTime
    // For each target time, keep the LATEST publishTime that satisfies:
    //   targetTime - publishTime >= horizonMs   (i.e. published at least `horizon` hours before target)
    const grouped = new Map<
      string,
      { publishTime: string; generation: number }
    >();

    for (const item of raw) {
      if (!item.startTime || !item.publishTime || item.generation == null)
        continue;

      const targetTs = new Date(item.startTime).getTime();
      if (targetTs < fromTs || targetTs > toTs) continue;

      // Check forecast horizon: 0–48 hrs
      const horizonActual =
        (targetTs - new Date(item.publishTime).getTime()) / (1000 * 3600);
      if (horizonActual < 0 || horizonActual > 48) continue;

      // Must be published at least `horizonHours` before target
      const lag = targetTs - new Date(item.publishTime).getTime();
      if (lag < horizonMs) continue;

      const existing = grouped.get(item.startTime);
      if (!existing || item.publishTime > existing.publishTime) {
        grouped.set(item.startTime, {
          publishTime: item.publishTime,
          generation: item.generation,
        });
      }
    }

    const data = Array.from(grouped.entries())
      .map(([startTime, v]) => ({
        startTime,
        generation: v.generation,
        publishTime: v.publishTime,
      }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
