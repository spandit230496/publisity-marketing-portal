import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Box, Typography, Card, CardContent, Grid, Button, Stack, Chip, TextField, MenuItem,
  Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress, Tabs, Tab,
  List, ListItem, ListItemButton, ListItemText, ListItemAvatar, Avatar, Divider, Alert,
  FormControlLabel, Checkbox,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import SendIcon from '@mui/icons-material/Send';
import EditIcon from '@mui/icons-material/Edit';
import StopIcon from '@mui/icons-material/Stop';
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
  // Mode selection for sending an offer (Manual now vs Automatic scheduled)
  const [modeOpen, setModeOpen] = useState(null); // offer being sent (null = closed)
  const [mode, setMode] = useState('Manual'); // 'Manual' | 'Automatic'
  const [scheduledAt, setScheduledAt] = useState('');
  const [repeatDaily, setRepeatDaily] = useState(false);
  // Stop a recurring schedule
  const [stopTarget, setStopTarget] = useState(null);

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

  // Active recurring (repeat_daily) schedules so the user can stop them.
  const schedulesQ = useQuery({
    queryKey: ['occasion-schedules', activeBusiness],
    queryFn: () => frappe.getList('Occasion Campaign', {
      filters: JSON.stringify([['business', '=', activeBusiness], ['repeat_daily', '=', 1], ['campaign_status', 'in', ['Scheduled', 'Running', 'Draft']]]),
      fields: JSON.stringify(['name', 'campaign_name', 'occasion_type', 'scheduled_datetime', 'campaign_status', 'repeat_daily', 'sent_count']),
      order_by: 'creation desc',
    }),
    enabled: !!activeBusiness,
  });

  const stopMutation = useMutation({
    mutationFn: (name) => callMethod('whatsapp_marketing.api.occasion_campaign.stop', { campaign: name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['occasion-schedules'] });
      setStopTarget(null);
    },
    onError: (e) => toastError(e.message),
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

  // Create an Occasion Campaign for the offer with the chosen mode, then
  // (Manual) preview + confirm, or (Automatic) schedule for the given datetime.
  const startSend = async (offer, sendMode = 'Manual', when = '', repeat = false) => {
    try {
      setSendTarget({ offer });
      const isAutomatic = sendMode === 'Automatic';
      const payload = {
        campaign_name: `${offer.offer_name} — ${offer.occasion_type}`,
        business: activeBusiness,
        occasion_type: offer.occasion_type,
        sending_mode: sendMode,
        occasion_offer: offer.name,
        campaign_status: isAutomatic ? 'Scheduled' : 'Draft',
        eligible_count: 0,
        sent_count: 0,
        repeat_daily: repeat ? 1 : 0,
      };
      if (isAutomatic) {
        if (!when) throw new Error('Please choose a schedule date and time.');
        payload.scheduled_datetime = when;
      }
      const created = await frappe.create('Occasion Campaign', payload);
      const campaign = created?.message?.name || created?.name;
      if (isAutomatic) {
        // Automatic: just schedule — the scheduler fires it at the given time.
        setSendTarget(null);
        setSendPreview(null);
        alert(`Offer scheduled for ${new Date(when).toLocaleString()}${repeat ? ' and will repeat daily until stopped.' : '. It will send automatically at that time.'}`);
        return;
      }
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
        <>
        {schedulesQ.data?.message?.length > 0 && (
          <Box sx={{ mb: 3 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
              Active schedules (repeat daily)
            </Typography>
            <Stack spacing={1}>
              {schedulesQ.data.message.map((s) => (
                <Card key={s.name} variant="outlined">
                  <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{s.campaign_name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Next: {s.scheduled_datetime ? new Date(s.scheduled_datetime).toLocaleString() : '—'} • {s.occasion_type} • sent {s.sent_count || 0}
                        </Typography>
                      </Box>
                      <Button
                        size="small" color="error" variant="outlined"
                        startIcon={<StopIcon />} disabled={stopMutation.isPending}
                        onClick={() => setStopTarget(s)}
                      >
                        Stop
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              ))}
            </Stack>
          </Box>
        )}
        {offersQ.isLoading ? <Loading label="Loading offers..." /> : offersQ.data?.message?.length ? (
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
                      onClick={() => { setModeOpen(o); setMode('Manual'); setScheduledAt(''); setRepeatDaily(false); }}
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
        ) : <EmptyState icon="🎁" title="No offers" subtitle="Create an offer to attach to campaigns." />}
        </>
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

      {/* Send mode selection dialog (Manual now vs Automatic scheduled) */}
      <Dialog open={Boolean(modeOpen)} onClose={() => setModeOpen(null)} fullWidth maxWidth="xs">
        <DialogTitle>Send "{modeOpen?.offer_name}"</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography variant="body2" color="text.secondary">
              Choose how to send this offer to eligible customers.
            </Typography>
            <TextField select fullWidth label="Send Mode" value={mode} onChange={(e) => setMode(e.target.value)}>
              <MenuItem value="Manual">Manual — send now (confirm first)</MenuItem>
              <MenuItem value="Automatic">Automatic — schedule for a date & time</MenuItem>
            </TextField>
            {mode === 'Automatic' && (
              <>
                <TextField
                  fullWidth type="datetime-local" label="Schedule date & time"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  InputLabelProps={{ shrink: true }}
                  helperText="The offer is queued and sends automatically at this time."
                />
                <FormControlLabel
                  control={<Checkbox checked={repeatDaily} onChange={(e) => setRepeatDaily(e.target.checked)} />}
                  label="Repeat daily until stopped"
                />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setModeOpen(null)}>Cancel</Button>
          <Button
            variant="contained" color="success"
            disabled={mode === 'Automatic' && !scheduledAt}
            onClick={() => {
              const offer = modeOpen;
              setModeOpen(null);
              startSend(offer, mode, scheduledAt, repeatDaily);
            }}
          >
            {mode === 'Automatic' ? 'Schedule' : 'Continue'}
          </Button>
        </DialogActions>
      </Dialog>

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

      {/* Stop recurring schedule confirm dialog */}
      <Dialog open={Boolean(stopTarget)} onClose={() => !stopMutation.isPending && setStopTarget(null)} fullWidth maxWidth="xs">
        <DialogTitle>Stop recurring schedule?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This will stop "{stopTarget?.campaign_name}" from sending daily. Already scheduled messages are not affected.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStopTarget(null)} disabled={stopMutation.isPending}>Cancel</Button>
          <Button
            variant="contained" color="error" disabled={stopMutation.isPending}
            onClick={() => stopMutation.mutate(stopTarget?.name)}
          >
            {stopMutation.isPending ? <CircularProgress size={20} /> : 'Stop Schedule'}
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
