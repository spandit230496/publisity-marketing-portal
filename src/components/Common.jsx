import React from 'react';
import { Box, Typography, CircularProgress, Card, CardContent, Skeleton, Stack, Button, Alert } from '@mui/material';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    this.setState({ info });
    // eslint-disable-next-line no-console
    console.error('[ErrorBoundary]', error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <Box sx={{ p: 3, textAlign: 'center', py: 8 }}>
          <Typography variant="h6" color="error" gutterBottom>Something went wrong</Typography>
          <Alert severity="error" sx={{ textAlign: 'left', mb: 2, whiteSpace: 'pre-wrap' }}>
            {String(this.state.error?.message || this.state.error)}
          </Alert>
          <Button variant="contained" onClick={() => { this.setState({ error: null, info: null }); if (this.props.onReset) this.props.onReset(); }}>
            Try again
          </Button>
        </Box>
      );
    }
    return this.props.children;
  }
}

export function Loading({ label = 'Loading...' }) {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 8, gap: 2 }}>
      <CircularProgress size={36} />
      <Typography variant="body2" color="text.secondary">{label}</Typography>
    </Box>
  );
}

export function EmptyState({ icon, title, subtitle, action }) {
  return (
    <Box sx={{ textAlign: 'center', py: 8, px: 2 }}>
      {icon && <Box sx={{ mb: 1, color: 'text.disabled', fontSize: 48 }}>{icon}</Box>}
      <Typography variant="h6" gutterBottom>{title}</Typography>
      {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{subtitle}</Typography>}
      {action}
    </Box>
  );
}

export function StatCard({ title, value, icon, color = 'primary.main', subtitle }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', fontWeight: 600 }}>
              {title}
            </Typography>
            <Typography variant="h4" sx={{ fontWeight: 800, color, lineHeight: 1.2 }}>{value ?? '—'}</Typography>
            {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
          </Box>
          {icon && <Box sx={{ color, opacity: 0.85 }}>{icon}</Box>}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function CardSkeleton({ height = 120 }) {
  return <Skeleton variant="rounded" height={height} sx={{ borderRadius: 3 }} />;
}
