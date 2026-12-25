import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { auth, biz, frappe, setCsrfToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const qc = useQueryClient();
  const [user, setUser] = useState(null);
  const [userInfo, setUserInfo] = useState(null);
  const [businesses, setBusinesses] = useState([]);
  const [activeBusiness, setActiveBusiness] = useState(null);
  const [loading, setLoading] = useState(true);
  const [initialized, setInitialized] = useState(false);

  const refreshBusinesses = useCallback(async () => {
    // Business profiles the user can access (System Manager sees all).
    const { message } = await callBusinesses();
    const list = message?.data || [];
    setBusinesses(list);
    return list;
  }, []);

  const callBusinesses = useCallback(async () => {
    // dashboard() with no business returns the accessible businesses with names
    // + counts (backend-authoritative via get_user_businesses).
    try {
      const res = await biz.dashboard();
      const perBiz = res?.message?.businesses || [];
      return {
        message: {
          data: perBiz.map((b) => ({
            name: b.business,
            business_name: b.business_name,
            customers: b.customers,
            messages: b.messages,
            coupons: b.coupons,
          })),
        },
      };
    } catch (e) {
      // Fallback: list Business Profile via REST (System Manager can read all).
      const res = await frappe.getList('Business Profile', {
        fields: JSON.stringify(['name', 'business_name', 'status']),
        limit_page_length: 0,
      });
      return { message: { data: res.message || [] } };
    }
  }, []);

  const checkSession = useCallback(async () => {
    setLoading(true);
    try {
      const u = await auth.getLoggedUser();
      const userName = u?.message || null;
      setUser(userName);
      if (userName) {
        // Fetch + cache the CSRF token so unsafe methods work (Frappe 16).
        await auth.getCsrfToken();
        try {
          // get_user_info is not a Frappe method; fetch the User doc directly.
          const info = await frappe.getDoc('User', userName);
          setUserInfo(info?.message || null);
        } catch (e) {
          setUserInfo({ name: userName, full_name: userName, email: userName });
        }
        const list = await refreshBusinesses();
        if (list.length > 0) setActiveBusiness(list[0].name);
      } else {
        setBusinesses([]);
        setActiveBusiness(null);
      }
    } catch (e) {
      setUser(null);
      setBusinesses([]);
      setActiveBusiness(null);
    } finally {
      setLoading(false);
      setInitialized(true);
    }
  }, [refreshBusinesses]);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const login = useCallback(async (usr, pwd) => {
    const res = await auth.login(usr, pwd);
    await checkSession();
    return res;
  }, [checkSession]);

  const logout = useCallback(async () => {
    try {
      await auth.logout();
    } catch (e) {
      // ignore
    }
    setCsrfToken(null);
    qc.clear();
    setUser(null);
    setUserInfo(null);
    setBusinesses([]);
    setActiveBusiness(null);
  }, [qc]);

  const switchBusiness = useCallback(
    async (name) => {
      setActiveBusiness(name);
      qc.clear();
      return name;
    },
    [qc]
  );

  const value = {
    user,
    userInfo,
    businesses,
    activeBusiness,
    setActiveBusiness,
    switchBusiness,
    refreshBusinesses,
    loading,
    initialized,
    login,
    logout,
    isSystemManager: Array.isArray(userInfo?.roles)
      ? userInfo.roles.some((r) => (typeof r === 'string' ? r : r.role) === 'System Manager')
      : false,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
