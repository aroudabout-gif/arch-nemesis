import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

const PRODUCT_COLS =
  "id, name, slug, short_description, description, price_cents, currency, image_url, is_featured, is_published, category_id, created_at";

export const settingsQuery = queryOptions({
  queryKey: ["store-settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("store_settings").select("*").maybeSingle();
    if (error) throw error;
    return data;
  },
  staleTime: 60_000,
});

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async () => {
    const { data, error } = await supabase.from("categories").select("*").order("sort_order").order("name");
    if (error) throw error;
    return data;
  },
});

export const productsQuery = (filter: { q: string; category: string }) =>
  queryOptions({
    queryKey: ["products", filter.q, filter.category],
    queryFn: async () => {
      let query = supabase
        .from("products")
        .select(PRODUCT_COLS)
        .eq("is_published", true)
        .order("is_featured", { ascending: false })
        .order("created_at", { ascending: false })
        .order("id")
        .limit(60);
      if (filter.q) query = query.ilike("name", `%${filter.q.replace(/[%_]/g, "")}%`);
      if (filter.category) query = query.eq("category_id", filter.category);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  });

export const productQuery = (slug: string) =>
  queryOptions({
    queryKey: ["product", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select(PRODUCT_COLS)
        .eq("slug", slug)
        .eq("is_published", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

export const faqsQuery = queryOptions({
  queryKey: ["faqs"],
  queryFn: async () => {
    const { data, error } = await supabase.from("faqs").select("*").order("sort_order").order("created_at");
    if (error) throw error;
    return data;
  },
});
