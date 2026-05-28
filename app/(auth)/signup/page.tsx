"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Scissors, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils/cn";

const schema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.enum(["consumer", "provider"]),
});

type FormData = z.infer<typeof schema>;

export default function SignupPage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(false);
  const [role, setRole] = useState<"consumer" | "provider">("consumer");

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: "consumer" },
  });

  function selectRole(r: "consumer" | "provider") {
    setRole(r);
    setValue("role", r);
  }

  async function onSubmit(data: FormData) {
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          full_name: data.fullName,
          role: data.role,
        },
      },
    });

    if (error) {
      toast.error(error.message);
      setLoading(false);
      return;
    }

    toast.success("Account created! Redirecting...");

    if (data.role === "provider") {
      router.push("/provider/onboarding");
    } else {
      router.push("/discover");
    }
  }

  return (
    <div className="space-y-8">
      {/* Logo */}
      <div className="text-center space-y-2">
        <h1 className="font-serif text-4xl text-accent">GlowUp</h1>
        <p className="text-muted text-sm">Create your account</p>
      </div>

      {/* Role selection */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => selectRole("consumer")}
          className={cn(
            "flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all",
            role === "consumer"
              ? "border-accent bg-accent/10 text-accent"
              : "border-[rgba(255,255,255,0.08)] bg-bg3 text-muted hover:border-accent/40"
          )}
        >
          <Sparkles size={24} />
          <span className="text-sm font-medium">I&apos;m a Client</span>
          <span className="text-xs opacity-70">Discover & Book</span>
        </button>
        <button
          type="button"
          onClick={() => selectRole("provider")}
          className={cn(
            "flex flex-col items-center gap-2 p-4 rounded-2xl border transition-all",
            role === "provider"
              ? "border-accent bg-accent/10 text-accent"
              : "border-[rgba(255,255,255,0.08)] bg-bg3 text-muted hover:border-accent/40"
          )}
        >
          <Scissors size={24} />
          <span className="text-sm font-medium">I&apos;m a Provider</span>
          <span className="text-xs opacity-70">Manage Bookings</span>
        </button>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <Input
          label="Full Name"
          placeholder="Alex Johnson"
          error={errors.fullName?.message}
          {...register("fullName")}
        />
        <Input
          label="Email"
          type="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register("email")}
        />
        <Input
          label="Password"
          type="password"
          placeholder="••••••••"
          error={errors.password?.message}
          {...register("password")}
        />
        <input type="hidden" {...register("role")} value={role} />
        <Button type="submit" fullWidth loading={loading} size="lg">
          Create Account
        </Button>
      </form>

      <div className="text-center">
        <p className="text-muted text-sm">
          Already have an account?{" "}
          <Link href="/login" className="text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
