import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate, NavLink } from 'react-router-dom';
import {
  AppBar, Toolbar, Typography, Box, BottomNavigation, BottomNavigationAction,
  Drawer, List, ListItemButton, ListItemIcon, ListItemText, Avatar,
  Menu, MenuItem, IconButton, Divider, useMediaQuery, Tooltip, Chip,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import HomeIcon from '@mui/icons-material/Home';
import PeopleIcon from '@mui/icons-material/People';
import CampaignIcon from '@mui/icons-material/Campaign';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import StorefrontIcon from '@mui/icons-material/Storefront';
import SettingsIcon from '@mui/icons-material/Settings';
import HistoryIcon from '@mui/icons-material/History';
import AnalyticsIcon from '@mui/icons-material/Analytics';
import LogoutIcon from '@mui/icons-material/Logout';
import ChatIcon from '@mui/icons-material/Chat';
import TuneIcon from '@mui/icons-material/Tune';
import { useAuth } from '../auth/AuthContext';

const BOTTOM_ITEMS = [
  { label: 'Home', icon: <HomeIcon />, to: '/' },
  { label: 'Customers', icon: <PeopleIcon />, to: '/customers' },
  { label: 'Campaigns', icon: <CampaignIcon />, to: '/campaigns' },
  { label: 'Offers', icon: <CardGiftcardIcon />, to: '/offers' },
  { label: 'More', icon: <MoreHorizIcon />, to: '/more' },
];

const MORE_ITEMS = [
  { label: 'Business Profile', icon: <StorefrontIcon />, to: '/more/profile' },
  { label: 'WhatsApp Configuration', icon: <TuneIcon />, to: '/more/whatsapp-config' },
  { label: 'Templates', icon: <ChatIcon />, to: '/more/templates' },
  { label: 'Message History', icon: <HistoryIcon />, to: '/more/messages' },
  { label: 'Analytics', icon: <AnalyticsIcon />, to: '/more/analytics' },
  { label: 'Settings', icon: <SettingsIcon />, to: '/more/settings' },
];

export default function Layout() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const location = useLocation();
  const navigate = useNavigate();
  const { user, userInfo, businesses, activeBusiness, switchBusiness, logout } = useAuth();
  const [userMenu, setUserMenu] = useState(null);

  const activeBottom = BOTTOM_ITEMS.find((i) =>
    i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)
  )?.to || '/';

  const handleLogout = async () => {
    setUserMenu(null);
    await logout();
    navigate('/login');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="sticky" color="primary" elevation={0} sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar sx={{ minHeight: 56 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1, gap: 1 }}>
            <StorefrontIcon sx={{ color: '#25D366' }} />
            <Typography variant="h6" noWrap sx={{ fontWeight: 800 }}>
              Publisity
            </Typography>
          </Box>

          {/* Business switcher */}
          {businesses.length > 1 && (
            <Chip
              label={activeBusiness ? (businesses.find((b) => b.name === activeBusiness)?.business_name || activeBusiness) : 'Select business'}
              color="secondary"
              size="small"
              onClick={(e) => setUserMenu(e.currentTarget)}
              sx={{ mr: 1, fontWeight: 700 }}
            />
          )}

          <Tooltip title="Account">
            <IconButton color="inherit" onClick={(e) => setUserMenu(e.currentTarget)}>
              <AccountCircleIcon />
            </IconButton>
          </Tooltip>
          <Menu
            anchorEl={userMenu}
            open={Boolean(userMenu)}
            onClose={() => setUserMenu(null)}
            anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{userInfo?.full_name || user}</Typography>
              <Typography variant="caption" color="text.secondary">{userInfo?.email || ''}</Typography>
            </Box>
            <Divider />
            {businesses.length > 1 && (
              <>
                <Typography variant="caption" sx={{ px: 2, color: 'text.secondary' }}>
                  Switch business
                </Typography>
                {businesses.map((b) => (
                  <MenuItem
                    key={b.name}
                    selected={activeBusiness === b.name}
                    onClick={() => { switchBusiness(b.name); setUserMenu(null); }}
                  >
                    {b.business_name || b.name}
                  </MenuItem>
                ))}
                <Divider />
              </>
            )}
            <MenuItem onClick={handleLogout}>
              <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
              Logout
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Desktop sidebar */}
      {!isMobile && (
        <Drawer
          variant="permanent"
          sx={{
            width: 240,
            flexShrink: 0,
            [`& .MuiDrawer-paper`]: { width: 240, boxSizing: 'border-box', border: 'none', bgcolor: 'background.paper' },
          }}
        >
          <Toolbar />
          <Box sx={{ overflow: 'auto', py: 1 }}>
            <List>
              {BOTTOM_ITEMS.filter((i) => i.label !== 'More').map((item) => (
                <ListItemButton key={item.to} component={NavLink} to={item.to}
                  selected={location.pathname === item.to}>
                  <ListItemIcon>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} />
                </ListItemButton>
              ))}
              <ListItemButton component={NavLink} to="/more"
                selected={location.pathname.startsWith('/more')}>
                <ListItemIcon><MoreHorizIcon /></ListItemIcon>
                <ListItemText primary="More" />
              </ListItemButton>
              <Divider sx={{ my: 1 }} />
              <Typography variant="overline" sx={{ px: 2, color: 'text.secondary' }}>More</Typography>
              {MORE_ITEMS.map((item) => (
                <ListItemButton key={item.to} component={NavLink} to={item.to}
                  selected={location.pathname === item.to}>
                  <ListItemIcon>{item.icon}</ListItemIcon>
                  <ListItemText primary={item.label} />
                </ListItemButton>
              ))}
            </List>
          </Box>
        </Drawer>
      )}

      {/* Mobile drawer removed — navigation is via bottom nav */}

      {/* Main content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          // Offset by the 240px fixed sidebar on desktop (drawer is position:fixed)
          ml: { md: '240px' },
          p: { xs: 1.5, md: 3 },
          pb: { xs: '80px', md: 3 },
          bgcolor: 'background.default',
          minWidth: 0,
        }}
      >
        <Outlet />
      </Box>

      {/* Mobile bottom nav — floating centered pill */}
      {isMobile && (
        <BottomNavigation
          value={activeBottom}
          onChange={(e, v) => navigate(v)}
          showLabels
          sx={{
            position: 'fixed', bottom: 10, left: '50%', transform: 'translateX(-50%)',
            width: 'calc(100% - 24px)', maxWidth: 420, height: 60,
            zIndex: (t) => t.zIndex.appBar,
            bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider',
            borderRadius: 4, boxShadow: 3,
            // Allow the 5 tabs to shrink evenly inside the pill (MUI default min-width:80px overflows)
            '& .MuiBottomNavigationAction-root': {
              minWidth: 0,
              '& .MuiBottomNavigationAction-label': { fontSize: 11 },
            },
          }}
        >
          {BOTTOM_ITEMS.map((item) => (
            <BottomNavigationAction key={item.to} label={item.label} icon={item.icon} value={item.to} />
          ))}
        </BottomNavigation>
      )}
    </Box>
  );
}
