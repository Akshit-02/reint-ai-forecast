"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";

const ForecastChart = dynamic(
  () => import("@/components/charts/ForecastChart"),
  {
    ssr: false,
  },
);

type DataPoint = { time: string; actual?: number; forecast?: number };

// Stats helper
function calcStats(data: DataPoint[]) {
  const paired = data.filter((d) => d.actual != null && d.forecast != null);
  if (!paired.length) return null;
  const errors = paired.map((d) => Math.abs(d.forecast! - d.actual!));
  const mae = errors.reduce((a, b) => a + b, 0) / errors.length;
  const rmse = Math.sqrt(
    errors.map((e) => e * e).reduce((a, b) => a + b, 0) / errors.length,
  );
  const sorted = [...errors].sort((a, b) => a - b);
  const p99 = sorted[Math.floor(sorted.length * 0.99)];
  return {
    mae: Math.round(mae),
    rmse: Math.round(rmse),
    p99: Math.round(p99),
    n: paired.length,
  };
}

export default function Home() {
  const [startDate, setStartDate] = useState("2024-01-01");
  const [endDate, setEndDate] = useState("2024-01-07");
  const [horizon, setHorizon] = useState(4);
  const [chartData, setChartData] = useState<DataPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const from = `${startDate}T00:00:00Z`;
      const to = `${endDate}T23:59:59Z`;

      // Change this in fetchData():
      const [actualsRes, forecastsRes] = await Promise.all([
        fetch(`/api/actuals?from=${startDate}&to=${endDate}`),
        fetch(
          `/api/forecasts?from=${startDate}&to=${endDate}&horizon=${horizon}`,
        ),
      ]);

      if (!actualsRes.ok || !forecastsRes.ok) throw new Error("API error");

      const actuals: { startTime: string; generation: number }[] =
        await actualsRes.json();

      const forecasts: { startTime: string; generation: number }[] =
        await forecastsRes.json();

      // Merge on startTime
      const actualMap = new Map(
        actuals.map((a) => [a.startTime, a.generation]),
      );
      const forecastMap = new Map(
        forecasts.map((f) => [f.startTime, f.generation]),
      );
      const merged: DataPoint[] = forecasts
        .map((f) => {
          const actual = actualMap.get(f.startTime);

          if (actual === undefined) return null;

          return {
            time: f.startTime,
            actual,
            forecast: f.generation,
          };
        })
        .filter(Boolean) as DataPoint[];

      setChartData(merged);
    } catch (e: any) {
      setError(e.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, horizon]);

  useEffect(() => {
    fetchData();
  }, []);

  const stats = calcStats(chartData);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight">
          🌬️ UK Wind Power Forecast Monitor
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          National-level wind generation - actual vs forecast (Jan 2024)
        </p>
      </div>

      {/* Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          {/* Start date */}
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-medium uppercase tracking-wide">
              Start time
            </label>
            <input
              type="date"
              value={startDate}
              min="2024-01-01"
              max="2024-01-31"
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* End date */}
          <div>
            <label className="block text-xs text-slate-400 mb-1.5 font-medium uppercase tracking-wide">
              End time
            </label>
            <input
              type="date"
              value={endDate}
              min="2024-01-01"
              max="2024-01-31"
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Horizon slider */}
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="block text-xs text-slate-400 mb-1.5 font-medium uppercase tracking-wide">
              Forecast horizon -{" "}
              <span className="text-slate-200">{horizon} hrs</span>
            </label>
            <input
              type="range"
              min="0"
              max="48"
              step="1"
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              className="w-full accent-blue-500"
            />
            <div className="flex justify-between text-xs text-slate-600">
              <span>0 hr</span>
              <span>48 hr</span>
            </div>
          </div>

          {/* Submit */}

          <button
            onClick={fetchData}
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-sm rounded-lg px-4 py-2.5 transition-colors"
          >
            {loading ? "Loading…" : "Update chart"}
          </button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Data points", value: stats.n.toLocaleString() },
            { label: "MAE", value: `${stats.mae.toLocaleString()} MW` },
            { label: "RMSE", value: `${stats.rmse.toLocaleString()} MW` },
            { label: "P99 error", value: `${stats.p99.toLocaleString()} MW` },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-slate-900 border border-slate-800 rounded-xl p-4"
            >
              <div className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                {s.label}
              </div>
              <div className="text-xl font-semibold text-slate-100">
                {s.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
        {/* Legend hint */}
        <div className="flex gap-5 mb-4 text-xs text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-6 h-0.5 bg-blue-500 rounded"></span>{" "}
            Actual generation
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-6 border-t-2 border-dashed border-green-500"></span>{" "}
            Forecast generation
          </span>
        </div>

        {error ? (
          <div className="text-red-400 text-sm text-center py-8">{error}</div>
        ) : loading ? (
          <div className="flex items-center justify-center h-64 text-slate-500 text-sm">
            Fetching data…
          </div>
        ) : (
          <ForecastChart data={chartData} />
        )}
      </div>

      {/* Footer note */}
      <p className="text-center text-slate-600 text-xs mt-6">
        Data source: Elexon BMRS · Jan 2024 · Showing latest forecast published
        ≥ {horizon}h before each target time
      </p>
    </main>
  );
}
