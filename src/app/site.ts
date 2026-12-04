/** Public project links shown in the footer and on the contact page. */
export const site = {
  repoUrl: "https://github.com/nv8v/Balagh",
  issuesUrl: "https://github.com/nv8v/Balagh/issues",
  /** Date shown as "last updated" on the privacy and terms pages. */
  legalUpdated: "2026-12-04",
} as const;

/** Moroccan emergency numbers listed on the contact page. */
export const emergencyNumbers = [
  { labelKey: "contact.police", number: "19" },
  { labelKey: "contact.civilProtection", number: "15" },
  { labelKey: "contact.gendarmerie", number: "177" },
] as const;
