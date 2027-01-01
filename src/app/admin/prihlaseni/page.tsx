import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Přihlášení do administrace", robots: { index: false } };

export default async function Prihlaseni({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <main className="adm-login">
      <div className="form-card">
        <img src="/brand/logo-lumax.png" alt="LUMAX Reality" width={1200} height={401} />
        <h1>Administrace</h1>
        <p>Pro makléře LUMAX Reality. Přístup vám založí majitel nebo admin.</p>
        <LoginForm next={next ?? "/admin"} />
      </div>
    </main>
  );
}
