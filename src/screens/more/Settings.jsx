import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Typography, Card, CardContent, Stack, Button, Divider, Avatar, Chip,
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import { useAuth } from '../../auth/AuthContext';

export default function Settings() {
  const navigate = useNavigate();
  const { userInfo, user, businesses, activeBusiness, logout } = useAuth();
  const active = businesses.find((b) => b.name === activeBusiness);

  return (
    <Box>
      <Typography variant="h5" sx={{ mb: 2 }}>Settings</Typography>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Stack direction="row" spacing={2} alignItems="center">
            <Avatar sx={{ bgcolor: 'primary.main' }}><AccountCircleIcon /></Avatar>
            <Box>
              <Typography variant="h6">{userInfo?.full_name || user}</Typography>
              <Typography variant="caption" color="text.secondary">{userInfo?.email}</Typography>
            </Box>
          </Stack>
        </CardContent>
      </Card>

      <Card sx={{ mb: 2 }}>
        <CardContent>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Active Business</Typography>
          <Typography variant="body2">{active?.business_name || 'No business'}</Typography>
          <Typography variant="caption" color="text.secondary">{activeBusiness}</Typography>
        </CardContent>
      </Card>

      <Button
        fullWidth variant="outlined" color="error" startIcon={<LogoutIcon />}
        onClick={() => { logout(); navigate('/login'); }}
      >
        Logout
      </Button>
    </Box>
  );
}
