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
  isSuspended: boolean;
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

// Helper to generate subdomain from company name
function generateSubdomain(companyName: string): string {
  let subdomain = companyName
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special chars
    .replace(/\s+/g, '-') // Replace spaces with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single
    .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
    .substring(0, 63); // Max subdomain length
  
  // Ensure subdomain is at least 3 characters
  if (!subdomain || subdomain.length < 3) {
    subdomain = 'tenant-' + Date.now().toString(36);
  }
  
  return subdomain;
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
          isSuspended: false,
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
  const isSuspended = user?.status === 'suspended';

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      const response = await apiRequest('POST', '/api/auth/login', { email, password });
      return response;
    },
    onSuccess: async (response) => {
      // Parse the login response to check suspension status
      const loginData = await response.json();
      
      // Small delay to ensure cookie is stored by browser before refetch
      await new Promise(resolve => setTimeout(resolve, 150));
      
      // Wait for the user query to refetch before redirecting
      await queryClient.invalidateQueries({ queryKey: ['/api/auth/me'] });
      await refetch();
      
      // If user is suspended (check from login response), redirect to restore access page
      if (loginData.isSuspended || loginData.user?.status === 'suspended') {
        setLocation('/restore-access');
      } else {
        setLocation('/');
      }
    },
  });

  // Signup mutation
  const signupMutation = useMutation({
    mutationFn: async (data: SignupData) => {
      // Validate input data
      if (!data.name || !data.name.trim()) {
        throw new Error('Full name is required');
      }
      if (!data.email || !data.email.trim()) {
        throw new Error('Email is required');
      }
      if (!data.username || !data.username.trim()) {
        throw new Error('Username is required');
      }
      if (!data.password || data.password.length < 8) {
        throw new Error('Password must be at least 8 characters');
      }
      
      // Map frontend field names to backend expected field names
      // Ensure company name is never empty
      const companyName = (data.company && data.company.trim()) 
        ? data.company.trim() 
        : `${data.name.trim()}'s Company`;
      
      const payload = {
        companyName,
        subdomain: generateSubdomain(companyName),
        adminName: data.name.trim(),
        adminEmail: data.email.trim(),
        adminUsername: data.username.trim(),
        adminPassword: data.password,
      };
      console.log('[Signup] Sending payload:', JSON.stringify(payload));
      const response = await apiRequest('POST', '/api/tenants/signup', payload);
      return response;
    },
    onSuccess: async () => {
      // Clear all cached queries to ensure fresh data with new tenant
      queryClient.clear();
      // Small delay to ensure cookie is properly set by browser
      await new Promise(resolve => setTimeout(resolve, 150));
      // Force a full page reload to ensure all state is fresh
      // This is more reliable than trying to refetch queries after clearing cache
      window.location.href = '/';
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
        isSuspended,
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
