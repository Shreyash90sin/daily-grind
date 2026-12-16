
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import {
  observeAuthState,
  getUserProfile,
} from "../services/authService";
import type { UserProfile } from "../types/user";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  isAuthenticated: boolean;
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let requestId = 0;

    const unsubscribe = observeAuthState((currentUser) => {
      const currentRequest = ++requestId;

      setUser(currentUser);
      setError(null);

      if (!currentUser) {
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);

      getUserProfile(currentUser.uid)
        .then((userProfile) => {
          if (active && currentRequest === requestId) {
            setProfile(userProfile);

            if (!userProfile) {
              setError("Your user profile could not be found.");
            }
          }
        })
        .catch((err: unknown) => {
          if (active && currentRequest === requestId) {
            setError(
              err instanceof Error
                ? err.message
                : "Failed to load your profile."
            );
          }
        })
        .finally(() => {
          if (active && currentRequest === requestId) {
            setLoading(false);
          }
        });
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return {
    user,
    profile,
    loading,
    error,
    isAuthenticated: Boolean(user),
  };
}
