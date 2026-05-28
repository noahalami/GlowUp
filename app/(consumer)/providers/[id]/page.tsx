import { notFound } from "next/navigation";
import { createServerClient } from "@/lib/supabase/server";
import { ProviderProfileClient } from "./ProviderProfileClient";
import type { Provider, Service, PortfolioItem, Review } from "@/types";

export const revalidate = 60;

interface Props {
  params: { id: string };
}

export default async function ProviderProfilePage({ params }: Props) {
  const supabase = createServerClient();

  const [providerRes, servicesRes, portfolioRes, reviewsRes] = await Promise.all([
    supabase.from("providers").select("*, profiles(full_name, avatar_url)").eq("id", params.id).single(),
    supabase.from("services").select("*").eq("provider_id", params.id).eq("is_active", true),
    supabase.from("portfolio_items").select("*").eq("provider_id", params.id).order("sort_order"),
    supabase
      .from("reviews")
      .select("*, profiles(full_name, avatar_url)")
      .eq("provider_id", params.id)
      .order("created_at", { ascending: false }),
  ]);

  if (providerRes.error || !providerRes.data) notFound();

  return (
    <ProviderProfileClient
      provider={providerRes.data as Provider}
      services={(servicesRes.data as Service[]) ?? []}
      portfolio={(portfolioRes.data as PortfolioItem[]) ?? []}
      reviews={(reviewsRes.data as Review[]) ?? []}
    />
  );
}
