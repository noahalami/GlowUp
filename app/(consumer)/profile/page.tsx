"use client";

import { useRouter } from "next/navigation";
import { LogOut, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useUser } from "@/lib/hooks/useUser";
import { Button } from "@/components/ui/Button";

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading } = useUser();
  const supabase = createClient();

  async function signOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  if (loading) return null;

  return (
    <div className="min-h-screen bg-bg p-6">
      <h1 className="font-serif text-2xl text-text mb-6">My Profile</h1>

      <div className="flex items-center gap-4 p-4 bg-card border border-[rgba(255,255,255,0.08)] rounded-2xl mb-6">
        <div className="w-14 h-14 rounded-full bg-bg3 flex items-center justify-center">
          <User size={24} className="text-muted" />
        </div>
        <div>
          <p className="font-medium text-text">{user?.full_name ?? "Anonymous"}</p>
          <p className="text-sm text-muted capitalize">{user?.role}</p>
        </div>
      </div>

      <Button variant="danger" onClick={signOut}>
        <LogOut size={15} />
        Sign Out
      </Button>
    </div>
  );
}
