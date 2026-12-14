"use client";
import { useEffect, useRef, useState } from "react";
import { getCustomerSession, CUSTOMER_SESSION_EVENT } from "./bilva-customer-session";
import { isAccountSku } from "./bilva-account-commerce";

export function useAccountItems<T extends { id: string }>(
  name: string,
  read: () => Promise<T[] | null>,
  save: (rows: T[]) => Promise<void>,
) {
  const prefix = "bilva-" + name + "-v2:";
  const [items, setItems] = useState<T[]>([]);
  const [owner, setOwner] = useState("");
  const account = () => getCustomerSession()?.user.id || "guest";
  const queue = useRef(Promise.resolve());
  const baseline = useRef<T[] | null>(null);
  useEffect(() => {
    let generation = 0;
    let active = "";
    const local = (key: string): T[] => {
      try {
        return (JSON.parse(localStorage.getItem(prefix + key) || "[]") as T[]).filter(item => isAccountSku(item.id));
      } catch {
        return [];
      }
    };
    const refresh = () => {
      const id = account();
      if (active === id) return;
      active = id;
      const version = ++generation;
      setOwner("");
      setItems([]);
      void queue.current.then(read).then((remote) => {
        if (version !== generation || account() !== id) return;
        const guest = local("guest");
        let next = id === "guest" ? guest : (remote ?? local(id));
        baseline.current = next;
        if (id !== "guest" && remote && guest.length) {
          const existing = new Set(remote.map((l) => l.id));
          next = [...remote, ...guest.filter((l) => !existing.has(l.id))];
        }
        setItems(next);
        setOwner(id);
        if (remote === null)
          window.alert("Your " + name + " could not be loaded. Refresh to retry.");
      });
    };
    refresh();
    window.addEventListener(CUSTOMER_SESSION_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      generation++;
      window.removeEventListener(CUSTOMER_SESSION_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [prefix, name, read]);
  useEffect(() => {
    if (!owner || owner !== account()) return;
    try {
      localStorage.setItem(prefix + owner, JSON.stringify(items));
    } catch {
      /* Continue with the in-memory list when storage is unavailable. */
    }
    if (owner === "guest" || items === baseline.current) return;
    baseline.current = items;
    queue.current = queue.current
      .then(async () => {
        if (owner !== account()) return;
        await save(items.filter((l) => isAccountSku(l.id)));
        if (owner === account()) localStorage.removeItem(prefix + "guest");
      })
      .catch(() => {
        if (owner === account())
          window.alert("Your " + name + " was not saved. Check your connection and quantities.");
      });
  }, [items, owner, prefix, name, save]);
  return { items, setItems, ready: Boolean(owner) };
}
