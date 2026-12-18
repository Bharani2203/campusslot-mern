import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function TrendChart({ data = [] }) {
  return (
    <div className="chart-wrap">
      {!data.length ? <div className="empty-state">No recent booking activity.</div> : (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid stroke="#e2e8f0" strokeDasharray="4 4" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(date) => date.slice(5)} tickLine={false} axisLine={false} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
            <Tooltip labelFormatter={(date) => `Created ${date}`} />
            <Line type="monotone" dataKey="count" name="Bookings" stroke="#4f46e5" strokeWidth={3} dot={{ r: 3, fill: '#4f46e5' }} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
