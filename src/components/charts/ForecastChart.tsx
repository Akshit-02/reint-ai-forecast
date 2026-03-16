"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { format, parseISO } from "date-fns";

type DataPoint = { time: string; actual?: number; forecast?: number };

export default function ForecastChart({ data }: { data: DataPoint[] }) {
  if (!data.length) {
    return (
      <div className="flex items-center justify-center h-64 text-slate-400 text-sm">
        No data for the selected range and horizon.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={380}>
      <LineChart data={data} margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
        <XAxis
          dataKey="time"
          tickFormatter={(t) => format(parseISO(t), "dd/MM HH:mm")}
          tick={{ fontSize: 11, fill: "#94a3b8" }}
          interval="preserveStartEnd"
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#94a3b8" }}
          label={{
            value: "MW",
            angle: -90,
            position: "insideLeft",
            fill: "#94a3b8",
            fontSize: 11,
          }}
        />
        <Tooltip
          contentStyle={{
            background: "#0f172a",
            border: "1px solid #334155",
            borderRadius: 8,
          }}
          labelStyle={{ color: "#94a3b8", fontSize: 11 }}
          formatter={(val: number, name: string) => [
            `${val?.toLocaleString()} MW`,
            name === "actual" ? "Actual generation" : "Forecast generation",
          ]}
          labelFormatter={(t) => format(parseISO(t), "dd MMM yyyy HH:mm")}
        />
        <Legend
          formatter={(val) =>
            val === "actual" ? "Actual generation" : "Forecast generation"
          }
          wrapperStyle={{ fontSize: 12, color: "#94a3b8" }}
        />
        <Line
          type="monotone"
          dataKey="actual"
          stroke="#3b82f6"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
        />
        <Line
          type="monotone"
          dataKey="forecast"
          stroke="#22c55e"
          strokeWidth={2}
          dot={false}
          connectNulls={false}
          strokeDasharray="4 2"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
