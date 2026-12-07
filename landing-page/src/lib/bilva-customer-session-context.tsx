"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CUSTOMER_SESSION_EVENT,
  getCustomerSession,
  logoutCustomer,
  restoreCustomerSession,
  type CustomerUser,
} from "@/lib/bilva-customer-session";

type CustomerSessionContextValue = {
  user: CustomerUser | null;
  ready: boolean;
  logout: () => Promise<void>;
};

const CustomerSessionContext = createContext<CustomerSessionContextValue | null>(null);

export function CustomerSessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<CustomerUser | null>(null);
  const [ready, setReady] = useState(false);
  const generation = useRef(0);

  useEffect(() => {
    const mine = ++generation.current;
    void restoreCustomerSession().then((session) => {
      if (mine !== generation.current) return;
      setUser(session?.user ?? null);
      setReady(true);
    });

    const onChange = () => {
      generation.current += 1;
      setUser(getCustomerSession()?.user ?? null);
      setReady(true);
    };
    window.addEventListener(CUSTOMER_SESSION_EVENT, onChange);
    return () => window.removeEventListener(CUSTOMER_SESSION_EVENT, onChange);
  }, []);

  const value = useMemo<CustomerSessionContextValue>(
    () => ({
      user,
      ready,
      logout: async () => {
        await logoutCustomer();
        setUser(null);
      },
    }),
    [user, ready],
  );

  return <CustomerSessionContext.Provider value={value}>{children}</CustomerSessionContext.Provider>;
}

export function useCustomerSession() {
  const value = useContext(CustomerSessionContext);
  if (!value) {
    throw new Error("useCustomerSession must be used within CustomerSessionProvider");
  }
  return value;
}
