/** Input limits shared by the UI and mirrored by database CHECK constraints (see tests/domain/limits.test.ts). */
export const limits = {
  descriptionMin: 15,
  descriptionMax: 1000,
  addressMax: 200,
  rejectionReasonMin: 5,
  rejectionReasonMax: 500,
  noteMax: 1000,
  displayNameMax: 80,
  photosMax: 5,
  /** Largest file accepted from the device before compression. */
  photoInputMaxBytes: 15 * 1024 * 1024,
  /** Largest file stored after compression (bucket limit). */
  photoStoredMaxBytes: 5 * 1024 * 1024,
  photoMaxDimension: 1600,
  /** New passwords; mirrors minimum_password_length / password_requirements in supabase/config.toml. */
  passwordMin: 10,
  passwordMaxBytes: 72,
} as const;

export const acceptedPhotoTypes = ["image/jpeg", "image/png", "image/webp"] as const;
