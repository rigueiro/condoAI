"use client";

import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export function CollectionTrendsChart({
  data,
  formatCurrency,
}: {
  data: { month: string; collected: number; target: number }[];
  formatCurrency: (value: number) => string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border-light)" />
        <XAxis dataKey="month" stroke="var(--color-text-secondary)" />
        <YAxis stroke="var(--color-text-secondary)" />
        <Tooltip
          formatter={(value) => [formatCurrency(value as number), ""]}
          itemStyle={{ color: "var(--color-text-primary)" }}
          labelStyle={{ color: "var(--color-text-primary)" }}
          contentStyle={{
            backgroundColor: "var(--color-background)",
            border: "1px solid var(--color-border-light)",
            borderRadius: "12px",
          }}
        />
        <Bar
          dataKey="collected"
          fill="var(--color-primary)"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="target"
          fill="var(--color-secondary-300)"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
