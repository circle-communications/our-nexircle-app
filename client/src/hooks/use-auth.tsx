import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useLocation } from 'wouter';

interface User {
  id: string;
  username: string;
  email: string;
  name: string;
  role: 'admin' | 'manager' | 'user';
  status: 'active' | 'pending' | 'inactive' | 'suspended';
  subscriptionStatus: 'trial' | 'active' | 'cancelled' | 'expired' | 'past_due';
  trialEndsAt: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  subscriptionEndsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (data: SignupData) => Promise<void>;
  logout: () => Promise<void>;
  refetch: () => void;
}

interface SignupData {
  name: string;
  email: string;
  username: string;
  password: string;
  company?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  // Skip tenant auth check if on super admin or client portal routes
  const isSuperAdminRoute = location.startsWith('/superadmin');
  const isPortalRoute = location.startsWith('/client-portal');
  const shouldSkipTenantAuth = isSuperAdminRoute || isPortalRoute;

  console.log('[TenantAuth] Current location:', location, 'Skip tenant auth?', shouldSkipTenantAuth);

  // CRITICAL: If on super admin/portal routes, return a minimal context immediately
  // This prevents any tenant auth queries from running
  if (shouldSkipTenantAuth) {
    return (
      <AuthContext.Provider
        value={{
          user: null,
          isLoading: false,
          isAuthenticated: false,
          login: async () => { throw new Error('Tenant auth not available on super admin routes'); },
          signup: async () => { throw new Error('Tenant auth not available on super admin routes'); },
          logout: async () => { throw new Error('Tenant auth not available on super admin routes'); },
          refetch: () => {},
        }}
      >
        {children}
      </AuthContext.Provider>
    );
  }

  // Fetch current user (only for tenant routes)
  const { data: user, isLoading, refetch } = useQuery<User>({
    queryKey: ['/api/auth/me'],
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const isAuthenticated = !!user;

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const response = await apiRequest('POST', '/api/auth/login', { email, password });
      return response;
    },
    onSuccess: async () => {
      // Wait for the user query to refetch before redirecting
      await queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      await refetch();
      setLocation('/');
    },
  });

  // Signup mutation
  const signupMutation = useMutation({
    mutationFn: async (data: SignupData) => {
      const response = await apiRequest('POST', '/api/tenants/signup', data);
      return response;
    },
    onSuccess: async () => {
      // Wait for the user query to refetch before redirecting
      await queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      await refetch();
      setLocation('/');
    },
  });

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('POST', '/api/auth/logout', {});
    },
    onSuccess: () => {
      queryClient.clear();
      setLocation('/login');
    },
  });

  const login = async (email: string, password: string) => {
    await loginMutation.mutateAsync({ email, password });
  };

  const signup = async (data: SignupData) => {
    await signupMutation.mutateAsync(data);
  };

  const logout = async () => {
    await logoutMutation.mutateAsync();
  };

  return (
    <AuthContext.Provider
      value={{
        user: user || null,
        isLoading,
        isAuthenticated,
        login,
        signup,
        logout,
        refetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
