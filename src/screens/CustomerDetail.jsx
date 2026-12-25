import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid, TextField, Button, Stack, Chip,
  CircularProgress, Alert, Divider, IconButton, MenuItem, Dialog, DialogTitle,
  DialogContent, DialogActions,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import CakeIcon from '@mui/icons-material/Cake';
import { frappe, toastError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Loading, EmptyState } from '../components/Common';

export default function CustomerDetail() {
  const { name } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { activeBusiness } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(false);

  const q = useQuery({
    queryKey: ['customer', name],
    queryFn: () => frappe.getDoc('Customer Contact', name),
    enabled: !!name,
  });

  const occasionsQ = useQuery({
    queryKey: ['customer-occasions', name],
    queryFn: () => frappe.getList('Customer Occasion', {
      filters: JSON.stringify([['customer', '=', name]]),
      fields: JSON.stringify(['name', 'occasion_type', 'occasion_date', 'active', 'notes']),
      order_by: 'creation desc',
    }),
    enabled: !!name,
  });

  const updateMutation = useMutation({
    mutationFn: (data) => frappe.update('Customer Contact', name, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customer', name] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      setEditing(false);
    },
    onError: (e) => toastError(e.message),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (status) => frappe.update('Customer Contact', name, { customer_status: status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customer', name] });
      qc.invalidateQueries({ queryKey: ['customers'] });
    },
    onError: (e) => toastError(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: () => frappe.delete('Customer Contact', name),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      navigate('/customers');
    },
    onError: (e) => toastError(e.message),
  });

  if (q.isLoading) return <Loading label="Loading customer..." />;
  if (q.isError) return <EmptyState title="Not found" subtitle={q.error.message} />;

  const c = q.data?.message || {};
  const f = form.customer_name ? form : {
    customer_name: c.customer_name, mobile_number: c.mobile_number, email_address: c.email_address || '',
    date_of_birth: c.date_of_birth || '', wedding_anniversary_date: c.wedding_anniversary_date || '',
    whatsapp_marketing_consent: c.whatsapp_marketing_consent, customer_category: c.customer_category || '',
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <IconButton onClick={() => navigate('/customers')}><ArrowBackIcon /></IconButton>
        <Typography variant="h5" sx={{ flexGrow: 1 }}>{c.customer_name}</Typography>
        <Chip label={c.customer_status || 'Active'} size="small" color={(c.customer_status === 'Active') ? 'success' : (c.customer_status === 'Blocked' ? 'error' : 'default')} />
        <Button
          size="small"
          variant={c.customer_status === 'Active' ? 'outlined' : 'contained'}
          color={c.customer_status === 'Active' ? 'warning' : 'success'}
          disabled={toggleStatusMutation.isPending}
          onClick={() => toggleStatusMutation.mutate(c.customer_status === 'Active' ? 'Inactive' : 'Active')}
        >
          {c.customer_status === 'Active' ? 'Disable' : 'Enable'}
        </Button>
        <IconButton color="primary" onClick={() => { setForm(f); setEditing(true); }}><EditIcon /></IconButton>
        <IconButton color="error" onClick={() => setConfirmDelete(true)}><DeleteIcon /></IconButton>
      </Stack>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Grid container spacing={2}>
            <Grid item size={{xs: 12, sm: 6}}>
              <Typography variant="overline" color="text.secondary">Mobile</Typography>
              <Typography variant="body1">{c.mobile_number || '—'}</Typography>
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <Typography variant="overline" color="text.secondary">Email</Typography>
              <Typography variant="body1">{c.email_address || '—'}</Typography>
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <Typography variant="overline" color="text.secondary">Date of Birth</Typography>
              <Typography variant="body1">{c.date_of_birth || '—'}</Typography>
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <Typography variant="overline" color="text.secondary">Wedding Anniversary</Typography>
              <Typography variant="body1">{c.wedding_anniversary_date || '—'}</Typography>
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <Typography variant="overline" color="text.secondary">Category</Typography>
              <Typography variant="body1">{c.customer_category || '—'}</Typography>
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <Typography variant="overline" color="text.secondary">WhatsApp Consent</Typography>
              <Chip label={c.whatsapp_marketing_consent ? 'Consented' : 'No consent'} color={c.whatsapp_marketing_consent ? 'success' : 'default'} size="small" />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Typography variant="h6" sx={{ mb: 1 }}><CakeIcon sx={{ mr: 0.5, fontSize: 20 }} /> Occasions</Typography>
      {occasionsQ.isLoading ? <Loading label="Loading occasions..." /> : occasionsQ.data?.message?.length ? (
        <Card>
          <CardContent>
            {occasionsQ.data.message.map((o) => (
              <Stack key={o.name} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.75 }}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{o.occasion_type}</Typography>
                  <Typography variant="caption" color="text.secondary">{o.occasion_date}</Typography>
                </Box>
                <Chip label={o.active ? 'Active' : 'Inactive'} size="small" color={o.active ? 'success' : 'default'} />
              </Stack>
            ))}
          </CardContent>
        </Card>
      ) : <Typography variant="body2" color="text.secondary">No occasions recorded.</Typography>}

      {/* Edit dialog */}
      <Dialog open={editing} onClose={() => setEditing(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit Customer</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0 }}>
            <Grid item size={{xs: 12}}><TextField fullWidth label="Full Name" value={f.customer_name} onChange={(e) => setForm({ ...f, customer_name: e.target.value })} /></Grid>
            <Grid item size={{xs: 12}}><TextField fullWidth label="Mobile" value={f.mobile_number} onChange={(e) => setForm({ ...f, mobile_number: e.target.value })} /></Grid>
            <Grid item size={{xs: 12}}><TextField fullWidth label="Email" value={f.email_address} onChange={(e) => setForm({ ...f, email_address: e.target.value })} /></Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth label="DOB" type="date" value={f.date_of_birth} InputLabelProps={{ shrink: true }} onChange={(e) => setForm({ ...f, date_of_birth: e.target.value })} /></Grid>
            <Grid item size={{xs: 6}}><TextField fullWidth label="Anniversary" type="date" value={f.wedding_anniversary_date} InputLabelProps={{ shrink: true }} onChange={(e) => setForm({ ...f, wedding_anniversary_date: e.target.value })} /></Grid>
            <Grid item size={{xs: 12}}>
              <TextField select fullWidth label="Consent" value={f.whatsapp_marketing_consent} onChange={(e) => setForm({ ...f, whatsapp_marketing_consent: Number(e.target.value) })}>
                <MenuItem value={1}>Yes</MenuItem><MenuItem value={0}>No</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditing(false)}>Cancel</Button>
          <Button variant="contained" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate(f)}>
            {updateMutation.isPending ? <CircularProgress size={20} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle>Delete customer?</DialogTitle>
        <DialogContent>
          <Typography>This will permanently delete <b>{c.customer_name}</b>. This cannot be undone.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button color="error" variant="contained" disabled={deleteMutation.isPending} onClick={() => deleteMutation.mutate()}>
            {deleteMutation.isPending ? <CircularProgress size={20} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
