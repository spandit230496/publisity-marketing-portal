import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Box, Typography, Card, CardContent, Stack, Button, IconButton, Alert,
} from '@mui/material';
import QrCodeIcon from '@mui/icons-material/QrCode';
import DownloadIcon from '@mui/icons-material/Download';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import LinkIcon from '@mui/icons-material/Link';
import CloseIcon from '@mui/icons-material/Close';
import PeopleIcon from '@mui/icons-material/People';
import { frappe, toastError } from '../api/client';
import { useAuth } from '../auth/AuthContext';

// Key for remembering that the user dismissed the QR onboarding step for a business.
const DISMISS_KEY = (biz) => `qr-step-dismissed:${biz}`;

/**
 * QR onboarding step — shown after login on the Dashboard as the first guided
 * step: share your customer-registration QR so customers can register.
 *
 * Renders as a prominent card with the QR image, the registration link, and
 * Copy / Download / Open actions. Dismissible (persisted per business).
 */
export default function QrOnboardingStep() {
  const { activeBusiness } = useAuth();
  const [dismissed, setDismissed] = useState(() => {
    try { return Boolean(localStorage.getItem(DISMISS_KEY(activeBusiness))); } catch { return false; }
  });

  const bizQ = useQuery({
    queryKey: ['business-profile', activeBusiness],
    queryFn: () => frappe.getDoc('Business Profile', activeBusiness),
    enabled: !!activeBusiness,
  });

  const customersQ = useQuery({
    queryKey: ['customers-count', activeBusiness],
    queryFn: () => frappe.getList('Customer Contact', {
      filters: JSON.stringify([['business', '=', activeBusiness]]),
      fields: JSON.stringify(['name']),
      limit_page_length: 0,
    }),
    enabled: !!activeBusiness,
  });

  if (dismissed) return null;
  if (bizQ.isLoading || customersQ.isLoading) return null;
  if (bizQ.isError) return null;

  const b = bizQ.data?.message || {};
  const customerCount = customersQ.data?.message?.length || 0;

  // Only show as a step while the business has few customers (or none yet) —
  // once they've onboarded customers, the QR lives on the Business Profile.
  if (customerCount >= 5) return null;
  if (!b.qr_code) return null;

  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY(activeBusiness), '1'); } catch { /* ignore */ }
    setDismissed(true);
  };

  const downloadQr = () => {
    if (!b.qr_code) return;
    const a = document.createElement('a');
    a.href = b.qr_code;
    a.download = `${b.business_name || 'business'}-qr.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const copyLink = async () => {
    if (!b.registration_url) return;
    try {
      await navigator.clipboard.writeText(b.registration_url);
      toastError('Registration link copied');
    } catch {
      toastError('Could not copy link');
    }
  };

  return (
    <Card
      sx={{
        mb: 3,
        border: '2px solid',
        borderColor: 'success.main',
        bgcolor: 'success.50',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Step badge */}
      <Box
        sx={{
          position: 'absolute', top: 0, left: 0, right: 0,
          bgcolor: 'success.main', color: '#fff', px: 2, py: 0.75,
          display: 'flex', alignItems: 'center', gap: 1,
        }}
      >
        <PeopleIcon sx={{ fontSize: 18 }} />
        <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: 0.04, textTransform: 'uppercase' }}>
          Setup step
        </Typography>
        <Typography variant="caption" sx={{ opacity: 0.9 }}>
          {customerCount === 0 ? 'Step 1 · Share your registration QR to start collecting customers' : `Step 1 · Invite customers (${customerCount} registered)`}
        </Typography>
        <IconButton size="small" sx={{ ml: 'auto', color: '#fff' }} onClick={dismiss} aria-label="Dismiss setup step">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>

      <CardContent sx={{ pt: 6 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} alignItems={{ xs: 'center', sm: 'flex-start' }}>
          <Box sx={{ flexShrink: 0, textAlign: 'center' }}>
            <Box
              component="img"
              src={b.qr_code}
              alt="Customer registration QR code"
              sx={{ width: 170, height: 170, borderRadius: 2, bgcolor: '#fff', p: 1.5, border: '1px solid', borderColor: 'divider' }}
            />
          </Box>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <QrCodeIcon sx={{ fontSize: 22, color: 'success.main' }} />
              Let customers register with one scan
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              {customerCount === 0
                ? 'Print this QR or share the link. When customers scan it, they join your list automatically and become eligible for your offers.'
                : 'Share this QR to grow your customer list. Scans register automatically and join your offers.'}
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button size="small" variant="contained" startIcon={<DownloadIcon />} onClick={downloadQr}>
                Download QR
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
            {b.registration_url && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5, wordBreak: 'break-all' }}>
                Link: {b.registration_url}
              </Typography>
            )}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
