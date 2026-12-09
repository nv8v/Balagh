import type { LegalContent } from "./types";

const content: LegalContent = {
  draftNotice:
    "Draft awaiting review by a qualified lawyer. This text describes how Balagh actually works but is not yet legally final.",
  contentsLabel: "Contents",
  privacy: {
    title: "Privacy policy",
    intro:
      "Balagh collects only what is needed to handle your reports. Nothing that identifies you is shown in public. This page explains, in plain language, what data is processed, why, for how long and what your rights are.",
    sections: [
      {
        id: "controller",
        title: "Who is responsible",
        paragraphs: [
          "The data controller is the administration that operates Balagh: [name and address of the administration — to be completed]. For any question about your data, write to [data-protection contact address — to be completed].",
          "Processing is governed by Moroccan Law 09-08 on the protection of individuals with regard to the processing of personal data, under the supervision of the CNDP. CNDP declaration or authorisation number: [to be completed].",
        ],
      },
      {
        id: "collect",
        title: "What we collect",
        paragraphs: ["We process only:"],
        items: [
          "your email address and, if you wish, the name you give when you sign up;",
          "your preferred language and whether you want status emails;",
          "the content of your reports: category, description, optional address, location and photos;",
          "technical and security logs (IP address, browser, date) to protect the service.",
        ],
      },
      {
        id: "purposes",
        title: "Why we use it",
        paragraphs: [
          "Your data is used to pass the problem to the responsible city service, to tell you how it is progressing, to prevent duplicates and abuse, and to keep the service secure. It is never sold or used for advertising.",
          "Proposed legal basis: performance of a task in the public interest for handling reports, your consent for optional items (name, photos, GPS position) and legitimate interest for security. These bases must be confirmed by a lawyer.",
        ],
      },
      {
        id: "public",
        title: "What is public",
        paragraphs: [
          "The public map shows the report's reference, category, status, arrondissement, date, photos and a deliberately approximate location (offset by 15 to 35 metres).",
          "Your name, email address, the description and the address you typed are never public. Reports that were rejected or hidden by staff do not appear on the map.",
        ],
      },
      {
        id: "photos-location",
        title: "Photos and location",
        paragraphs: [
          "Photos are taken with your phone's camera. Before upload they are resized and their metadata (EXIF, including GPS position and device model) is removed. Avoid photographing faces or number plates.",
          "Your position is requested only when you tap \u201cUse my position\u201d. It is used only to place the pin for that report; you can move it or place it by hand. The exact location is visible only to the staff handling the report.",
        ],
      },
      {
        id: "staff-access",
        title: "Who sees your details",
        paragraphs: [
          "Agents see only the reports of their department and, for those, the name on the reporter's account. Administrators can see every report and the list of accounts (including email addresses) to manage access.",
          "Staff access is protected by two-step verification and every sensitive action is recorded in an audit log.",
        ],
      },
      {
        id: "publication",
        title: "Publication rules for staff",
        paragraphs: [
          "Staff may publish a report's status and notes addressed to the reporter. Notes marked \u201cinternal\u201d are visible to staff only.",
          "A report is hidden from the public map when its photo or text shows an identifiable person, a number plate, the inside of a home, personal data, offensive content or a security-sensitive site, or when the reporter asks for it.",
          "The decision belongs to the agent of the responsible department or to an administrator. If they disagree, an administrator decides. A rejected report is never published.",
        ],
      },
      {
        id: "emails",
        title: "Emails",
        paragraphs: [
          "We send the emails your account needs (confirmation, sign-in link, password reset) and, if you agree, an email each time one of your reports changes status. These emails never contain the exact location or internal notes.",
          "You can turn status emails off in Settings or with the unsubscribe link in every email.",
        ],
      },
      {
        id: "storage",
        title: "Storage in your browser",
        paragraphs: ["Balagh uses no advertising cookies and no audience measurement. It stores only the following in your browser:"],
        items: [
          "balagh.theme: your appearance choice (Aïn Diab Light or Dark);",
          "balagh.lang: the language you chose;",
          "balagh.help.report: that you closed the help card on the report form;",
          "balagh.intro (for the session only): that you have seen the welcome animation;",
          "sb-…-auth-token: your Supabase sign-in session, removed when you sign out.",
          "If the Cloudflare Turnstile anti-bot check is enabled, Cloudflare may store technical data needed for that check.",
        ],
      },
      {
        id: "processors",
        title: "Service providers and transfers",
        paragraphs: [
          "Balagh relies on technical providers: Supabase (database, sign-in, photo storage), the website host, an email delivery service and, if enabled, an error-tracking tool configured to receive no personal data.",
          "Some of these providers are located outside Morocco. These transfers are subject to CNDP authorisation and to contractual confidentiality commitments.",
        ],
      },
      {
        id: "security",
        title: "Security and retention",
        paragraphs: [
          "Connections are encrypted (HTTPS), photos are kept in private storage and every account can reach only what concerns it. Retention periods are listed in the table below.",
        ],
      },
      {
        id: "rights",
        title: "Your rights",
        paragraphs: [
          "Under Law 09-08 you have the right to access, correct and object. In Settings you can download your data (a JSON file) and delete your account.",
          "When you delete your account, your public reports stay visible in the public interest, but the link to you is removed permanently. You can also contact the CNDP (www.cndp.ma).",
        ],
      },
      {
        id: "changes",
        title: "Changes",
        paragraphs: [
          "We will update this page if the service changes. The date of the last update is shown at the top. Any significant change will be announced in the app.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms of use",
    intro: "By using Balagh you agree to these simple rules, which keep the service useful for everyone.",
    sections: [
      {
        id: "purpose",
        title: "What the service is for",
        paragraphs: [
          "Balagh lets residents report problems in Casablanca's public spaces and follow how they are handled. It is not an emergency service: if someone is in danger, call 19 (police), 15 (civil protection) or 177 (Royal Gendarmerie).",
        ],
      },
      {
        id: "account",
        title: "Your account",
        paragraphs: [
          "Use a valid email address and keep your password secret. You are responsible for reports sent from your account. One account per person.",
        ],
      },
      {
        id: "content",
        title: "Acceptable reports",
        paragraphs: ["Describe real problems accurately. Do not send:"],
        items: [
          "personal data (names, phone numbers, number plates) in the description;",
          "photos of identifiable people or of the inside of a home;",
          "insults, threats, discriminatory or advertising content;",
          "false reports or repeated reports of the same problem.",
        ],
      },
      {
        id: "privacy",
        title: "Privacy",
        paragraphs: [
          "Your name is never public. How your data is processed is described in the privacy policy, which is part of these terms.",
        ],
      },
      {
        id: "moderation",
        title: "Moderation",
        paragraphs: [
          "City staff can reject a report with a reason, hide it from the public map or suspend an account that breaks these rules. Rejection is final.",
        ],
      },
      {
        id: "licence",
        title: "Use of your content",
        paragraphs: [
          "By sending a report you allow the administration to use and publish its category, status, photos and approximate location as part of the public service. You confirm that you have the right to share these photos.",
        ],
      },
      {
        id: "availability",
        title: "Availability",
        paragraphs: [
          "The service is provided as is. Handling times depend on the responsible departments and are not guaranteed. We may interrupt the service for maintenance.",
        ],
      },
      {
        id: "closing",
        title: "Closing your account",
        paragraphs: [
          "You can delete your account at any time in Settings. Your public reports stay visible without any link to you.",
        ],
      },
      {
        id: "law",
        title: "Applicable law",
        paragraphs: ["These terms are governed by Moroccan law. Competent court: [to be confirmed by a lawyer]."],
      },
    ],
  },
  retention: {
    title: "Retention periods",
    intro: "Proposed periods, to be approved by the administration and a lawyer.",
    columns: { data: "Data", period: "Kept for", note: "What happens next" },
    rows: [
      { id: "account", data: "Account (email, name, language)", period: "Until the account is deleted", note: "Deleted permanently; public reports stay without a link to you." },
      { id: "reports", data: "Reports", period: "Kept as a public-service record", note: "The link to the reporter is removed if the account is deleted." },
      { id: "photos", data: "Photos", period: "Same as the report", note: "Photos not attached to a report are removed automatically." },
      { id: "history", data: "History and notes", period: "Same as the report", note: "The staff member's name is removed if their account is deleted." },
      { id: "emails", data: "Status email records", period: "90 days", note: "Deleted; they only prevent repeated emails." },
      { id: "contact", data: "Contact form messages", period: "12 months in the mailbox", note: "Not stored by Balagh; only an anonymous fingerprint limits sending (24 hours)." },
      { id: "security", data: "Security logs", period: "400 days (at least 90)", note: "Deleted automatically." },
      { id: "browser", data: "Browser storage", period: "Until you clear it", note: "The session is removed when you sign out." },
    ],
  },
};

export default content;
