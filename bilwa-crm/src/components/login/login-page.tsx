"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoginAside } from "@/components/login/login-aside";
import { LoginForm } from "@/components/login/login-form";
import { hasAuthenticationHint, hasUsableAccessToken } from "@/lib/auth";
import { cn } from "@/lib/utils";

export function LoginPage() {
  const router = useRouter();
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    if (hasUsableAccessToken() || hasAuthenticationHint()) {
      router.replace("/dashboard");
      return;
    }
    setCheckingSession(false);
  }, [router]);

  if (checkingSession) {
    return (
      <main
        className={cn(
          "flex min-h-screen items-center justify-center bg-[#f8f5ee] text-[#0f5a22]",
        )}
      >
        <p className="text-sm font-medium tracking-wide">Checking session…</p>
      </main>
    );
  }

  return (
    <div className="bilwa-login-page">
      <section className="bilwa-login-left">
        <header className="bilwa-login-brand">
          <img src="/images/login/emblem.png" width={46} height={58} alt="" />
          <div className="bilwa-login-brand-text">
            <span className="bilwa-login-brand-name">SRI BILVA</span>
            <span className="bilwa-login-brand-sub">JEWELS</span>
          </div>
        </header>

        <main className="bilwa-login-main">
          <LoginForm onComplete={() => router.replace("/dashboard")} />
        </main>

        <div className="bilwa-login-mobile-links">
          <Link href="/privacy">Privacy</Link>
          <span>/</span>
          <a href="mailto:support@bilwa.example">Support</a>
        </div>
      </section>

      <LoginAside />
    </div>
  );
}

export default LoginPage;
