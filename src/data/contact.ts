import { useMutation } from "@tanstack/react-query";
import type { ContactFormValues } from "@/domain/contact";
import type { LocaleCode } from "./database.types";
import { FunctionError, functionErrorCode } from "./account";
import { db } from "./supabase";

export interface ContactRequest extends ContactFormValues {
  locale: LocaleCode;
  elapsedMs: number;
  honeypot: string;
  captchaToken: string | null;
}

/** Sends the contact form to the "contact" Edge Function, which emails the team; nothing is stored. */
export function useSendContact() {
  return useMutation({
    mutationFn: async (request: ContactRequest) => {
      const { error } = await db().functions.invoke("contact", {
        body: {
          name: request.name,
          email: request.email,
          topic: request.topic,
          message: request.message,
          locale: request.locale,
          elapsed_ms: Math.round(request.elapsedMs),
          website_url: request.honeypot,
          captcha_token: request.captchaToken,
        },
      });
      if (error) throw new FunctionError(await functionErrorCode(error, "send_failed"));
    },
  });
}
