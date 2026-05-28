"use client";

import { ProviderSidebar, ProviderBottomNav } from "@/components/provider/ProviderNav";

export default function SettingsPage() {
  return (
    <div className="flex min-h-screen bg-bg">
      <ProviderSidebar />
      <main className="flex-1 pb-20 md:pb-6 p-6">
        <h1 className="font-serif text-2xl text-text">Settings</h1>
        <p className="text-muted text-sm mt-2">Account settings coming soon.</p>
      </main>
      <ProviderBottomNav />
    </div>
  );
}
