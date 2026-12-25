import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Box, Typography, Card, CardContent, Grid, Button, Stack, Chip, TextField, MenuItem,
  Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress, Tabs, Tab,
  List, ListItem, ListItemButton, ListItemText, ListItemAvatar, Avatar, Divider, Alert,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import SendIcon from '@mui/icons-material/Send';
import EditIcon from '@mui/icons-material/Edit';
import { frappe, toastError, callMethod } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Loading, EmptyState } from '../components/Common';

export default function Offers() {
  const { activeBusiness } = useAuth();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('add') ? 1 : 0);
  const [addOpen, setAddOpen] = useState(Boolean(params.get('add')));
  const [editing, setEditing] = useState(null); // offer doc being edited (null = create)
  const [form, setForm] = useState({
    offer_name: '', occasion_type: 'Birthday', active: 1, discount_type: 'Percentage',
    discount_value: 0, validity_days: 7, coupon_prefix: '', maximum_usage: 100,
    minimum_order_value: 0, maximum_discount: 0,
  });
  // Manual "Send offer" flow state
  const [sendTarget, setSendTarget] = useState(null); // { offer, campaign }
  const [sendPreview, setSendPreview] = useState(null);
  const [sending, setSending] = useState(false);

  const offersQ = useQuery({
    queryKey: ['offers', activeBusiness],
    queryFn: () => frappe.getList('Occasion Offer', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      fields: JSON.stringify(['name', 'offer_name', 'occasion_type', 'active', 'discount_type', 'discount_value', 'validity_days', 'coupon_prefix', 'maximum_usage', 'minimum_order_value', 'maximum_discount']),
      order_by: 'creation desc',
    }),
    enabled: !!activeBusiness,
  });

  const couponsQ = useQuery({
    queryKey: ['coupons', activeBusiness],
    queryFn: () => frappe.getList('Marketing Coupon', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      fields: JSON.stringify(['name', 'coupon_code', 'customer', 'occasion_type', 'issue_date', 'expiry_date', 'redemption_status']),
      order_by: 'creation desc',
      limit_page_length: 200,
    }),
    enabled: !!activeBusiness,
  });

  const addMutation = useMutation({
    mutationFn: (data) => frappe.create('Occasion Offer', { ...data, business: activeBusiness }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offers'] });
      setAddOpen(false);
      setEditing(null);
      setForm({ offer_name: '', occasion_type: 'Birthday', active: 1, discount_type: 'Percentage', discount_value: 0, validity_days: 7, coupon_prefix: '', maximum_usage: 100, minimum_order_value: 0, maximum_discount: 0 });
    },
    onError: (e) => toastError(e.message),
  });

  // Edit an existing offer (same dialog, pre-filled, save via set_value per field).
  const editMutation = useMutation({
    mutationFn: (data) => frappe.update('Occasion Offer', editing.name, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['offers'] });
      setAddOpen(false);
      setEditing(null);
      setForm({ offer_name: '', occasion_type: 'Birthday', active: 1, discount_type: 'Percentage', discount_value: 0, validity_days: 7, coupon_prefix: '', maximum_usage: 100, minimum_order_value: 0, maximum_discount: 0 });
    },
    onError: (e) => toastError(e.message),
  });

  // Toggle active/inactive.
  const toggleMutation = useMutation({
    mutationFn: ({ name, active }) => frappe.update('Occasion Offer', name, { active }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['offers'] }),
    onError: (e) => toastError(e.message),
  });

  // Create a manual Occasion Campaign for the offer, preview it, then send on confirm.
  const startSend = async (offer) => {
    try {
      setSendTarget({ offer });
      const created = await frappe.create('Occasion Campaign', {
        campaign_name: `${offer.offer_name} — ${offer.occasion_type}`,
        business: activeBusiness,
        occasion_type: offer.occasion_type,
        sending_mode: 'Manual',
        occasion_offer: offer.name,
        campaign_status: 'Draft',
        eligible_count: 0,
        sent_count: 0,
      });
      const campaign = created?.message?.name || created?.name;
      const preview = await callMethod('whatsapp_marketing.api.occasion_campaign.preview', { campaign });
      setSendTarget({ offer, campaign, preview: preview?.message });
      setSendPreview(preview?.message || null);
    } catch (e) {
      toastError(e.message);
      setSendTarget(null);
      setSendPreview(null);
    }
  };

  const confirmSend = async () => {
    if (!sendTarget?.campaign) return;
    setSending(true);
    try {
      const res = await callMethod('whatsapp_marketing.api.occasion_campaign.send', {
        campaign: sendTarget.campaign,
        confirm: true,
      });
      setSendTarget(null);
      setSendPreview(null);
      qc.invalidateQueries({ queryKey: ['coupons'] });
      alert(`Sent ${res?.message?.enqueued || 0} message(s).`);
    } catch (e) {
      toastError(e.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5">Offers & Coupons</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddOpen(true)}>
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>Create Offer</Box>
          <Box sx={{ display: { xs: 'block', sm: 'none' } }}>Offer</Box>
        </Button>
      </Box>

      <Tabs value={tab} onChange={(e, v) => setTab(v)} sx={{ mb: 2 }}>
        <Tab label="Offers" />
        <Tab label={`Coupons (${couponsQ.data?.message?.length || 0})`} />
      </Tabs>

      {tab === 0 && (
        offersQ.isLoading ? <Loading label="Loading offers..." /> : offersQ.data?.message?.length ? (
          <Grid container spacing={1.5}>
            {offersQ.data.message.map((o) => (
              <Grid item size={{xs: 12, sm: 6, md: 4}}key={o.name}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                      <Box>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{o.offer_name}</Typography>
                        <Typography variant="caption" color="text.secondary">{o.occasion_type}</Typography>
                      </Box>
                      <Chip label={o.active ? 'Active' : 'Inactive'} size="small" color={o.active ? 'success' : 'default'} />
                    </Stack>
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: 'wrap' }}>
                      <Chip label={`${o.discount_type === 'Percentage' ? o.discount_value + '%' : '₹' + o.discount_value} off`} size="small" variant="outlined" />
                      <Chip label={`${o.validity_days}d validity`} size="small" variant="outlined" />
                    </Stack>
                    <Button
                      fullWidth variant="contained" color="success" size="small"
                      startIcon={<SendIcon />} sx={{ mt: 2 }}
                      onClick={() => startSend(o)}
                    >
                      Send Offer
                    </Button>
                    <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                      <Button
                        size="small" variant="outlined" startIcon={<EditIcon />}
                        sx={{ flex: 1 }}
                        onClick={() => {
                          setEditing(o);
                          setForm({
                            offer_name: o.offer_name, occasion_type: o.occasion_type,
                            active: o.active ? 1 : 0, discount_type: o.discount_type,
                            discount_value: o.discount_value || 0, validity_days: o.validity_days || 7,
                            coupon_prefix: o.coupon_prefix || '', maximum_usage: o.maximum_usage || 100,
                            minimum_order_value: o.minimum_order_value || 0,
                            maximum_discount: o.maximum_discount || 0,
                          });
                          setAddOpen(true);
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        size="small" variant={o.active ? 'outlined' : 'contained'}
                        color={o.active ? 'warning' : 'success'}
                        disabled={toggleMutation.isPending}
                        sx={{ flex: 1 }}
                        onClick={() => toggleMutation.mutate({ name: o.name, active: o.active ? 0 : 1 })}
                      >
                        {o.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        ) : <EmptyState icon="🎁" title="No offers" subtitle="Create an offer to attach to campaigns." />
      )}

      {tab === 1 && (
        couponsQ.isLoading ? <Loading label="Loading coupons..." /> : couponsQ.data?.message?.length ? (
          <Card>
            <List disablePadding>
              {couponsQ.data.message.map((c, i) => (
                <ListItem key={c.name} divider={i < couponsQ.data.message.length - 1}>
                  <ListItemAvatar><Avatar sx={{ bgcolor: 'secondary.light' }}><CardGiftcardIcon /></Avatar></ListItemAvatar>
                  <ListItemText
                    primary={c.coupon_code}
                    secondary={`${c.customer || '—'} • ${c.occasion_type || ''} • Expires ${c.expiry_date || '—'}`}
                  />
                  <Chip label={c.redemption_status} size="small" color={c.redemption_status === 'Used' ? 'success' : c.redemption_status === 'Expired' ? 'default' : 'warning'} />
                </ListItem>
              ))}
            </List>
          </Card>
        ) : <EmptyState icon="🏷️" title="No coupons" subtitle="Coupons are generated when a campaign runs." />
      )}

      {/* Send offer confirm dialog */}
      <Dialog open={Boolean(sendTarget?.campaign)} onClose={() => !sending && setSendTarget(null)} fullWidth maxWidth="sm">
        <DialogTitle>Send "{sendTarget?.offer?.offer_name}"?</DialogTitle>
        <DialogContent>
          {sendPreview && (
            <Stack spacing={1.5}>
              <Typography variant="body2">
                <b>Mode:</b> Manual (button click) • <b>Occasion:</b> {sendTarget?.offer?.occasion_type}
              </Typography>
              <Typography variant="body2">
                <b>Eligible customers:</b> {sendPreview.eligible_count || 0}
              </Typography>
              {sendPreview.preview ? (
                <Alert severity="info" sx={{ whiteSpace: 'pre-wrap' }}>{sendPreview.preview}</Alert>
              ) : (
                <Alert severity="warning">No eligible customers for this occasion right now.</Alert>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => !sending && setSendTarget(null)} disabled={sending}>Cancel</Button>
          <Button
            variant="contained" color="success" disabled={sending || (sendPreview && !sendPreview.eligible_count)}
            onClick={confirmSend}
          >
            {sending ? <CircularProgress size={20} /> : 'Confirm Send'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Create / Edit offer dialog */}
      <Dialog open={addOpen} onClose={() => { setAddOpen(false); setEditing(null); }} fullWidth maxWidth="sm">
        <DialogTitle>{editing ? 'Edit Offer' : 'Create Offer'}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0 }}>
            <Grid item size={{xs: 12}}><TextField fullWidth label="Offer Name" value={form.offer_name} onChange={(e) => setForm({ ...form, offer_name: e.target.value })} required /></Grid>
            <Grid item size={{xs: 12}}>
              <TextField select fullWidth label="Occasion Type" value={form.occasion_type} onChange={(e) => setForm({ ...form, occasion_type: e.target.value })}>
                {['Birthday', 'Wedding Anniversary', 'Promotional', 'General'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField select fullWidth label="Discount Type" value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })}>
                <MenuItem value="Percentage">Percentage</MenuItem><MenuItem value="Fixed Amount">Fixed Amount</MenuItem>
              </TextField>
            </Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth type="number" label="Discount Value" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value) })} /></Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth type="number" label="Validity (days)" value={form.validity_days} onChange={(e) => setForm({ ...form, validity_days: Number(e.target.value) })} /></Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth label="Coupon Prefix" value={form.coupon_prefix} onChange={(e) => setForm({ ...form, coupon_prefix: e.target.value })} /></Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth type="number" label="Max Usage" value={form.maximum_usage} onChange={(e) => setForm({ ...form, maximum_usage: Number(e.target.value) })} /></Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth type="number" label="Min Order Value" value={form.minimum_order_value} onChange={(e) => setForm({ ...form, minimum_order_value: Number(e.target.value) })} /></Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth type="number" label="Max Discount" value={form.maximum_discount} onChange={(e) => setForm({ ...form, maximum_discount: Number(e.target.value) })} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setAddOpen(false); setEditing(null); }}>Cancel</Button>
          <Button
            variant="contained" disabled={(editing ? editMutation.isPending : addMutation.isPending) || !form.offer_name}
            onClick={() => (editing ? editMutation : addMutation).mutate(form)}
          >
            {(editing ? editMutation.isPending : addMutation.isPending) ? <CircularProgress size={20} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
