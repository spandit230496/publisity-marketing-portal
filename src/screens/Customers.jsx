import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Box, Typography, Card, CardContent, Grid, TextField, InputAdornment, Button,
  Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress, IconButton,
  Chip, Stack, MenuItem, List, ListItem, ListItemButton, ListItemText, Avatar,
  Pagination, Alert, FilledInput,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { frappe, toastError } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { Loading, EmptyState } from '../components/Common';

const PAGE_SIZE = 20;

export default function Customers() {
  const { activeBusiness } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get('q') || '');
  const [page, setPage] = useState(1);
  const [openAdd, setOpenAdd] = useState(Boolean(params.get('add')));
  const [form, setForm] = useState({
    customer_name: '', mobile_number: '', email_address: '', date_of_birth: '', wedding_anniversary_date: '',
    whatsapp_marketing_consent: 1, customer_category: '', gender: '', profession: '',
  });

  const buildFilters = () => {
    const f = [['business', '=', activeBusiness]];
    if (search) {
      const s = search.trim();
      f.push(['customer_name', 'like', `%${s}%`]);
    }
    return f;
  };

  const customersQ = useQuery({
    queryKey: ['customers', activeBusiness, search, page],
    queryFn: () => frappe.getList('Customer Contact', {
      filters: JSON.stringify(buildFilters()),
      fields: JSON.stringify(['name', 'customer_name', 'mobile_number', 'email_address', 'date_of_birth', 'wedding_anniversary_date', 'whatsapp_marketing_consent', 'customer_category', 'gender', 'profession', 'creation']),
      order_by: 'creation desc',
      limit_start: (page - 1) * PAGE_SIZE,
      limit_page_length: PAGE_SIZE,
    }),
    enabled: !!activeBusiness,
  });

  // count total for pagination
  const countQ = useQuery({
    queryKey: ['customers-count', activeBusiness, search],
    queryFn: () => frappe.getList('Customer Contact', {
      filters: JSON.stringify(buildFilters()),
      fields: JSON.stringify(['name']),
      limit_page_length: 0,
    }),
    enabled: !!activeBusiness,
  });
  const total = countQ.data?.message?.length || 0;

  useEffect(() => {
    if (params.get('add')) setOpenAdd(true);
  }, [params]);

  const addMutation = useMutation({
    mutationFn: (data) => frappe.create('Customer Contact', { ...data, business: activeBusiness }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['customers'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setOpenAdd(false);
      setForm({ customer_name: '', mobile_number: '', email_address: '', date_of_birth: '', wedding_anniversary_date: '', whatsapp_marketing_consent: 1, customer_category: '', gender: '', profession: '' });
      setParams({});
    },
    onError: (e) => toastError(e.message),
  });

  const handleSearch = (v) => {
    setSearch(v);
    setPage(1);
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography variant="h5">Customers</Typography>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenAdd(true)}>
          <Box sx={{ display: { xs: 'none', sm: 'block' } }}>Add Customer</Box>
          <Box sx={{ display: { xs: 'block', sm: 'none' } }}>Add</Box>
        </Button>
      </Box>

      <TextField
        fullWidth size="small" placeholder="Search by name or mobile..."
        value={search} onChange={(e) => handleSearch(e.target.value)}
        sx={{ mb: 2 }}
        InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon /></InputAdornment> }}
      />

      {customersQ.isLoading ? <Loading label="Loading customers..." /> : customersQ.isError ? (
        <EmptyState title="Error" subtitle={customersQ.error.message} />
      ) : customersQ.data?.message?.length ? (
        <>
          <Card>
            <List disablePadding>
              {customersQ.data.message.map((c, i) => (
                <ListItem key={c.name} divider={i < customersQ.data.message.length - 1} disableGutters>
                  <ListItemButton component={Link} to={`/customers/${c.name}`}>
                    <Avatar sx={{ mr: 1.5, bgcolor: 'primary.light' }}>
                      {(c.customer_name || '?')[0].toUpperCase()}
                    </Avatar>
                    <ListItemText
                      primary={c.customer_name}
                      secondary={
                        <Typography component="div" variant="caption">
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
                            <Typography variant="caption">{c.mobile_number}</Typography>
                            {c.email_address && <Typography variant="caption">• {c.email_address}</Typography>}
                          </Stack>
                          <Typography component="div" variant="caption" color="text.disabled" sx={{ mt: 0.25 }}>
                            ID: {c.name}
                          </Typography>
                        </Typography>
                      }
                    />
                    <Chip
                      label={c.whatsapp_marketing_consent ? 'Consented' : 'No consent'}
                      size="small"
                      color={c.whatsapp_marketing_consent ? 'success' : 'default'}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          </Card>
          {total > PAGE_SIZE && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
              <Pagination count={Math.ceil(total / PAGE_SIZE)} page={page} onChange={(e, p) => setPage(p)} />
            </Box>
          )}
        </>
      ) : (
        <EmptyState icon="👥" title="No customers found" subtitle="Add your first customer to start." />
      )}

      {/* Add customer dialog */}
      <Dialog open={openAdd} onClose={() => setOpenAdd(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add Customer</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0 }}>
            <Grid item size={{xs: 12}}>
              <TextField fullWidth label="Full Name" value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })} required />
            </Grid>
            <Grid item size={{xs: 12}}>
              <TextField fullWidth label="Mobile (10-digit)" value={form.mobile_number}
                onChange={(e) => setForm({ ...form, mobile_number: e.target.value })} required />
            </Grid>
            <Grid item size={{xs: 12}}>
              <TextField fullWidth label="Email" type="email" value={form.email_address}
                onChange={(e) => setForm({ ...form, email_address: e.target.value })} />
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField fullWidth label="Date of Birth" type="date" value={form.date_of_birth}
                onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField fullWidth label="Wedding Anniversary" type="date" value={form.wedding_anniversary_date}
                onChange={(e) => setForm({ ...form, wedding_anniversary_date: e.target.value })}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField select fullWidth label="Gender" value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                <MenuItem value="">Not set</MenuItem>
                <MenuItem value="Male">Male</MenuItem>
                <MenuItem value="Female">Female</MenuItem>
                <MenuItem value="Other">Other</MenuItem>
              </TextField>
            </Grid>
            <Grid item size={{xs: 6}}>
              <TextField fullWidth label="Profession" value={form.profession}
                onChange={(e) => setForm({ ...form, profession: e.target.value })} />
            </Grid>
            <Grid item size={{xs: 12}}>
              <TextField select fullWidth label="WhatsApp Consent" value={form.whatsapp_marketing_consent}
                onChange={(e) => setForm({ ...form, whatsapp_marketing_consent: Number(e.target.value) })}>
                <MenuItem value={1}>Yes — I have consent</MenuItem>
                <MenuItem value={0}>No</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenAdd(false)}>Cancel</Button>
          <Button
            variant="contained" disabled={addMutation.isPending || !form.customer_name || !form.mobile_number}
            onClick={() => addMutation.mutate(form)}
          >
            {addMutation.isPending ? <CircularProgress size={20} /> : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
