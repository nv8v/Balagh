import { z } from "zod";
import { isWithinBounds, type Bounds } from "./geo";
import { limits } from "./limits";

/** Error messages are i18n keys under `validation.*`, translated at render time. */
export function createReportSchema(bounds: Bounds | null) {
  return z.object({
    categoryId: z.string().min(1, "validation.categoryRequired"),
    description: z
      .string()
      .trim()
      .min(limits.descriptionMin, "validation.descriptionTooShort")
      .max(limits.descriptionMax, "validation.descriptionTooLong"),
    arrondissementId: z.string().min(1, "validation.arrondissementRequired"),
    neighborhoodId: z.string().optional(),
    address: z.string().trim().max(limits.addressMax, "validation.addressTooLong").optional(),
    location: z
      .object({ lat: z.number(), lng: z.number() }, { error: "validation.locationRequired" })
      .nullable()
      .refine((value) => value !== null, "validation.locationRequired")
      .refine((value) => !value || !bounds || isWithinBounds(value, bounds), "validation.locationOutOfBounds"),
    photoCount: z.number().int().min(0).max(limits.photosMax, "validation.tooManyPhotos"),
  });
}

export type ReportFormValues = z.input<ReturnType<typeof createReportSchema>>;

export const rejectionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(limits.rejectionReasonMin, "validation.rejectionReasonRequired")
    .max(limits.rejectionReasonMax, "validation.rejectionReasonTooLong"),
});

export const noteSchema = z.string().trim().max(limits.noteMax, "validation.noteTooLong");

export const signInSchema = z.object({
  email: z.email("validation.emailInvalid"),
  password: z.string().min(limits.passwordMin, "validation.passwordTooShort"),
});

export const magicLinkSchema = z.object({ email: z.email("validation.emailInvalid") });

/** Same rules as sign-up, plus the 72-byte bcrypt ceiling enforced by Supabase Auth. */
export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(limits.passwordMin, "validation.passwordTooShort")
      .refine((value) => new TextEncoder().encode(value).length <= limits.passwordMaxBytes, "validation.passwordTooLong")
      .refine((value) => value.trim().length > 0, "validation.passwordBlank"),
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "validation.passwordMismatch" });

export const signUpSchema = signInSchema.extend({
  displayName: z.string().trim().max(limits.displayNameMax, "validation.displayNameTooLong").optional(),
});
