import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid, Button, Stack, Chip, TextField, MenuItem,
  Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress, List, ListItem,
  ListItemButton, ListItemText, ListItemAvatar, Avatar, Divider,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ChatIcon from '@mui/icons-material/Chat';
import { frappe, toastError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Loading, EmptyState } from '../../components/Common';

const STATUS_COLOR = { Draft: 'default', Pending: 'warning', Approved: 'success', Rejected: 'error', Paused: 'default' };

export default function Templates() {
  const { activeBusiness } = useAuth();
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    template_name: '', occasion_type: 'Promotional', template_category: 'Marketing',
    template_language: 'en', message_body: '', footer: '', header_type: 'None', header_text: '',
  });

  const q = useQuery({
    queryKey: ['templates', activeBusiness],
    queryFn: () => frappe.getList('WhatsApp Template', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      fields: JSON.stringify(['name', 'template_name', 'occasion_type', 'template_category', 'template_language', 'message_body', 'approval_status', 'active']),
      order_by: 'creation desc',
    }),
    enabled: !!activeBusiness,
  });

  const addMutation = useMutation({
    mutationFn: (data) => frappe.create('WhatsApp Template', { ...data, business: activeBusiness }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['templates'] });
      setAddOpen(false);
      setForm({ template_name: '', occasion_type: 'Promotional', template_category: 'Marketing', template_language: 'en', message_body: '', footer: '', header_type: 'None', header_text: '' });
    },
    onError: (e) => toastError(e.message),
  });

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5">WhatsApp Templates</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setAddOpen(true)}>
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>New Template</Box>
          <Box sx={{ display: { xs: 'block', sm: 'none' } }}>New</Box>
        </Button>
      </Box>

      {q.isLoading ? <Loading label="Loading templates..." /> : q.data?.message?.length ? (
        <Grid container spacing={1.5}>
          {q.data.message.map((t) => (
            <Grid item size={{xs: 12, sm: 6, md: 4}}key={t.name}>
              <Card>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
                    <Box>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{t.template_name}</Typography>
                      <Typography variant="caption" color="text.secondary">{t.occasion_type} • {t.template_category} • {t.template_language}</Typography>
                    </Box>
                    <Chip label={t.approval_status} size="small" color={STATUS_COLOR[t.approval_status] || 'default'} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1, mb: 1, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {t.message_body}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      ) : (
        <EmptyState icon="💬" title="No templates" subtitle="Create a template to use in campaigns." />
      )}

      <Dialog open={addOpen} onClose={() => setAddOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>New WhatsApp Template</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0 }}>
            <Grid item size={{xs: 12}}><TextField fullWidth label="Template Name" value={form.template_name} onChange={(e) => setForm({ ...form, template_name: e.target.value })} required /></Grid>
            <Grid item size={{xs: 6}}>
              <TextField select fullWidth label="Occasion Type" value={form.occasion_type} onChange={(e) => setForm({ ...form, occasion_type: e.target.value })}>
                {['Promotional','Birthday','Wedding Anniversary','Custom Occasion','General'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField select fullWidth label="Category" value={form.template_category} onChange={(e) => setForm({ ...form, template_category: e.target.value })}>
                {['Marketing','Utility','Authentication'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField select fullWidth label="Language" value={form.template_language} onChange={(e) => setForm({ ...form, template_language: e.target.value })}>
                {['en','en_US','hi','gu','mr','ta','te'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField select fullWidth label="Header Type" value={form.header_type} onChange={(e) => setForm({ ...form, header_type: e.target.value })}>
                {['None','Text','Image','Video'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item size={{xs: 12}}>
              <TextField fullWidth multiline rows={5} label="Message Body" value={form.message_body} onChange={(e) => setForm({ ...form, message_body: e.target.value })}
                helperText="Use {{customer_name}}, {{business_name}}, {{coupon_code}}, {{expiry_date}} placeholders." />
            </Grid>
            <Grid item size={{xs: 12}}><TextField fullWidth label="Footer" value={form.footer} onChange={(e) => setForm({ ...form, footer: e.target.value })} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={addMutation.isPending || !form.template_name || !form.message_body} onClick={() => addMutation.mutate(form)}>
            {addMutation.isPending ? <CircularProgress size={20} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
