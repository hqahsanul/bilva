"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

type LoginMfaSetupProps = {
  secret: string;
  otpauthUrl: string;
  title?: string;
  text?: string;
};

export function LoginMfaSetup({
  secret,
  otpauthUrl,
  title = "Set up your authenticator app",
  text = "Scan this QR code with Google Authenticator, Microsoft Authenticator or a similar app.",
}: LoginMfaSetupProps) {
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(otpauthUrl, { margin: 1, width: 176, color: { dark: "#0b3d17", light: "#ffffff" } })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [otpauthUrl]);

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="bilva-login-mfa">
      <p className="bilva-login-mfa-title">{title}</p>
      <p className="bilva-login-mfa-text">{text}</p>
      <div className="bilva-login-mfa-body">
        <div className="bilva-login-mfa-qr">
          {qrDataUrl ? (
            <img src={qrDataUrl} width={152} height={152} alt="QR code for your authenticator app" />
          ) : (
            <span>Generating…</span>
          )}
        </div>
        <div className="bilva-login-mfa-key">
          <span>Can&apos;t scan? Enter this key:</span>
          <code>{secret.match(/.{1,4}/g)?.join(" ")}</code>
          <button type="button" onClick={copySecret}>
            {copied ? "Copied" : "Copy key"}
          </button>
        </div>
      </div>
    </div>
  );
}
