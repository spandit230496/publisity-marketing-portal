import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid, Stack, Chip, TextField, MenuItem, Divider, Button,
} from '@mui/material';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, BarChart, Bar, Legend } from 'recharts';
import { biz, callMethod } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Loading, EmptyState, CardSkeleton } from '../../components/Common';

function useReport(name, days) {
  const { activeBusiness } = useAuth();
  return useQuery({
    queryKey: ['report', name, activeBusiness, days],
    queryFn: () => callMethod('frappe.desk.query_report.run', { report_name: name, filters: { business: activeBusiness }, from_date: undefined, to_date: undefined }),
    enabled: !!activeBusiness,
  });
}

export default function Analytics() {
  const { activeBusiness } = useAuth();
  const [days, setDays] = useState(30);

  const trend = useQuery({
    queryKey: ['trend', activeBusiness, days],
    queryFn: () => biz.campaignTrend(activeBusiness, days),
    enabled: !!activeBusiness,
  });

  const reportMap = {
    'Message Delivery Summary': useReport('Message Delivery Summary', days),
    'Coupon Summary': useReport('Coupon Summary', days),
    'Customer Summary': useReport('Customer Summary', days),
    'Campaign Performance': useReport('Campaign Performance', days),
  };

  const trendData = (trend.data?.labels || []).map((l, i) => ({
    day: l, sent: trend.data.sent[i], delivered: trend.data.delivered[i],
  }));

  const renderReportTable = (name) => {
    const r = reportMap[name];
    if (r.isLoading) return <CardSkeleton height={140} />;
    if (r.isError) return <Typography variant="body2" color="text.secondary">Could not load {name}: {r.error.message}</Typography>;
    const rows = r.data?.message?.result || r.data?.message || [];
    if (!rows || !rows.length) return <Typography variant="body2" color="text.secondary">No data for {name}.</Typography>;
    const cols = Object.keys(rows[0]);
    return (
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr>{cols.map((c) => <th key={c} style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '2px solid #eee' }}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {rows.slice(0, 8).map((row, i) => (
              <tr key={i}>
                {cols.map((c) => <td key={c} style={{ padding: '6px 8px', borderBottom: '1px solid #f3f3f3' }}>{String(row[c] ?? '')}</td>)}
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    );
  };

  return (
    <Box>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Typography variant="h5">Analytics</Typography>
        <TextField select size="small" value={days} onChange={(e) => setDays(Number(e.target.value))} sx={{ minWidth: 120 }}>
          <MenuItem value={7}>Last 7 days</MenuItem>
          <MenuItem value={14}>Last 14 days</MenuItem>
          <MenuItem value={30}>Last 30 days</MenuItem>
          <MenuItem value={90}>Last 90 days</MenuItem>
        </TextField>
      </Stack>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="h6" sx={{ mb: 1 }}>Message Activity</Typography>
          {trend.isLoading ? <CardSkeleton height={220} /> : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="sent" stroke="#075E54" strokeWidth={2} name="Sent" />
                <Line type="monotone" dataKey="delivered" stroke="#25D366" strokeWidth={2} name="Delivered" />
              </LineChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Grid container spacing={1.5}>
        {[
          ['Campaign Performance', 'Campaign Performance'],
          ['Message Delivery Summary', 'Message Delivery Summary'],
          ['Coupon Summary', 'Coupon Summary'],
          ['Customer Summary', 'Customer Summary'],
        ].map(([label, name]) => (
          <Grid item size={{xs: 12, md: 6}}key={name}>
            <Card>
              <CardContent>
                <Typography variant="h6" sx={{ mb: 1 }}>{label}</Typography>
                {renderReportTable(name)}
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
