import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!from || !to) {
    return NextResponse.json(
      { error: "Missing from/to params" },
      { status: 400 },
    );
  }

  try {
    const url = new URL(
      "https://data.elexon.co.uk/bmrs/api/v1/datasets/FUELHH/stream",
    );
    url.searchParams.set("publishDateTimeFrom", from);
    url.searchParams.set("publishDateTimeTo", to);
    url.searchParams.set("fuelType", "WIND");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), { next: { revalidate: 300 } });
    if (!res.ok) throw new Error(`Elexon error: ${res.status}`);

    const raw = await res.json();

    // Normalise: keep only startTime + generation, dedupe by startTime (keep latest)
    const map = new Map<string, number>();
    for (const item of raw) {
      if (
        item.fuelType === "WIND" &&
        item.startTime &&
        item.generation != null
      ) {
        map.set(item.startTime, item.generation);
      }
    }

    const data = Array.from(map.entries())
      .map(([startTime, generation]) => ({ startTime, generation }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
