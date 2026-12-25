import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid, TextField, Button, MenuItem, Stack,
  Chip, CircularProgress, Alert, Avatar, Divider,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import StorefrontIcon from '@mui/icons-material/Storefront';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import QrCodeIcon from '@mui/icons-material/QrCode';
import DownloadIcon from '@mui/icons-material/Download';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LinkIcon from '@mui/icons-material/Link';
import PercentIcon from '@mui/icons-material/Percent';
import { frappe, toastError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Loading, EmptyState } from '../../components/Common';

const CATEGORIES = ['Retail','Restaurant','Salon','Fitness','Electronics','Grocery','Pharmacy','Clothing','Services','Other'];

export default function BusinessProfile() {
  const { activeBusiness } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});

  const bizQ = useQuery({
    queryKey: ['business-profile', activeBusiness],
    queryFn: () => frappe.getDoc('Business Profile', activeBusiness),
    enabled: !!activeBusiness,
  });

  const configQ = useQuery({
    queryKey: ['wa-config', activeBusiness],
    queryFn: () => frappe.getList('WhatsApp Configuration', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      fields: JSON.stringify(['name', 'active', 'whatsapp_business_phone', 'phone_number_id', 'graph_api_version']),
      order_by: 'creation desc',
    }),
    enabled: !!activeBusiness,
  });

  // Active offers (to show the best available discount)
  const offersQ = useQuery({
    queryKey: ['offers-best', activeBusiness],
    queryFn: () => frappe.getList('Occasion Offer', {
      filters: JSON.stringify([['business', '=', activeBusiness], ['active', '=', 1]]),
      fields: JSON.stringify(['name', 'offer_name', 'discount_type', 'discount_value', 'occasion_type']),
      order_by: 'creation desc',
      limit_page_length: 100,
    }),
    enabled: !!activeBusiness,
  });

  const updateMutation = useMutation({
    mutationFn: (data) => frappe.update('Business Profile', activeBusiness, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['business-profile'] });
      setEditing(false);
    },
    onError: (e) => toastError(e.message),
  });

  // Download the QR code image (trigger a browser download).
  const downloadQr = () => {
    const url = b.qr_code;
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${b.business_name || 'business'}-qr.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Copy the registration URL to clipboard.
  const copyLink = async () => {
    const url = b.registration_url || '';
    try {
      await navigator.clipboard.writeText(url);
      toastError('Registration link copied');  // reuse toast (info-style)
    } catch {
      toastError('Could not copy link');
    }
  };

  // Best available discount across active offers (as a percentage).
  const offers = offersQ.data?.message || [];
  const bestOffer = offers
    .filter((o) => o.discount_type === 'Percentage' && o.discount_value)
    .sort((a, z) => (z.discount_value || 0) - (a.discount_value || 0))[0];
  const bestDiscount = bestOffer ? Math.round(bestOffer.discount_value) : 20;

  if (bizQ.isLoading) return <Loading label="Loading profile..." />;
  if (bizQ.isError) return <EmptyState title="Error" subtitle={bizQ.error.message} />;

  const b = bizQ.data?.message || {};
  const f = form.business_name ? form : {
    business_name: b.business_name, business_category: b.business_category || '',
    business_address: b.business_address || '', contact_number: b.contact_number || '',
    email: b.email || '', whatsapp_business_phone: b.whatsapp_business_phone || '',
  };

  const config = configQ.data?.message?.[0];

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h5" sx={{ flexGrow: 1 }}>Business Profile</Typography>
        <Button variant="outlined" startIcon={<EditIcon />} onClick={() => { setForm(f); setEditing(!editing); }}>
          {editing ? 'Cancel' : 'Edit'}
        </Button>
      </Stack>

      {/* WhatsApp config status */}
      <Alert
        severity={config?.active ? 'success' : 'warning'}
        icon={config?.active ? <CheckCircleIcon /> : <WarningIcon />}
        sx={{ mb: 2 }}
        action={
          !config?.active ? (
            <Button color="inherit" size="small" href="#/more/whatsapp-config">Configure</Button>
          ) : null
        }
      >
        {config?.active
          ? `WhatsApp connected — ${config.whatsapp_business_phone || ''}${config.graph_api_version ? ` (Graph API ${config.graph_api_version})` : ''}`
          : 'WhatsApp configuration incomplete. Set up your WhatsApp Business number to send messages.'}
      </Alert>

      <Card>
        <CardContent>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Avatar sx={{ width: 64, height: 64, bgcolor: 'primary.main' }}>
              <StorefrontIcon sx={{ fontSize: 36 }} />
            </Avatar>
            <Box>
              <Typography variant="h5">{b.business_name}</Typography>
              <Chip label={b.status || 'Active'} size="small" color={b.status === 'Active' ? 'success' : 'default'} sx={{ mt: 0.5 }} />
            </Box>
          </Stack>

          {/* QR code — display + download */}
          <Card variant="outlined" sx={{ mb: 2, bgcolor: 'background.default' }}>
            <CardContent>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'center', sm: 'flex-start' }}>
                <Box sx={{ flexShrink: 0, textAlign: 'center' }}>
                  {b.qr_code ? (
                    <Box
                      component="img"
                      src={b.qr_code}
                      alt="Registration QR code"
                      sx={{ width: 150, height: 150, borderRadius: 2, bgcolor: '#fff', p: 1, border: '1px solid', borderColor: 'divider' }}
                    />
                  ) : (
                    <Box sx={{ width: 150, height: 150, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 2, bgcolor: 'action.hover' }}>
                      <QrCodeIcon sx={{ fontSize: 48, color: 'text.disabled' }} />
                    </Box>
                  )}
                </Box>
                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <QrCodeIcon sx={{ fontSize: 20 }} /> Customer Registration QR
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    Customers scan this QR to register with your business.
                  </Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button size="small" variant="contained" startIcon={<DownloadIcon />} onClick={downloadQr} disabled={!b.qr_code}>
                      Download
                    </Button>
                    <Button size="small" variant="outlined" startIcon={<ContentCopyIcon />} onClick={copyLink} disabled={!b.registration_url}>
                      Copy Link
                    </Button>
                    {b.registration_url && (
                      <Button size="small" variant="outlined" startIcon={<LinkIcon />} href={b.registration_url} target="_blank" rel="noopener">
                        Open
                      </Button>
                    )}
                  </Stack>
                </Box>
              </Stack>
            </CardContent>
          </Card>

          {!editing ? (
            <Grid container spacing={2}>
              <Grid item size={{xs: 12, sm: 6}}>
                <Typography variant="overline" color="text.secondary">Category</Typography>
                <Typography variant="body1">{b.business_category || '—'}</Typography>
              </Grid>
              <Grid item size={{xs: 12, sm: 6}}>
                <Typography variant="overline" color="text.secondary">Contact Number</Typography>
                <Typography variant="body1">{b.contact_number || '—'}</Typography>
              </Grid>
              <Grid item size={{xs: 12, sm: 6}}>
                <Typography variant="overline" color="text.secondary">Email</Typography>
                <Typography variant="body1">{b.email || '—'}</Typography>
              </Grid>
              <Grid item size={{xs: 12, sm: 6}}>
                <Typography variant="overline" color="text.secondary">WhatsApp Number</Typography>
                <Typography variant="body1">{b.whatsapp_business_phone || '—'}</Typography>
              </Grid>
              <Grid item size={{xs: 12}}>
                <Typography variant="overline" color="text.secondary">Address</Typography>
                <Typography variant="body1">{b.business_address || '—'}</Typography>
              </Grid>
            </Grid>
          ) : (
            <Grid container spacing={2}>
              <Grid item size={{xs: 12}}><TextField fullWidth label="Business Name" value={f.business_name} onChange={(e) => setForm({ ...f, business_name: e.target.value })} /></Grid>
              <Grid item size={{xs: 12, sm: 6}}>
                <TextField select fullWidth label="Category" value={f.business_category} onChange={(e) => setForm({ ...f, business_category: e.target.value })}>
                  {CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item size={{xs: 12, sm: 6}}><TextField fullWidth label="Contact Number" value={f.contact_number} onChange={(e) => setForm({ ...f, contact_number: e.target.value })} /></Grid>
              <Grid item size={{xs: 12, sm: 6}}><TextField fullWidth label="Email" value={f.email} onChange={(e) => setForm({ ...f, email: e.target.value })} /></Grid>
              <Grid item size={{xs: 12, sm: 6}}><TextField fullWidth label="WhatsApp Business Number" value={f.whatsapp_business_phone} onChange={(e) => setForm({ ...f, whatsapp_business_phone: e.target.value })} /></Grid>
              <Grid item size={{xs: 12}}><TextField fullWidth multiline rows={3} label="Address" value={f.business_address} onChange={(e) => setForm({ ...f, business_address: e.target.value })} /></Grid>
              <Grid item size={{xs: 12}}>
                <Stack direction="row" justifyContent="flex-end">
                  <Button variant="contained" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate(f)}>
                    {updateMutation.isPending ? <CircularProgress size={20} /> : 'Save Changes'}
                  </Button>
                </Stack>
              </Grid>
            </Grid>
          )}
        </CardContent>
      </Card>

      {/* Discount promo banner at the bottom */}
      <Card sx={{ mt: 2, background: 'linear-gradient(135deg, #075E54 0%, #128C7E 100%)', color: '#fff' }}>
        <CardContent>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center" justifyContent="space-between">
            <Stack direction="row" spacing={1.5} alignItems="center">
              <PercentIcon sx={{ fontSize: 40, opacity: 0.9 }} />
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  Up to {bestDiscount}% discount
                </Typography>
                <Typography variant="body2" sx={{ opacity: 0.9 }}>
                  {bestOffer
                    ? `On ${bestOffer.offer_name || 'our offers'}${bestOffer.occasion_type ? ` — ${bestOffer.occasion_type}` : ''}. Share the QR or registration link to let customers register and claim.`
                    : 'Exclusive offers for registered customers. Share the QR or registration link to let customers register and claim.'}
                </Typography>
              </Box>
            </Stack>
            <Button
              variant="contained"
              color="inherit"
              sx={{ bgcolor: '#fff', color: '#075E54', '&:hover': { bgcolor: '#f0f0f0' }, whiteSpace: 'nowrap' }}
              startIcon={<DownloadIcon />}
              onClick={downloadQr}
              disabled={!b.qr_code}
            >
              Get Offer
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}
