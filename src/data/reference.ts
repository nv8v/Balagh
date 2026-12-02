import { useQuery } from "@tanstack/react-query";
import type { Tables } from "./database.types";
import { db } from "./supabase";

export interface ReferenceData {
  cities: Tables<"cities">[];
  prefectures: Tables<"prefectures">[];
  arrondissements: Tables<"arrondissements">[];
  neighborhoods: Tables<"neighborhoods">[];
  categories: Tables<"categories">[];
  departments: Tables<"departments">[];
}

async function fetchReferenceData(): Promise<ReferenceData> {
  const client = db();
  const [cities, prefectures, arrondissements, neighborhoods, categories, departments] = await Promise.all([
    client.from("cities").select("*").eq("enabled", true).order("id"),
    client.from("prefectures").select("*").order("sort_order"),
    client.from("arrondissements").select("*").order("sort_order"),
    client.from("neighborhoods").select("*").order("sort_order"),
    client.from("categories").select("*").eq("active", true).order("sort_order"),
    client.from("departments").select("*").eq("active", true).order("sort_order"),
  ]);
  for (const result of [cities, prefectures, arrondissements, neighborhoods, categories, departments]) {
    if (result.error) throw result.error;
  }
  return {
    cities: cities.data ?? [],
    prefectures: prefectures.data ?? [],
    arrondissements: arrondissements.data ?? [],
    neighborhoods: neighborhoods.data ?? [],
    categories: categories.data ?? [],
    departments: departments.data ?? [],
  };
}

/** Reference tables change rarely; they are loaded once and cached for the session. */
export function useReferenceData() {
  return useQuery({ queryKey: ["reference"], queryFn: fetchReferenceData, staleTime: 60 * 60 * 1000 });
}

export const DEFAULT_CITY_ID = "casablanca";

export function defaultCity(data: ReferenceData | undefined) {
  return data?.cities.find((city) => city.id === DEFAULT_CITY_ID) ?? data?.cities[0];
}

export function byId<T extends { id: string }>(items: readonly T[]): Map<string, T> {
  return new Map(items.map((item) => [item.id, item]));
}
