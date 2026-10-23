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
  PieChart,
  Pie,
  Cell,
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

export function PropertyDistributionChart({
  data,
  tooltipLabel,
}: {
  data: { name: string; value: number; color: string }[];
  tooltipLabel: string;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={5}
          dataKey="value"
        >
          {data.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          formatter={(value) => [value, tooltipLabel]}
          contentStyle={{
            backgroundColor: "var(--color-surface)",
            border: "1px solid var(--color-border-light)",
            borderRadius: "8px",
          }}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
