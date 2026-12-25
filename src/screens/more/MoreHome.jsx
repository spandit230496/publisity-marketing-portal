import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Typography, Grid, Card, CardActionArea, CardContent, Avatar, Chip, Stack, Button } from '@mui/material';
import StorefrontIcon from '@mui/icons-material/Storefront';
import TuneIcon from '@mui/icons-material/Tune';
import ChatIcon from '@mui/icons-material/Chat';
import HistoryIcon from '@mui/icons-material/History';
import AnalyticsIcon from '@mui/icons-material/Analytics';
import SettingsIcon from '@mui/icons-material/Settings';
import LogoutIcon from '@mui/icons-material/Logout';
import { useAuth } from '../../auth/AuthContext';

const ITEMS = [
  { label: 'Business Profile', icon: <StorefrontIcon />, to: '/more/profile' },
  { label: 'WhatsApp Configuration', icon: <TuneIcon />, to: '/more/whatsapp-config' },
  { label: 'Templates', icon: <ChatIcon />, to: '/more/templates' },
  { label: 'Message History', icon: <HistoryIcon />, to: '/more/messages' },
  { label: 'Analytics', icon: <AnalyticsIcon />, to: '/more/analytics' },
  { label: 'Settings', icon: <SettingsIcon />, to: '/more/settings' },
];

export default function MoreHome() {
  const navigate = useNavigate();
  const { userInfo, businesses, activeBusiness, logout } = useAuth();
  const active = businesses.find((b) => b.name === activeBusiness);

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 2 }}>More</Typography>
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack direction="row" spacing={2} alignItems="center">
            <Avatar sx={{ width: 56, height: 56, bgcolor: 'primary.main' }}>
              {(active?.business_name || userInfo?.full_name || 'P')[0]}
            </Avatar>
            <Box sx={{ flexGrow: 1 }}>
              <Typography variant="h6">{active?.business_name || userInfo?.full_name}</Typography>
              <Typography variant="caption" color="text.secondary">{userInfo?.email}</Typography>
              <Box sx={{ mt: 0.5 }}>
                <Chip label={activeBusiness ? 'Business active' : 'No business'} size="small" color={activeBusiness ? 'success' : 'warning'} />
              </Box>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      <Grid container spacing={1.5}>
        {ITEMS.map((it) => (
          <Grid item size={{xs: 6, sm: 4, md: 3}} key={it.to}>
            <Card sx={{ height: '100%' }}>
              <CardActionArea onClick={() => navigate(it.to)} sx={{ height: '100%' }}>
                <CardContent sx={{ textAlign: 'center', py: 3 }}>
                  <Box sx={{ color: 'primary.main', fontSize: 40, mb: 1 }}>{it.icon}</Box>
                  <Typography variant="subtitle2">{it.label}</Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Button fullWidth color="error" variant="outlined" startIcon={<LogoutIcon />} sx={{ mt: 3 }} onClick={() => { logout(); navigate('/login'); }}>
        Logout
      </Button>
    </Box>
  );
}
