import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid, TextField, Button, MenuItem, Stack,
  Chip, CircularProgress, Alert, InputAdornment, IconButton, Divider,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import SaveIcon from '@mui/icons-material/Save';
import { frappe, toastError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { Loading, EmptyState } from '../../components/Common';

const VERSIONS = ['v15.0','v16.0','v17.0','v18.0','v19.0','v20.0','v21.0','v22.0','v23.0','v24.0','v25.0','v26.0','v27.0'];

export default function WhatsAppConfig() {
  const { activeBusiness } = useAuth();
  const qc = useQueryClient();
  const [form, setForm] = useState({});
  const [showToken, setShowToken] = useState(false);

  const configQ = useQuery({
    queryKey: ['wa-config', activeBusiness],
    queryFn: () => frappe.getList('WhatsApp Configuration', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      // Frappe 16.68 get_list returns ONLY ['name'] when fields is omitted —
      // explicitly request all fields so the form pre-fills correctly.
      fields: JSON.stringify(['name', 'whatsapp_business_phone', 'whatsapp_business_account_id', 'phone_number_id', 'graph_api_version', 'api_base_url', 'verify_token', 'active', 'access_token']),
      order_by: 'creation desc',
    }),
    enabled: !!activeBusiness,
  });

  const config = configQ.data?.message?.[0];

  const updateMutation = useMutation({
    mutationFn: (data) => {
      if (config) return frappe.update('WhatsApp Configuration', config.name, data);
      return frappe.create('WhatsApp Configuration', { ...data, business: activeBusiness });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wa-config'] });
      toastError('Configuration saved.');
    },
    onError: (e) => toastError(e.message),
  });

  if (configQ.isLoading) return <Loading label="Loading configuration..." />;
  if (configQ.isError) return <EmptyState title="Error" subtitle={configQ.error.message} />;

  const f = form.whatsapp_business_phone !== undefined ? form : {
    whatsapp_business_phone: config?.whatsapp_business_phone || '',
    whatsapp_business_account_id: config?.whatsapp_business_account_id || '',
    phone_number_id: config?.phone_number_id || '',
    graph_api_version: config?.graph_api_version || 'v27.0',
    api_base_url: config?.api_base_url || 'https://graph.facebook.com',
    verify_token: config?.verify_token || '',
    active: config?.active ? 1 : 0,
  };

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 2 }}>WhatsApp Configuration</Typography>

      {config?.active ? (
        <Alert severity="success" sx={{ mb: 2 }}>Configuration is active and ready to send messages.</Alert>
      ) : (
        <Alert severity="warning" sx={{ mb: 2 }}>
          This configuration is incomplete or inactive. Add your WhatsApp Cloud API credentials to enable message sending.
        </Alert>
      )}

      <Card>
        <CardContent>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Cloud API Credentials</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Sensitive tokens are masked in this view and encrypted at rest on the backend.
          </Typography>

          <Grid container spacing={2}>
            <Grid item size={{xs: 12, sm: 6}}>
              <TextField fullWidth label="WhatsApp Business Phone" value={f.whatsapp_business_phone} onChange={(e) => setForm({ ...f, whatsapp_business_phone: e.target.value })} />
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <TextField fullWidth label="Business Account ID (WABA)" value={f.whatsapp_business_account_id} onChange={(e) => setForm({ ...f, whatsapp_business_account_id: e.target.value })} />
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <TextField fullWidth label="Phone Number ID" value={f.phone_number_id} onChange={(e) => setForm({ ...f, phone_number_id: e.target.value })} />
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <TextField select fullWidth label="Graph API Version" value={f.graph_api_version} onChange={(e) => setForm({ ...f, graph_api_version: e.target.value })}>
                {VERSIONS.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <TextField fullWidth label="API Base URL" value={f.api_base_url} onChange={(e) => setForm({ ...f, api_base_url: e.target.value })} />
            </Grid>
            <Grid item size={{xs: 12, sm: 6}}>
              <TextField fullWidth label="Verify Token (webhook)" value={f.verify_token} onChange={(e) => setForm({ ...f, verify_token: e.target.value })} />
            </Grid>
            <Grid item size={{xs: 12}}>
              <TextField
                fullWidth
                label={config?.access_token ? 'Access Token (saved — leave blank to keep)' : 'Access Token'}
                type={showToken ? 'text' : 'password'}
                value={f.access_token || ''}
                onChange={(e) => setForm({ ...f, access_token: e.target.value })}
                helperText={config?.access_token ? 'A token is already stored. Enter a new one only to replace it.' : 'Paste your WhatsApp Cloud API access token here.'}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowToken(!showToken)} edge="end">
                        {showToken ? <VisibilityOffIcon /> : <VisibilityIcon />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />
            </Grid>
            <Grid item size={{xs: 12}}>
              <Button
                variant="contained" startIcon={<SaveIcon />} disabled={updateMutation.isPending}
                onClick={() => {
                  const payload = { ...f, active: 1 };
                  if (!f.access_token) delete payload.access_token; // keep existing token
                  updateMutation.mutate(payload);
                }}
              >
                {updateMutation.isPending ? <CircularProgress size={20} /> : 'Save Configuration'}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>
    </Box>
  );
}
