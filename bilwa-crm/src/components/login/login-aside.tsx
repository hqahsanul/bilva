import { CheckIcon } from "@/components/login/login-icons";

const FEATURES = ["Manage products", "Track inventories", "Shipping and billing in one place"] as const;

export function LoginAside() {
  return (
    <aside className="bilwa-login-right">
      <div className="bilwa-login-panel">
        <div className="bilwa-login-ornament bilwa-login-ornament-left" aria-hidden="true">
          <span />
          <svg width="22" height="14" viewBox="0 0 22 14" fill="#c9a227">
            <path d="M11 0c2.2 2.4 2.6 5.6 0 9.5C8.4 5.6 8.8 2.4 11 0Z" />
            <path d="M1 5c3.6-.6 7 .9 9.2 5.4C5.6 10.6 2.6 8.6 1 5Z" />
            <path d="M21 5c-3.6-.6-7 .9-9.2 5.4 4.6.2 7.6-1.8 9.2-5.4Z" />
          </svg>
          <span />
        </div>
        <h2>
          Welcome to
          <br />
          Bilva Admin
        </h2>
        <ul className="bilwa-login-features">
          {FEATURES.map((feature) => (
            <li key={feature}>
              <span className="bilwa-login-tick">
                <CheckIcon />
              </span>
              {feature}
            </li>
          ))}
        </ul>
        <img
          className="bilwa-login-hero"
          src="/images/login/gold-bars.jpg"
          width={960}
          height={720}
          alt="Sri Bilva 999 fine gold bars in a green velvet case"
        />
      </div>
    </aside>
  );
}
