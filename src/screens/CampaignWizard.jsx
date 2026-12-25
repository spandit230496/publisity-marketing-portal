import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Grid, TextField, Button, Stepper, Step,
  StepLabel, Stack, Chip, MenuItem, CircularProgress, Alert, Checkbox, FormControlLabel,
  Dialog, DialogTitle, DialogContent, DialogActions, List, ListItem, ListItemButton,
  ListItemText, ListItemAvatar, Avatar, Divider, InputAdornment, IconButton,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import SearchIcon from '@mui/icons-material/Search';
import PreviewIcon from '@mui/icons-material/Preview';
import SendIcon from '@mui/icons-material/Send';
import { frappe, callMethod, toastError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Loading, EmptyState } from '../components/Common';

const STEPS = ['Campaign Details', 'Select Recipients', 'Design Message', 'Review & Send'];

export default function CampaignWizard() {
  const { activeBusiness } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params] = useSearchParams();
  const [step, setStep] = useState(0);
  const [campaignName, setCampaignName] = useState('');
  const [created, setCreated] = useState(null); // created campaign doc name
  const [details, setDetails] = useState({
    campaign_type: params.get('type') || 'Product Promotion',
    campaign_description: '',
    sending_mode: 'Manual',
    start_date: '', end_date: '', scheduled_datetime: '',
  });
  const [selected, setSelected] = useState([]); // array of customer names
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [professionFilter, setProfessionFilter] = useState('');
  const [template, setTemplate] = useState('');
  const [body, setBody] = useState('Hello {customer_name}!');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [sendOpen, setSendOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  // customers for selection
  const customersQ = useQuery({
    queryKey: ['wizard-customers', activeBusiness, search, genderFilter, professionFilter],
    queryFn: () => frappe.getList('Customer Contact', {
      filters: JSON.stringify([
        ['business', '=', activeBusiness],
        ['whatsapp_marketing_consent', '=', 1],
        ...(search ? [['customer_name', 'like', `%${search}%`]] : []),
        ...(genderFilter ? [['gender', '=', genderFilter]] : []),
        ...(professionFilter ? [['profession', 'like', `%${professionFilter}%`]] : []),
      ]),
      fields: JSON.stringify(['name', 'customer_name', 'mobile_number', 'whatsapp_marketing_consent', 'gender', 'profession']),
      order_by: 'customer_name asc',
      limit_page_length: 500,
    }),
    enabled: !!activeBusiness,
  });

  const templatesQ = useQuery({
    queryKey: ['templates', activeBusiness],
    queryFn: () => frappe.getList('WhatsApp Template', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      fields: JSON.stringify(['name', 'template_name', 'template_category', 'message_body', 'approval_status']),
      limit_page_length: 100,
    }),
    enabled: !!activeBusiness,
  });

  const createMutation = useMutation({
    mutationFn: (data) => frappe.create('Marketing Campaign', { ...data, business: activeBusiness }),
    onSuccess: (res) => {
      setCreated(res.message.name);
      setCampaignName(res.message.campaign_name);
      setStep(1);
      qc.invalidateQueries({ queryKey: ['campaigns'] });
    },
    onError: (e) => toastError(e.message),
  });

  const sendMutation = useMutation({
    mutationFn: async ({ campaign, confirm }) => {
      // Persist designed message + template + segmentation before send
      await frappe.update('Marketing Campaign', campaign, {
        promotional_content: body,
        whatsapp_template: template || null,
      });
      return callMethod('whatsapp_marketing.api.campaign.send', { campaign, confirm });
    },
    onSuccess: () => {
      setSendOpen(false);
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      navigate('/campaigns');
    },
    onError: (e) => toastError(e.message),
  });

  const recipientsMutation = useMutation({
    mutationFn: (customerNames) =>
      callMethod('whatsapp_marketing.api.campaign.set_recipients', { campaign: created, customers: customerNames }),
    onError: (e) => toastError(e.message),
  });

  const saveDetails = () => {
    createMutation.mutate({
      campaign_name: campaignName || 'Campaign ' + new Date().toLocaleDateString(),
      campaign_type: details.campaign_type,
      campaign_description: details.campaign_description,
      sending_mode: details.sending_mode,
      start_date: details.start_date || null,
      end_date: details.end_date || null,
      scheduled_datetime: details.scheduled_datetime || null,
      campaign_status: details.sending_mode === 'Automatic' ? 'Scheduled' : 'Draft',
    });
  };

  const handlePreview = async () => {
    if (!created) return;
    setPreviewLoading(true);
    try {
      await frappe.update('Marketing Campaign', created, {
        promotional_content: body,
        whatsapp_template: template || null,
      });
      const res = await callMethod('whatsapp_marketing.api.campaign.preview', { campaign: created });
      setPreviewData(res.message);
      setPreviewOpen(true);
    } catch (e) {
      toastError(e.message);
    } finally {
      setPreviewLoading(false);
    }
  };

  const toggleCustomer = (name) => {
    setSelected((prev) => prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]);
  };

  return (
    <Box>
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 2 }}>
        <IconButton onClick={() => navigate('/campaigns')}><ArrowBackIcon /></IconButton>
        <Typography variant="h5">New Campaign</Typography>
      </Stack>

      <Stepper activeStep={step} alternativeLabel sx={{ mb: 3, '& .MuiStepLabel-label': { fontSize: { xs: 10, sm: 12 } } }}>
        {STEPS.map((s) => <Step key={s}><StepLabel>{s}</StepLabel></Step>)}
      </Stepper>

      {/* STEP 0: details */}
      {step === 0 && (
        <Card>
          <CardContent>
            <Grid container spacing={2}>
              <Grid item size={{xs: 12}}><TextField fullWidth label="Campaign Name" value={campaignName} onChange={(e) => setCampaignName(e.target.value)} /></Grid>
              <Grid item size={{xs: 12, sm: 6}}>
                <TextField select fullWidth label="Campaign Type" value={details.campaign_type} onChange={(e) => setDetails({ ...details, campaign_type: e.target.value })}>
                  {['Product Promotion','Discount Campaign','New Product Launch','Festival Offers','Seasonal Offers','General Advertisement','Custom Campaign'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item size={{xs: 12, sm: 6}}>
                <TextField select fullWidth label="Sending Mode" value={details.sending_mode} onChange={(e) => setDetails({ ...details, sending_mode: e.target.value })}>
                  <MenuItem value="Manual">Manual (button click)</MenuItem>
                  <MenuItem value="Automatic">Automatic (scheduled)</MenuItem>
                </TextField>
              </Grid>
              <Grid item size={{xs: 12}}><TextField fullWidth multiline rows={3} label="Description" value={details.campaign_description} onChange={(e) => setDetails({ ...details, campaign_description: e.target.value })} /></Grid>
              <Grid item size={{xs: 6}}><TextField fullWidth type="date" label="Start Date" value={details.start_date} InputLabelProps={{ shrink: true }} onChange={(e) => setDetails({ ...details, start_date: e.target.value })} /></Grid>
              <Grid item size={{xs: 6}}><TextField fullWidth type="date" label="End Date" value={details.end_date} InputLabelProps={{ shrink: true }} onChange={(e) => setDetails({ ...details, end_date: e.target.value })} /></Grid>
              {details.sending_mode === 'Automatic' && (
                <Grid item size={{xs: 12}}>
                  <TextField fullWidth type="datetime-local" label="Schedule For" value={details.scheduled_datetime}
                    InputLabelProps={{ shrink: true }} onChange={(e) => setDetails({ ...details, scheduled_datetime: e.target.value })} />
                </Grid>
              )}
            </Grid>
            <Stack direction="row" justifyContent="flex-end" spacing={1} sx={{ mt: 3 }}>
              <Button onClick={() => navigate('/campaigns')}>Cancel</Button>
              <Button variant="contained" disabled={createMutation.isPending} onClick={saveDetails}>
                {createMutation.isPending ? <CircularProgress size={20} /> : 'Next'}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* STEP 1: select recipients */}
      {step === 1 && (
        <Card>
          <CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="subtitle1">Select Recipients <Chip label={selected.length} size="small" color="primary" /></Typography>
              <Button size="small" onClick={() => setSelected(customersQ.data?.message?.map((c) => c.name) || [])}>Select all</Button>
            </Stack>
            {/* Gender + Profession filters */}
            <Grid container spacing={1} sx={{ mb: 1 }}>
              <Grid item size={{xs: 6}}>
                <TextField select fullWidth size="small" label="Gender" value={genderFilter}
                  onChange={(e) => setGenderFilter(e.target.value)}>
                  <MenuItem value="">All</MenuItem>
                  <MenuItem value="Male">Male</MenuItem>
                  <MenuItem value="Female">Female</MenuItem>
                  <MenuItem value="Other">Other</MenuItem>
                </TextField>
              </Grid>
              <Grid item size={{xs: 6}}>
                <TextField fullWidth size="small" label="Profession" value={professionFilter}
                  onChange={(e) => setProfessionFilter(e.target.value)} />
              </Grid>
            </Grid>
            <TextField fullWidth size="small" placeholder="Search customers..." value={search} onChange={(e) => setSearch(e.target.value)}
              InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }} sx={{ mb: 1 }} />
            {customersQ.isLoading ? <Loading label="Loading customers..." /> : customersQ.data?.message?.length ? (
              <List sx={{ maxHeight: 360, overflow: 'auto' }}>
                {customersQ.data.message.map((c) => (
                  <ListItem key={c.name} disableGutters>
                    <ListItemButton onClick={() => toggleCustomer(c.name)}>
                      <Checkbox edge="start" checked={selected.includes(c.name)} tabIndex={-1} disableRipple />
                      <ListItemAvatar><Avatar>{(c.customer_name || '?')[0]}</Avatar></ListItemAvatar>
                      <ListItemText primary={c.customer_name} secondary={`${c.mobile_number}${c.gender ? ` • ${c.gender}` : ''}${c.profession ? ` • ${c.profession}` : ''}`} />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            ) : <EmptyState title="No consented customers" />}
            <Stack direction="row" justifyContent="space-between" sx={{ mt: 3 }}>
              <Button onClick={() => setStep(0)}>Back</Button>
              <Button variant="contained" disabled={!selected.length || recipientsMutation.isPending}
                onClick={() => recipientsMutation.mutate(selected, { onSuccess: () => setStep(2) })}>
                {recipientsMutation.isPending ? <CircularProgress size={20} /> : 'Next'}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: design message */}
      {step === 2 && (
        <Card>
          <CardContent>
            <Typography variant="subtitle1" sx={{ mb: 1 }}>WhatsApp Template</Typography>
            <TextField select fullWidth label="Template" value={template} onChange={(e) => {
              setTemplate(e.target.value);
              const t = templatesQ.data?.message?.find((x) => x.name === e.target.value);
              if (t?.message_body) setBody(t.message_body);
            }} sx={{ mb: 2 }}>
              <MenuItem value="">No template (custom message)</MenuItem>
              {templatesQ.data?.message?.map((t) => <MenuItem key={t.name} value={t.name}>{t.template_name} ({t.template_category})</MenuItem>)}
            </TextField>
            <Typography variant="subtitle1" sx={{ mb: 1 }}>Message Body</Typography>
            <TextField fullWidth multiline rows={6} value={body} onChange={(e) => setBody(e.target.value)}
              helperText="Use {customer_name}, {business}, {offer_code} as placeholders." />
            <Alert severity="info" sx={{ mt: 2 }}>
              Recipients: {selected.length} • You can preview before sending.
            </Alert>
            <Stack direction="row" justifyContent="space-between" sx={{ mt: 3 }}>
              <Button onClick={() => setStep(1)}>Back</Button>
              <Button variant="contained" startIcon={<PreviewIcon />} onClick={handlePreview} disabled={previewLoading}>
                {previewLoading ? <CircularProgress size={20} /> : 'Preview'}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: review & send */}
      {step === 3 && (
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>Review & Send</Typography>
            <Stack spacing={1}>
              <Typography variant="body2"><b>Campaign:</b> {campaignName}</Typography>
              <Typography variant="body2"><b>Type:</b> {details.campaign_type}</Typography>
              <Typography variant="body2"><b>Mode:</b> {details.sending_mode}</Typography>
              <Typography variant="body2"><b>Recipients:</b> {selected.length}</Typography>
              {details.scheduled_datetime && <Typography variant="body2"><b>Scheduled:</b> {new Date(details.scheduled_datetime).toLocaleString()}</Typography>}
              <Divider />
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{body}</Typography>
            </Stack>
            <Stack direction="row" justifyContent="space-between" sx={{ mt: 3 }}>
              <Button onClick={() => setStep(2)}>Back</Button>
              <Button variant="contained" color="success" startIcon={<SendIcon />} onClick={() => setSendOpen(true)}>
                {details.sending_mode === 'Automatic' ? 'Schedule Campaign' : 'Send Now'}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {/* Preview dialog */}
      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Message Preview</DialogTitle>
        <DialogContent>
          {previewData?.preview ? (
            <>
              <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>{previewData.preview}</Typography>
              <Typography variant="caption" color="text.secondary">Eligible: {previewData.eligible_count || '—'}</Typography>
            </>
          ) : <Typography variant="body2">No preview.</Typography>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewOpen(false)}>Close</Button>
          <Button variant="contained" onClick={() => { setPreviewOpen(false); setStep(3); }}>Continue</Button>
        </DialogActions>
      </Dialog>

      {/* Send confirm */}
      <Dialog open={sendOpen} onClose={() => setSendOpen(false)}>
        <DialogTitle>{details.sending_mode === 'Automatic' ? 'Schedule campaign?' : 'Send campaign now?'}</DialogTitle>
        <DialogContent>
          <Typography>This will {details.sending_mode === 'Automatic' ? 'schedule' : 'immediately send'} <b>{campaignName}</b> to {selected.length} recipients.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSendOpen(false)}>Cancel</Button>
          <Button variant="contained" color="success" disabled={sendMutation.isPending} onClick={() => sendMutation.mutate({ campaign: created, confirm: true })}>
            {sendMutation.isPending ? <CircularProgress size={20} /> : 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
