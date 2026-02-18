import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '@/hooks/use-auth';
import { getUserProfile, updateUserProfile } from '@/lib/services/users';

export type UserRole = 'provider' | 'seeker';

interface RoleContextType {
  role: UserRole;
  setRole: (role: UserRole) => Promise<void>;
  loading: boolean;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

const ROLE_STORAGE_KEY = 'errandboy_user_role';

export function RoleProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [role, setRoleState] = useState<UserRole>('seeker');
  const [loading, setLoading] = useState(true);

  // Load role from database or local storage
  useEffect(() => {
    const loadRole = async () => {
      setLoading(true);
      try {
        if (user) {
          // Try to load from database first
          const { data: profile } = await getUserProfile(user.id);
          if (profile?.user_role && (profile.user_role === 'provider' || profile.user_role === 'seeker')) {
            setRoleState(profile.user_role as UserRole);
            // Also save to local storage for quick access
            await SecureStore.setItemAsync(ROLE_STORAGE_KEY, profile.user_role);
          } else {
            // Fallback to local storage
            const storedRole = await SecureStore.getItemAsync(ROLE_STORAGE_KEY);
            if (storedRole === 'provider' || storedRole === 'seeker') {
              setRoleState(storedRole as UserRole);
            }
          }
        } else {
          // Not logged in, use local storage
          const storedRole = await SecureStore.getItemAsync(ROLE_STORAGE_KEY);
          if (storedRole === 'provider' || storedRole === 'seeker') {
            setRoleState(storedRole as UserRole);
          }
        }
      } catch (error) {
        console.error('Error loading role:', error);
        // Fallback to local storage
        try {
          const storedRole = await SecureStore.getItemAsync(ROLE_STORAGE_KEY);
          if (storedRole === 'provider' || storedRole === 'seeker') {
            setRoleState(storedRole as UserRole);
          }
        } catch (e) {
          console.error('Error loading role from storage:', e);
        }
      } finally {
        setLoading(false);
      }
    };

    loadRole();
  }, [user]);

  const setRole = async (newRole: UserRole) => {
    setRoleState(newRole);
    
    // Save to local storage immediately
    try {
      await SecureStore.setItemAsync(ROLE_STORAGE_KEY, newRole);
    } catch (error) {
      console.error('Error saving role to storage:', error);
    }

    // If user is logged in, also save to database
    if (user) {
      try {
        await updateUserProfile(user.id, { user_role: newRole });
      } catch (error) {
        console.error('Error saving role to database:', error);
        // Role is still saved locally, so it will work
      }
    }
  };

  return (
    <RoleContext.Provider value={{ role, setRole, loading }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const context = useContext(RoleContext);
  if (context === undefined) {
    throw new Error('useRole must be used within a RoleProvider');
  }
  return context;
}

