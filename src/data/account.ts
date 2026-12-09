import { FunctionsHttpError } from "@supabase/supabase-js";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { db } from "./supabase";

/** Error codes returned by Edge Functions, read from the JSON body of a non-2xx answer. */
export class FunctionError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

export async function functionErrorCode(error: unknown, fallback: string): Promise<string> {
  if (error instanceof FunctionsHttpError) {
    try {
      const body: unknown = await (error.context as Response).json();
      if (body && typeof body === "object" && typeof (body as { error?: unknown }).error === "string") return (body as { error: string }).error;
    } catch {
      // Not JSON: keep the fallback.
    }
  }
  return fallback;
}

function saveJson(data: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Downloads everything Balagh holds about the signed-in person as a JSON file. */
export function useExportMyData() {
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db().rpc("export_my_data");
      if (error) throw error;
      saveJson(data, `balagh-my-data-${new Date().toISOString().slice(0, 10)}.json`);
    },
  });
}

/** Turns status-change emails on or off for the signed-in account. */
export function useSetEmailNotifications(profileId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabled: boolean) => {
      const { error } = await db().from("profiles").update({ email_notifications: enabled }).eq("id", profileId!);
      if (error) throw error;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["profile", profileId] }),
  });
}

/** Stops status emails from the signed link in an email, without signing in. */
export function useUnsubscribe() {
  return useMutation({
    mutationFn: async (token: string) => {
      const { error } = await db().functions.invoke("unsubscribe", { body: { token } });
      if (error) throw new FunctionError(await functionErrorCode(error, "unsubscribe_failed"));
    },
  });
}

/** Deletes the citizen account; reports stay public without any link to the person. */
export function useDeleteMyAccount() {
  return useMutation({
    mutationFn: async () => {
      const { error } = await db().functions.invoke("delete-account", { body: { confirm: "delete-my-account" } });
      if (error) throw new FunctionError(await functionErrorCode(error, "deletion_failed"));
    },
  });
}
