import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid, Stack, Chip, TextField, MenuItem, Button,
  Dialog, DialogTitle, DialogContent, DialogActions, List, ListItem, ListItemButton,
  ListItemText, ListItemAvatar, Avatar, Pagination, CircularProgress, Divider, Alert,
} from '@mui/material';
import ReplayIcon from '@mui/icons-material/Replay';
import SendIcon from '@mui/icons-material/Send';
import { frappe, callMethod, toastError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Loading, EmptyState } from '../../components/Common';

const STATUS_COLOR = {
  Pending: 'info', Queued: 'info', Sending: 'warning', Sent: 'success',
  Delivered: 'success', Read: 'success', Failed: 'error', Cancelled: 'default',
};
const PAGE_SIZE = 25;

// Parse a raw WhatsApp/API error string into a short, human-readable message.
// e.g. 'HTTP 401: {"error":{"message":"Authentication Error","code":190,...}}'
//   -> 'Authentication Error (HTTP 401, code 190)'
// e.g. 'HTTP 400: {"error":{"message":"(#100) Invalid parameter",...}}'
//   -> 'Invalid parameter (HTTP 400)'
function humanizeError(raw) {
  if (!raw) return '';
  let s = String(raw).trim();
  // Extract HTTP status if present.
  let status = null;
  const m = s.match(/HTTP\s+(\d{3})/);
  if (m) status = m[1];
  // Try to parse JSON payload after the status.
  let jsonPart = s;
  const colon = s.indexOf(':');
  if (colon > -1 && status) jsonPart = s.slice(colon + 1).trim();
  try {
    const obj = JSON.parse(jsonPart);
    const err = obj.error || obj;
    const msg = err.message || err.Message || (typeof err === 'string' ? err : '');
    let code = err.code != null ? err.code : null;
    // Strip "(#code)" prefix WhatsApp sometimes uses.
    let clean = msg.replace(/^\(#\d+\)\s*/, '');
    let parts = [clean];
    if (status) parts.push(`HTTP ${status}`);
    if (code != null) parts.push(`code ${code}`);
    return parts.join(' — ');
  } catch (e) {
    // Not JSON — return raw but strip any redundant status prefix.
    return s.replace(/^HTTP\s+\d+:\s*/, '');
  }
}

export default function MessageHistory() {
  const { activeBusiness } = useAuth();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState(null);

  const q = useQuery({
    queryKey: ['messages', activeBusiness, status, page],
    queryFn: () => frappe.getList('Message Queue', {
      filters: JSON.stringify([
        ['business', '=', activeBusiness],
        ...(status ? [['status', '=', status]] : []),
      ]),
      fields: JSON.stringify(['name', 'customer', 'message_type', 'status', 'whatsapp_template', 'scheduled_datetime', 'sent_date', 'delivered_date', 'error_message', 'last_error', 'wamid', 'retry_count']),
      order_by: 'creation desc',
      limit_start: (page - 1) * PAGE_SIZE,
      limit_page_length: PAGE_SIZE,
    }),
    enabled: !!activeBusiness,
  });

  const detailQ = useQuery({
    queryKey: ['message-detail', detail],
    queryFn: () => frappe.getDoc('Message Queue', detail),
    enabled: !!detail,
  });

  const retryMutation = useMutation({
    mutationFn: (name) => callMethod('whatsapp_marketing.api.message_queue_actions.retry_message', { message_id: name }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages'] });
      qc.invalidateQueries({ queryKey: ['message-detail'] });
      setDetail(null);
    },
    onError: (e) => toastError(e.message),
  });

  const resendMutation = useMutation({
    mutationFn: (name) => callMethod('whatsapp_marketing.api.message_queue_actions.resend_message', { message_id: name }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['messages'] });
      qc.invalidateQueries({ queryKey: ['message-detail'] });
      setDetail(null);
    },
    onError: (e) => toastError(e.message),
  });

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 2 }}>Message History</Typography>

      <TextField
        select size="small" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
        sx={{ mb: 2, minWidth: 180 }} label="Status"
      >
        <MenuItem value="">All</MenuItem>
        {['Pending','Queued','Sending','Sent','Delivered','Read','Failed','Cancelled'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
      </TextField>

      {q.isLoading ? <Loading label="Loading messages..." /> : q.data?.message?.length ? (
        <>
          <Card>
            <List disablePadding>
              {q.data.message.map((m, i) => (
                <ListItem key={m.name} divider={i < q.data.message.length - 1} disableGutters>
                  <ListItemButton onClick={() => setDetail(m.name)}>
                    <ListItemAvatar><Avatar sx={{ bgcolor: 'primary.light' }}>{(m.customer || '?')[0]}</Avatar></ListItemAvatar>
                    <ListItemText
                      primary={m.customer || '—'}
                      secondary={
                        <Typography component="div" variant="caption">
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
                            <Typography variant="caption">{m.message_type}</Typography>
                            <Typography variant="caption">•</Typography>
                            <Typography variant="caption">{m.sent_date ? new Date(m.sent_date).toLocaleString() : (m.scheduled_datetime ? new Date(m.scheduled_datetime).toLocaleString() : '—')}</Typography>
                          </Stack>
                          {(m.status === 'Failed' || m.error_message) && (
                            <Typography component="div" variant="caption" color="error" sx={{ mt: 0.25 }}>
                              {humanizeError(m.error_message || m.last_error) || 'Send failed'}
                            </Typography>
                          )}
                        </Typography>
                      }
                    />
                    <Chip label={m.status} size="small" color={STATUS_COLOR[m.status] || 'default'} />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Card>
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
            <Pagination count={Math.ceil((q.data.message.length || 1) / PAGE_SIZE)} page={page} onChange={(e, p) => setPage(p)} />
          </Box>
        </>
      ) : (
        <EmptyState icon="📨" title="No messages" subtitle="Messages sent via campaigns appear here." />
      )}

      {/* Detail dialog */}
      <Dialog open={Boolean(detail)} onClose={() => setDetail(null)} fullWidth maxWidth="sm">
        <DialogTitle>Message Details</DialogTitle>
        <DialogContent>
          {detailQ.isLoading ? <Loading label="Loading..." /> : detailQ.data?.message ? (
            <>
              {/* Error banner — show prominently for Pending/Failed with an error */}
              {(detailQ.data.message.status === 'Failed' || detailQ.data.message.error_message) && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Send failed</Typography>
                  <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>
                    {humanizeError(detailQ.data.message.error_message || detailQ.data.message.last_error) || 'Unknown error'}
                  </Typography>
                </Alert>
              )}
              <Grid container spacing={1.5}>
                {[
                  ['Customer', detailQ.data.message.customer],
                  ['Type', detailQ.data.message.message_type],
                  ['Status', detailQ.data.message.status],
                  ['Template', detailQ.data.message.whatsapp_template],
                  ['Scheduled', detailQ.data.message.scheduled_datetime],
                  ['Sent', detailQ.data.message.sent_date],
                  ['Delivered', detailQ.data.message.delivered_date],
                  ['WAMID', detailQ.data.message.wamid],
                  ['Retries', detailQ.data.message.retry_count],
                  ['Error', detailQ.data.message.error_message || '—'],
                ].map(([k, v]) => (
                  <Grid item size={{xs: 12}}key={k}>
                    <Typography variant="overline" color="text.secondary" sx={{ display: 'block' }}>{k}</Typography>
                    <Typography variant="body2" sx={{ wordBreak: 'break-word' }}>{v || '—'}</Typography>
                  </Grid>
                ))}
              </Grid>
            </>
          ) : null}
        </DialogContent>
        <DialogActions>
          {detailQ.data?.message?.status === 'Failed' && (
            <Button color="warning" startIcon={<ReplayIcon />} disabled={retryMutation.isPending} onClick={() => retryMutation.mutate(detail)}>
              {retryMutation.isPending ? <CircularProgress size={18} /> : 'Retry'}
            </Button>
          )}
          {/* Resend — available for ALL statuses (Sent/Delivered/Read/Failed/Cancelled) */}
          {detailQ.data?.message && !['Queued', 'Sending'].includes(detailQ.data.message.status) && (
            <Button
              color="primary"
              startIcon={<SendIcon />}
              disabled={resendMutation.isPending}
              onClick={() => resendMutation.mutate(detail)}
            >
              {resendMutation.isPending ? <CircularProgress size={18} /> : 'Resend'}
            </Button>
          )}
          <Button onClick={() => setDetail(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}