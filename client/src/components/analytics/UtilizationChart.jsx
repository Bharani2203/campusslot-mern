import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = ['#4f46e5', '#0f766e', '#f59e0b', '#e11d48', '#94a3b8'];

export default function UtilizationChart({ data = [] }) {
  return (
    <div className="chart-wrap">
      {!data.length ? <div className="empty-state">No bookings to chart yet.</div> : (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="count" nameKey="resourceType" innerRadius={62} outerRadius={96} paddingAngle={4}>
              {data.map((entry, index) => <Cell key={entry.resourceType} fill={COLORS[index % COLORS.length]} />)}
            </Pie>
            <Tooltip formatter={(value, name) => [value, name]} />
          </PieChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
