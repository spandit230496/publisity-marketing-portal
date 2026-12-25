import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Box, Grid, Typography, Card, CardContent, CardActionArea, Stack, Chip, Divider,
} from '@mui/material';
import PeopleIcon from '@mui/icons-material/People';
import CampaignIcon from '@mui/icons-material/Campaign';
import SendIcon from '@mui/icons-material/Send';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import RedeemIcon from '@mui/icons-material/Redeem';
import AddIcon from '@mui/icons-material/Add';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import CakeIcon from '@mui/icons-material/Cake';
import FavoriteIcon from '@mui/icons-material/Favorite';
import LocalOfferIcon from '@mui/icons-material/LocalOffer';
import BarChartIcon from '@mui/icons-material/BarChart';
import ScheduleIcon from '@mui/icons-material/Schedule';
import PendingActionsIcon from '@mui/icons-material/PendingActions';
import { useQuery as useQueryHook } from '@tanstack/react-query';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { biz, frappe, callMethod } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { StatCard, Loading, EmptyState, CardSkeleton } from '../components/Common';
import QrOnboardingStep from '../components/QrOnboardingStep';

function useDashboardData() {
  const { activeBusiness } = useAuth();
  return useQuery({
    queryKey: ['dashboard', activeBusiness],
    queryFn: () => biz.dashboard(activeBusiness),
    enabled: !!activeBusiness,
  });
}

function useTodayOccasions(type) {
  const { activeBusiness } = useAuth();
  const customersQ = useQuery({
    queryKey: ['customers-map', activeBusiness],
    queryFn: () => frappe.getList('Customer Contact', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      fields: JSON.stringify(['name', 'customer_name', 'mobile_number']),
      limit_page_length: 0,
    }),
    enabled: !!activeBusiness,
  });
  return useQuery({
    queryKey: ['today-occasions', type, activeBusiness],
    queryFn: async () => {
      // Customer Occasion where occasion_type=type and month+day == today
      const now = new Date();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const res = await frappe.getList('Customer Occasion', {
        filters: JSON.stringify([
          ['business', '=', activeBusiness],
          ['occasion_type', '=', type],
          ['active', '=', 1],
        ]),
        fields: JSON.stringify(['name', 'customer', 'occasion_date', 'partner_name']),
        limit_page_length: 0,
      });
      // Resolve customer docname -> customer_name for display (Customer Occasion
      // has no customer_name field; customer is a Link to Customer Contact).
      const nameMap = {};
      (customersQ.data?.message || []).forEach((c) => { nameMap[c.name] = c.customer_name || c.name; });
      const rows = (res.message || [])
        .filter((r) => {
          if (!r.occasion_date) return false;
          const d = new Date(r.occasion_date);
          return String(d.getMonth() + 1).padStart(2, '0') === mm && String(d.getDate()).padStart(2, '0') === dd;
        })
        .map((r) => ({ ...r, customer_name: nameMap[r.customer] || r.customer }));
      return rows;
    },
    enabled: !!activeBusiness && !customersQ.isLoading,
  });
}

function useScheduledCampaigns() {
  const { activeBusiness } = useAuth();
  return useQuery({
    queryKey: ['scheduled-campaigns', activeBusiness],
    queryFn: () =>
      frappe.getList('Marketing Campaign', {
        filters: JSON.stringify([
          ['business', '=', activeBusiness],
          ['sending_mode', '=', 'Scheduled'],
          ['campaign_status', 'in', ['Draft', 'Scheduled', 'Running']],
        ]),
        fields: JSON.stringify(['name', 'campaign_name', 'campaign_type', 'scheduled_datetime', 'campaign_status']),
        order_by: 'scheduled_datetime asc',
        limit_page_length: 10,
      }),
    enabled: !!activeBusiness,
  });
}

function usePendingMessages() {
  const { activeBusiness } = useAuth();
  return useQuery({
    queryKey: ['pending-messages', activeBusiness],
    queryFn: () =>
      frappe.getList('Message Queue', {
        filters: JSON.stringify([
          ['business', '=', activeBusiness],
          ['status', 'in', ['Pending', 'Queued', 'Sending']],
        ]),
        fields: JSON.stringify(['name', 'customer', 'message_type', 'status', 'scheduled_datetime']),
        order_by: 'creation desc',
        limit_page_length: 8,
      }),
    enabled: !!activeBusiness,
  });
}

function QuickAction({ title, subtitle, icon, color, onClick }) {
  return (
    <Card sx={{ height: '100%', width: '100%' }}>
      <CardActionArea onClick={onClick} sx={{ height: '100%', width: '100%' }}>
        <CardContent sx={{ p: 2, textAlign: 'center', overflow: 'hidden' }}>
          <Box sx={{ color, mb: 1, fontSize: 40 }}>{icon}</Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{title}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
        </CardContent>
      </CardActionArea>
    </Card>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { activeBusiness, businesses } = useAuth();
  const dash = useDashboardData();
  const trend = useQuery({
    queryKey: ['trend', activeBusiness],
    queryFn: () => biz.campaignTrend(activeBusiness, 14),
    enabled: !!activeBusiness,
  });
  const deliveredQ = useQuery({
    queryKey: ['delivered-count', activeBusiness],
    queryFn: () => frappe.getList('Message Queue', {
      filters: JSON.stringify([['business', '=', activeBusiness], ['status', 'in', ['Delivered', 'Read', 'Sent']]]),
      fields: JSON.stringify(['name']),
      limit_page_length: 0,
    }),
    enabled: !!activeBusiness,
  });
  const redeemedQ = useQuery({
    queryKey: ['redeemed-count', activeBusiness],
    queryFn: () => frappe.getList('Marketing Coupon', {
      filters: JSON.stringify([['business', '=', activeBusiness], ['redemption_status', '=', 'Used']]),
      fields: JSON.stringify(['name']),
      limit_page_length: 0,
    }),
    enabled: !!activeBusiness,
  });
  const birthdays = useTodayOccasions('Birthday');
  const anniversaries = useTodayOccasions('Wedding Anniversary');
  const scheduled = useScheduledCampaigns();
  const pending = usePendingMessages();

  if (dash.isLoading) return <Loading label="Loading dashboard..." />;
  if (dash.isError) return <EmptyState title="Could not load dashboard" subtitle={dash.error.message} />;

  const totals = dash.data?.message?.totals || {};
  const trendData = (trend.data?.message?.labels || []).map((l, i) => ({
    day: l,
    sent: trend.data.message.sent[i],
    delivered: trend.data.message.delivered[i],
  }));

  const bizName = activeBusiness ? (businesses.find((b) => b.name === activeBusiness)?.business_name || activeBusiness) : 'Dashboard';

  return (
    <Box>
      <Box sx={{ mb: 2 }}>
        <Typography variant="h5">{bizName}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 600 }}>
          Marketing overview
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, fontWeight: 500 }}>
          {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </Typography>
      </Box>

      {/* QR onboarding step — shown after login as the first guided step */}
      <QrOnboardingStep />

      {/* Quick actions */}
      <Typography variant="overline" color="text.secondary">Quick Actions</Typography>
      <Grid container spacing={1.5} sx={{ mb: 3 }}>
        {[
          { title: 'Create Campaign', icon: <AddIcon />, color: 'primary.main', onClick: () => navigate('/campaigns/new') },
          { title: 'Add Customer', icon: <PersonAddIcon />, color: 'secondary.main', onClick: () => navigate('/customers?add=1') },
          { title: 'Send Birthday Wishes', icon: <CakeIcon />, color: '#FF9800', onClick: () => navigate('/campaigns/new?type=Birthday') },
          { title: 'Send Anniversary Wishes', icon: <FavoriteIcon />, color: '#E91E63', onClick: () => navigate('/campaigns/new?type=Wedding%20Anniversary') },
          { title: 'Create Offer', icon: <LocalOfferIcon />, color: '#9C27B0', onClick: () => navigate('/offers?add=1') },
          { title: 'Campaign Reports', icon: <BarChartIcon />, color: '#607D8B', onClick: () => navigate('/more/analytics') },
        ].map((a) => (
          <Grid item size={{xs: 6, sm: 4, md: 2}}key={a.title} sx={{ minWidth: 0 }}>
            <QuickAction {...a} />
          </Grid>
        ))}
      </Grid>

      {/* Two-column body: narrow stats (left, ~1/3) + wide content (right, ~2/3) */}
      <Grid container spacing={1.5}>
        {/* LEFT COLUMN — stat / number cards */}
        <Grid item size={{xs: 12, md: 4}}>
          <Grid container spacing={1.5}>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Customers" value={totals.customers} icon={<PeopleIcon />} /></Grid>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Campaigns" value={totals.campaigns} icon={<CampaignIcon />} /></Grid>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Messages Sent" value={totals.messages} icon={<SendIcon />} color="primary.light" /></Grid>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Failed" value={totals.failed} icon={<ErrorIcon />} color="error.main" /></Grid>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Coupons" value={totals.coupons} icon={<CardGiftcardIcon />} color="#9C27B0" /></Grid>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Active Campaigns" value={totals.campaigns} icon={<CampaignIcon />} color="secondary.main" /></Grid>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Delivered" value={deliveredQ.data?.message?.length ?? totals.delivered ?? '—'} icon={<CheckCircleIcon />} color="success.main" /></Grid>
            <Grid item size={{xs: 6, sm: 4, md: 12}}><StatCard title="Coupons Redeemed" value={redeemedQ.data?.message?.length ?? totals.redeemed ?? '—'} icon={<RedeemIcon />} color="warning.main" /></Grid>
          </Grid>
        </Grid>

        {/* RIGHT COLUMN — charts, occasions, campaigns, pending */}
        <Grid item size={{xs: 12, md: 8}}>
          <Grid container spacing={1.5}>
            {/* Trend chart */}
            <Grid item size={{xs: 12}}>
              <Card>
                <CardContent>
                  <Typography variant="h6" sx={{ mb: 1 }}>14-Day Activity</Typography>
                  {trend.isLoading ? <CardSkeleton height={200} /> : (
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={trendData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                        <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="sent" stroke="#075E54" strokeWidth={2} name="Sent" />
                        <Line type="monotone" dataKey="delivered" stroke="#25D366" strokeWidth={2} name="Delivered" />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </Grid>

            {/* Today's occasions — Birthdays + Anniversaries side-by-side */}
            <Grid item size={{xs: 12, sm: 6}}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ pb: 1 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>Today's Birthdays <Chip label={birthdays.data?.length || 0} size="small" color="warning" /></Typography>
                  {birthdays.isLoading ? <CardSkeleton height={60} /> : birthdays.data?.length ? (
                    birthdays.data.slice(0, 3).map((b) => (
                      <Typography key={b.name} variant="body2" sx={{ mb: 0.5 }}>🎂 {b.customer_name || b.customer}</Typography>
                    ))
                  ) : <Typography variant="body2" color="text.secondary">No birthdays today</Typography>}
                </CardContent>
              </Card>
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ pb: 1 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>Today's Anniversaries <Chip label={anniversaries.data?.length || 0} size="small" color="secondary" /></Typography>
                  {anniversaries.isLoading ? <CardSkeleton height={60} /> : anniversaries.data?.length ? (
                    anniversaries.data.slice(0, 3).map((b) => (
                      <Typography key={b.name} variant="body2" sx={{ mb: 0.5 }}>💞 {b.customer_name || b.customer}</Typography>
                    ))
                  ) : <Typography variant="body2" color="text.secondary">No anniversaries today</Typography>}
                </CardContent>
              </Card>
            </Grid>

            {/* Scheduled campaigns */}
            <Grid item size={{xs: 12, sm: 6}}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ pb: 1 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}><ScheduleIcon sx={{ mr: 0.5, fontSize: 20 }} /> Scheduled Campaigns</Typography>
                  {scheduled.isLoading ? <CardSkeleton height={80} /> : scheduled.data?.message?.length ? (
                    scheduled.data.message.map((c) => (
                      <Stack key={c.name} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{c.campaign_name}</Typography>
                          <Typography variant="caption" color="text.secondary">{c.campaign_type}</Typography>
                        </Box>
                        <Chip label={c.scheduled_datetime ? new Date(c.scheduled_datetime).toLocaleString() : '—'} size="small" />
                      </Stack>
                    ))
                  ) : <Typography variant="body2" color="text.secondary">No scheduled campaigns</Typography>}
                </CardContent>
              </Card>
            </Grid>

            {/* Pending messages */}
            <Grid item size={{xs: 12, sm: 6}}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ pb: 1 }}>
                  <Typography variant="h6" sx={{ mb: 1 }}><PendingActionsIcon sx={{ mr: 0.5, fontSize: 20 }} /> Pending Messages</Typography>
                  {pending.isLoading ? <CardSkeleton height={80} /> : pending.data?.message?.length ? (
                    pending.data.message.map((m) => (
                      <Stack key={m.name} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{m.customer}</Typography>
                          <Typography variant="caption" color="text.secondary">{m.message_type}</Typography>
                        </Box>
                        <Chip label={m.status} size="small" color="info" />
                      </Stack>
                    ))
                  ) : <Typography variant="body2" color="text.secondary">No pending messages</Typography>}
                </CardContent>
              </Card>
            </Grid>
          </Grid>
        </Grid>
      </Grid>
    </Box>
  );
}
