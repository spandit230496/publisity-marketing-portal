import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, TextField, Button, Typography, Alert, CircularProgress,
} from '@mui/material';
import StorefrontIcon from '@mui/icons-material/Storefront';
import { useAuth } from '../auth/AuthContext';

// Accepts a real email OR a plain Frappe username (e.g. 'Administrator').
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function isValidUser(v) {
  if (!v) return false;
  const t = v.trim();
  // valid email, OR a bare username (no spaces, no '@')
  return EMAIL_RE.test(t) || /^[A-Za-z0-9_.-]+$/.test(t);
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [usr, setUsr] = useState('');
  const [pwd, setPwd] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!usr || !pwd) {
      setError('Enter your email and password.');
      return;
    }
    if (!isValidUser(usr)) {
      setError('Enter a valid email or username.');
      return;
    }
    setLoading(true);
    try {
      await login(usr.trim(), pwd);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', p: 2, bgcolor: '#075E54' }}>
      <Card sx={{ width: '100%', maxWidth: 400, borderRadius: 4 }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ textAlign: 'center', mb: 3 }}>
            <StorefrontIcon sx={{ fontSize: 56, color: 'primary.main' }} />
            <Typography variant="h4" sx={{ fontWeight: 800, mt: 1 }}>Publisity</Typography>
            <Typography variant="body2" color="text.secondary">Business Marketing Portal</Typography>
          </Box>
          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          <form onSubmit={submit}>
            <TextField
              fullWidth label="Email or Username" value={usr}
              onChange={(e) => setUsr(e.target.value)} margin="normal" autoFocus autoComplete="username"
              error={Boolean(usr && !isValidUser(usr))}
              helperText={usr && !isValidUser(usr) ? 'Enter a valid email or username' : ' '}
            />
            <TextField
              fullWidth label="Password" type="password" value={pwd}
              onChange={(e) => setPwd(e.target.value)} margin="normal" autoComplete="current-password"
            />
            <Button
              fullWidth type="submit" variant="contained" size="large"
              sx={{ mt: 2 }} disabled={loading}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Sign In'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
}
