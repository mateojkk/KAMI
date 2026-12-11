import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearStoredWallet, connectAdena, readStoredWallet, restoreAdena, storeWallet } from "./gno";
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
    // The stored address is the session. Adena is only needed to sign, so a
    // locked or still-booting extension must not throw the user back to login.
    const stored = readStoredWallet();
    if (stored) {
      setState({ role: "member", address: stored, ready: true, busy: false, error: "" });
    } else {
      setState((cur) => ({ ...cur, ready: true, role: readGuest() ? "guest" : null }));
    }
    // When Adena does answer, keep the address in sync (the user may have
    // switched accounts in the extension).
    void restoreAdena().then((address) => {
      if (!active || !address) return;
      storeWallet(address);
      setState({ role: "member", address, ready: true, busy: false, error: "" });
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
