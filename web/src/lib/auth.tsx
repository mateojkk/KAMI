import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearStoredWallet, connectAdena, restoreAdena, storeWallet } from "./gno";
import { errorMessage } from "./format";
import type { Role } from "./routes";

const GUEST_KEY = "payhold.session.guest";

interface AuthState {
  role: Role;
  address: string;
  /** False until the stored session has been checked, so guards never flash. */
  ready: boolean;
  busy: boolean;
  error: string;
}

interface AuthValue extends AuthState {
  signIn: () => Promise<boolean>;
  continueAsGuest: () => void;
  signOut: () => void;
  clearError: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

function readGuest(): boolean {
  try {
    return window.localStorage.getItem(GUEST_KEY) === "1";
  } catch {
    return false;
  }
}

function writeGuest(value: boolean): void {
  try {
    if (value) window.localStorage.setItem(GUEST_KEY, "1");
    else window.localStorage.removeItem(GUEST_KEY);
  } catch {
    // Storage unavailable: the in-memory session still works for this tab.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    role: null,
    address: "",
    ready: false,
    busy: false,
    error: "",
  });

  useEffect(() => {
    let active = true;
    void restoreAdena().then((address) => {
      if (!active) return;
      setState((cur) => ({
        ...cur,
        ready: true,
        address: address || "",
        role: address ? "member" : readGuest() ? "guest" : null,
      }));
    });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (): Promise<boolean> => {
    setState((cur) => ({ ...cur, busy: true, error: "" }));
    try {
      const address = await connectAdena();
      storeWallet(address);
      writeGuest(false);
      setState({ role: "member", address, ready: true, busy: false, error: "" });
      return true;
    } catch (cause) {
      setState((cur) => ({ ...cur, busy: false, error: errorMessage(cause) }));
      return false;
    }
  }, []);

  const continueAsGuest = useCallback(() => {
    writeGuest(true);
    setState({ role: "guest", address: "", ready: true, busy: false, error: "" });
  }, []);

  const signOut = useCallback(() => {
    clearStoredWallet();
    writeGuest(false);
    setState({ role: null, address: "", ready: true, busy: false, error: "" });
  }, []);

  const clearError = useCallback(() => {
    setState((cur) => ({ ...cur, error: "" }));
  }, []);

  const value = useMemo<AuthValue>(
    () => ({ ...state, signIn, continueAsGuest, signOut, clearError }),
    [state, signIn, continueAsGuest, signOut, clearError],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
