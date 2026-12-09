import { z } from "zod";

/** Mirrors supabase/functions/_shared/contact.ts; tests/domain/contact.test.ts keeps both in step. */
export const contactTopics = ["question", "privacy", "accessibility", "partnership", "other"] as const;
export type ContactTopic = (typeof contactTopics)[number];

export const contactLimits = { nameMax: 80, emailMax: 254, messageMin: 20, messageMax: 2000, minFillMs: 3000 } as const;

/** Error messages are i18n keys under `validation.*`, translated at render time. */
export const contactSchema = z.object({
  name: z.string().trim().max(contactLimits.nameMax, "validation.displayNameTooLong"),
  email: z.email("validation.emailInvalid").max(contactLimits.emailMax, "validation.emailInvalid"),
  topic: z.enum(contactTopics),
  message: z
    .string()
    .trim()
    .min(contactLimits.messageMin, "validation.messageTooShort")
    .max(contactLimits.messageMax, "validation.messageTooLong"),
});

export type ContactFormValues = z.input<typeof contactSchema>;
