import React, { createContext, useContext, useState, useEffect } from 'react';
import API from '../api/axios';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Check authentication state on app launch or refresh
  const checkAuthStatus = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const res = await API.get('/auth/me');
      if (res.data.success) {
        setUser(res.data.data);
      } else {
        setUser(null);
        localStorage.removeItem('careertrack_token');
      }
    } catch (err) {
      if (!silent) {
        setUser(null);
        localStorage.removeItem('careertrack_token');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const refreshUser = () => checkAuthStatus({ silent: true });

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const login = async (email, password) => {
    setError(null);
    try {
      const res = await API.post('/auth/login', { email, password });
      if (res.data.success) {
        const userData = res.data.data;
        setUser(userData);
        if (userData.token) {
          localStorage.setItem('careertrack_token', userData.token);
        }
        return userData;
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed. Please try again.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const register = async (formData) => {
    setError(null);
    try {
      const res = await API.post('/auth/register', formData);
      if (res.data.success) {
        const userData = res.data.data;
        setUser(userData);
        if (userData.token) {
          localStorage.setItem('careertrack_token', userData.token);
        }
        return userData;
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      setError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    try {
      await API.post('/auth/logout');
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setUser(null);
      localStorage.removeItem('careertrack_token');
    }
  };

  const updateUser = (updatedData) => {
    setUser((prev) => (prev ? { ...prev, ...updatedData } : updatedData));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        updateUser,
        loading,
        error,
        setError,
        login,
        register,
        logout,
        checkAuthStatus,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
