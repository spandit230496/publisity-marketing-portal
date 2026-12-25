import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Box, Typography, Card, CardContent, Grid, Button, Stack, Chip, MenuItem,
  TextField, IconButton, Divider, Dialog, DialogTitle, DialogContent, DialogActions,
  CircularProgress, List, ListItem, ListItemButton, ListItemText, Avatar, Alert,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CampaignIcon from '@mui/icons-material/Campaign';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import StopCircleIcon from '@mui/icons-material/StopCircle';
import DeleteIcon from '@mui/icons-material/Delete';
import { frappe, callMethod, toastError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Loading, EmptyState } from '../components/Common';

const STATUS_COLOR = {
  Draft: 'default', Scheduled: 'info', Running: 'warning', Completed: 'success',
  Paused: 'default', Cancelled: 'error', Failed: 'error',
};

export default function Campaigns() {
  const { activeBusiness } = useAuth();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('');
  const [previewOpen, setPreviewOpen] = useState(null);
  const [sendOpen, setSendOpen] = useState(null);

  const q = useQuery({
    queryKey: ['campaigns', activeBusiness, statusFilter],
    queryFn: () => frappe.getList('Marketing Campaign', {
      filters: JSON.stringify([
        ['business', '=', activeBusiness],
        ...(statusFilter ? [['campaign_status', '=', statusFilter]] : []),
      ]),
      fields: JSON.stringify(['name', 'campaign_name', 'campaign_type', 'campaign_status', 'sending_mode', 'scheduled_datetime', 'eligible_count', 'sent_count', 'creation']),
      order_by: 'creation desc',
      limit_page_length: 100,
    }),
    enabled: !!activeBusiness,
  });

  const previewMutation = useMutation({
    mutationFn: (campaign) => callMethod('whatsapp_marketing.api.campaign.preview', { campaign }),
  });

  const sendMutation = useMutation({
    mutationFn: ({ campaign, confirm }) => callMethod('whatsapp_marketing.api.campaign.send', { campaign, confirm }),
    onSuccess: () => { setSendOpen(null); q.refetch(); },
    onError: (e) => toastError(e.message),
  });

  const stopMutation = useMutation({
    mutationFn: (campaign) => frappe.update('Marketing Campaign', campaign, { campaign_status: 'Cancelled' }),
    onSuccess: () => { q.refetch(); },
    onError: (e) => toastError(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (campaign) => frappe.delete('Marketing Campaign', campaign),
    onSuccess: () => { q.refetch(); },
    onError: (e) => toastError(e.message),
  });

  if (q.isLoading) return <Loading label="Loading campaigns..." />;
  if (q.isError) return <EmptyState title="Error" subtitle={q.error.message} />;

  const campaigns = q.data?.message || [];

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5">Campaigns</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/campaigns/new')}>
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>New Campaign</Box>
          <Box sx={{ display: { xs: 'block', sm: 'none' } }}>New</Box>
        </Button>
      </Box>

      <TextField
        select size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
        sx={{ mb: 2, minWidth: 180 }}
        label="Status"
      >
        <MenuItem value="">All</MenuItem>
        {['Draft', 'Scheduled', 'Running', 'Completed', 'Paused', 'Cancelled'].map((s) => (
          <MenuItem key={s} value={s}>{s}</MenuItem>
        ))}
      </TextField>

      {campaigns.length ? (
        <Grid container spacing={1.5}>
          {campaigns.map((c) => (
            <Grid item size={{xs: 12, sm: 6, md: 4}}key={c.name}>
              <Card>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{c.campaign_name}</Typography>
                      <Typography variant="caption" color="text.secondary">{c.campaign_type}</Typography>
                    </Box>
                    <Chip label={c.campaign_status} size="small" color={STATUS_COLOR[c.campaign_status] || 'default'} />
                  </Stack>
                  <Stack direction="row" spacing={1} sx={{ mt: 1, mb: 1.5 }}>
                    <Chip label={c.sending_mode} size="small" variant="outlined" />
                    <Chip label={`${c.eligible_count || 0} recipients`} size="small" variant="outlined" />
                  </Stack>
                  <Stack direction="row" spacing={1}>
                    <Button
                      size="small" variant="outlined" startIcon={<PlayArrowIcon />}
                      onClick={() => { setPreviewOpen(c); previewMutation.mutate(c); }}
                      disabled={previewMutation.isPending && previewMutation.variables?.name === c.name}
                    >
                      Preview
                    </Button>
                    {['Draft', 'Scheduled', 'Paused'].includes(c.campaign_status) && (
                      <Button size="small" variant="contained" onClick={() => setSendOpen(c)}>Send</Button>
                    )}
                    {['Draft', 'Scheduled', 'Running', 'Paused'].includes(c.campaign_status) && (
                      <Button
                        size="small" variant="outlined" color="error" startIcon={<StopCircleIcon />}
                        disabled={stopMutation.isPending}
                        onClick={() => { if (confirm(`Stop campaign "${c.campaign_name}"?`)) stopMutation.mutate(c.name); }}
                      >
                        Stop
                      </Button>
                    )}
                    {['Draft', 'Cancelled', 'Failed', 'Completed'].includes(c.campaign_status) && (
                      <Button
                        size="small" variant="outlined" color="error" startIcon={<DeleteIcon />}
                        disabled={deleteMutation.isPending}
                        onClick={() => { if (confirm(`Delete campaign "${c.campaign_name}"?`)) deleteMutation.mutate(c.name); }}
                      >
                        Delete
                      </Button>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : (
        <EmptyState icon="📣" title="No campaigns" subtitle="Create your first campaign." />
      )}

      {/* Preview dialog */}
      <Dialog open={Boolean(previewOpen)} onClose={() => setPreviewOpen(null)} fullWidth maxWidth="sm">
        <DialogTitle>Preview — {previewOpen?.campaign_name}</DialogTitle>
        <DialogContent>
          {previewMutation.isPending ? <Loading label="Generating preview..." /> : previewMutation.isError ? (
            <Alert severity="error">{previewMutation.error.message}</Alert>
          ) : previewMutation.data?.message?.body ? (
            <Box>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{previewMutation.data.message.body}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display: 'block' }}>
                Recipients: {previewMutation.data.message.recipients || previewMutation.data.message.eligible_count || '—'}
              </Typography>
            </Box>
          ) : (
            <Typography variant="body2">No preview available.</Typography>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setPreviewOpen(null)}>Close</Button></DialogActions>
      </Dialog>

      {/* Send confirm dialog */}
      <Dialog open={Boolean(sendOpen)} onClose={() => setSendOpen(null)}>
        <DialogTitle>Send campaign now?</DialogTitle>
        <DialogContent>
          <Typography>This will immediately send <b>{sendOpen?.campaign_name}</b> to all selected recipients.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSendOpen(null)}>Cancel</Button>
          <Button
            variant="contained" color="success" disabled={sendMutation.isPending}
            onClick={() => sendMutation.mutate({ campaign: sendOpen.name, confirm: true })}
          >
            {sendMutation.isPending ? <CircularProgress size={20} /> : 'Confirm & Send'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
