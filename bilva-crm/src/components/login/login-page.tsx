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
    <div className="bilva-login-page">
      <section className="bilva-login-left">
        <header className="bilva-login-brand">
          <img
            src="/images/brand/sri-bilva-main-logo.png"
            width={120}
            height={120}
            alt="Sri Bilva Jewels"
          />
        </header>

        <main className="bilva-login-main">
          <LoginForm onComplete={() => router.replace("/dashboard")} />
        </main>

        <div className="bilva-login-mobile-links">
          <Link href="/privacy">Privacy</Link>
          <span>/</span>
          <a href="mailto:support@bilva.example">Support</a>
        </div>
      </section>

      <LoginAside />
    </div>
  );
}

export default LoginPage;
