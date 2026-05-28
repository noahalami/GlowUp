import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/types/database";

interface OpenAIAnalysis {
  service_type: string;
  style_tags: string[];
}

interface MatchResult {
  provider: {
    id: string;
    business_name: string;
    service_category: string[];
    specialties: string[];
    avg_rating: number;
    city: string | null;
    distance_km?: number;
  };
  match_score: number;
  matched_tags: string[];
}

export async function POST(request: Request) {
  const supabase = createRouteHandlerClient<Database>({ cookies });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("image") as File | null;
  const lat = parseFloat(formData.get("lat") as string || "40.7128");
  const lng = parseFloat(formData.get("lng") as string || "-74.006");

  if (!file) {
    return NextResponse.json({ error: "No image provided" }, { status: 400 });
  }

  const adminSupabase = createAdminClient();

  try {
    // Upload image to Supabase Storage
    const fileExt = file.name.split(".").pop() ?? "jpg";
    const fileName = `${session.user.id}/${crypto.randomUUID()}.${fileExt}`;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    await adminSupabase.storage
      .from("smart-match-uploads")
      .upload(fileName, buffer, { contentType: file.type });

    const { data: publicUrl } = adminSupabase.storage
      .from("smart-match-uploads")
      .getPublicUrl(fileName);

    // Call OpenAI Vision API
    const openAIResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image_url",
                image_url: { url: publicUrl.publicUrl },
              },
              {
                type: "text",
                text: `Analyze this beauty/cosmetic service photo. Identify:
1. The type of service (tattoo, hair, nails, massage, barber, skincare)
2. Key style descriptors (e.g. 'fine line', 'balayage', 'gel extensions', 'skin fade', 'micro-realism')
3. Return ONLY a JSON object: { "service_type": string, "style_tags": string[] }`,
              },
            ],
          },
        ],
        max_tokens: 300,
      }),
    });

    if (!openAIResponse.ok) {
      throw new Error("OpenAI request failed");
    }

    const openAIData = await openAIResponse.json();
    const rawContent = openAIData.choices?.[0]?.message?.content ?? "{}";
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    const analysis: OpenAIAnalysis = jsonMatch
      ? JSON.parse(jsonMatch[0])
      : { service_type: "other", style_tags: [] };

    // Query providers near user with matching service type
    const { data: nearbyProviders } = await supabase.rpc("get_providers_near", {
      p_lat: lat,
      p_lng: lng,
      p_radius_km: 25,
      p_category: analysis.service_type || null,
    });

    if (!nearbyProviders || nearbyProviders.length === 0) {
      return NextResponse.json({ results: [], analysis });
    }

    // Score providers
    const scored: MatchResult[] = nearbyProviders
      .map((provider) => {
        const providerTags = [
          ...(provider.specialties ?? []),
        ].map((t) => t.toLowerCase());

        const matchedTags = analysis.style_tags.filter((tag) =>
          providerTags.some((pt) => pt.includes(tag.toLowerCase()) || tag.toLowerCase().includes(pt))
        );

        const score =
          analysis.style_tags.length > 0
            ? Math.round((matchedTags.length / analysis.style_tags.length) * 100)
            : 50;

        return {
          provider: {
            id: provider.id,
            business_name: provider.business_name,
            service_category: provider.service_category,
            specialties: provider.specialties,
            avg_rating: provider.avg_rating,
            city: provider.city,
            distance_km: provider.distance_km,
          },
          match_score: score,
          matched_tags: matchedTags,
        };
      })
      .sort((a, b) => b.match_score - a.match_score)
      .slice(0, 5);

    return NextResponse.json({ results: scored, analysis });
  } catch (err) {
    console.error("Smart match error:", err);
    return NextResponse.json(
      { error: "AI_UNAVAILABLE" },
      { status: 503 }
    );
  }
}
