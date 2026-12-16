"use client";
import Link from "next/link";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import Sidebar from "@/components/layout/Sidebar";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

function Guard({ children }: { children: React.ReactNode }) {
  const { activeUser, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !activeUser) router.push("/login");
  }, [loading, activeUser, router]);

  if (loading) return (
    <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-primary)" }}>
      <div className="spinner" style={{ width: 32, height: 32 }} />
    </div>
  );
  if (!activeUser) return null;

  return (
    <div className="app-shell" style={{ display: "flex", height: "100dvh", overflow: "hidden" }}>
      <Sidebar />
      <div className="app-content" style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        <header className="app-header" style={{ height: "var(--header-height)", background: "var(--bg-secondary)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 28px", flexShrink: 0 }}>
          <div className="app-header-title">
            <Link href="/" className="app-header-brand" aria-label="Fluense home">
              <img src="/fluense-logo.svg" alt="" />
            </Link>
            <h2 style={{ fontSize: 15, fontWeight: 600, color: "var(--text-primary)" }}>
              {pathname.includes("/mr/") ? "MR Detail" :
               pathname === "/mr" ? "MR Management" :
               pathname === "/attendance" ? "Attendance" :
               pathname === "/clients" ? "Clients" :
               pathname === "/reports" ? "Reports" :
               pathname === "/products" ? "Products" :
               pathname.startsWith("/profile") ? "Profile" : "Dashboard"}
            </h2>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className="header-region">{activeUser.region}</span>
            <div className="avatar" style={{ width: 32, height: 32, fontSize: 11 }}>
              {activeUser.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2)}
            </div>
          </div>
        </header>
        <main className="app-main" style={{ flex: 1, overflow: "hidden" }}>{children}</main>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <Guard>{children}</Guard>
    </AuthProvider>
  );
}
