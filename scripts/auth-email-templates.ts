/**
 * Writes the Supabase Auth email templates (supabase/templates/*.html) in the seven interface
 * languages. Supabase sends one template per email type, so each file picks the language from the
 * user metadata (`preferred_locale`, set at sign-up and kept in sync by AuthProvider) and falls back
 * to French. Run `npm run email-templates` after changing a text; the test suite fails while the
 * committed files are out of date.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { languages } from "../src/i18n/languages.ts";
import type { LocaleCode } from "../src/data/database.types.ts";

export const authEmailTypes = ["confirmation", "magic_link", "recovery", "email_change", "reauthentication", "invite"] as const;
export type AuthEmailType = (typeof authEmailTypes)[number];

interface EmailText {
  heading: string;
  body: string;
  /** Button text; absent for the reauthentication code. */
  action?: string;
  ignore: string;
}

interface LocaleTexts {
  emails: Record<AuthEmailType, EmailText>;
  footer: string;
  privacy: string;
  preferences: string;
}

/** Static, so written in French and Arabic: Supabase does not translate subjects per user. */
export const authEmailSubjects: Record<AuthEmailType, string> = {
  confirmation: "Balagh · Confirmez votre adresse · أكّد بريدك الإلكتروني",
  magic_link: "Balagh · Votre lien de connexion · رابط تسجيل الدخول",
  recovery: "Balagh · Nouveau mot de passe · كلمة مرور جديدة",
  email_change: "Balagh · Confirmez votre nouvelle adresse · أكّد بريدك الجديد",
  reauthentication: "Balagh · Votre code de confirmation · رمز التأكيد",
  invite: "Balagh · Invitation · دعوة",
};

export const authEmailTexts: Record<LocaleCode, LocaleTexts> = {
  fr: {
    emails: {
      confirmation: { heading: "Confirmez votre adresse email", body: "Bienvenue sur Balagh. Confirmez cette adresse pour terminer la création de votre compte.", action: "Confirmer mon adresse", ignore: "Si vous n'avez pas créé de compte Balagh, ignorez cet email." },
      magic_link: { heading: "Votre lien de connexion", body: "Utilisez ce lien pour vous connecter à Balagh. Il ne sert qu'une fois et expire dans une heure.", action: "Me connecter", ignore: "Si vous n'avez pas demandé à vous connecter, ignorez cet email : votre compte reste protégé." },
      recovery: { heading: "Choisissez un nouveau mot de passe", body: "Une réinitialisation du mot de passe de votre compte Balagh a été demandée. Ce lien expire dans une heure.", action: "Choisir un nouveau mot de passe", ignore: "Si ce n'était pas vous, ignorez cet email : votre mot de passe ne change pas." },
      email_change: { heading: "Confirmez votre nouvelle adresse", body: "Confirmez cette adresse pour l'utiliser avec votre compte Balagh.", action: "Confirmer le changement", ignore: "Si vous n'avez pas demandé ce changement, ignorez cet email et changez votre mot de passe." },
      reauthentication: { heading: "Votre code de confirmation", body: "Saisissez ce code dans Balagh pour confirmer que c'est bien vous. Il expire dans une heure.", ignore: "Si vous n'avez pas demandé de code, changez votre mot de passe." },
      invite: { heading: "Vous êtes invité sur Balagh", body: "Un administrateur vous invite à traiter les signalements des citoyens sur Balagh. Acceptez pour créer votre compte agent.", action: "Accepter l'invitation", ignore: "Si vous n'attendiez pas cette invitation, ignorez cet email." },
    },
    footer: "Message automatique concernant votre compte Balagh, pas une lettre d'information. Merci de ne pas y répondre.",
    privacy: "Confidentialité",
    preferences: "Préférences d'emails",
  },
  ar: {
    emails: {
      confirmation: { heading: "أكّد بريدك الإلكتروني", body: "مرحبًا بك في بلاغ. أكّد هذا العنوان لإتمام إنشاء حسابك.", action: "تأكيد عنواني", ignore: "إذا لم تُنشئ حسابًا على بلاغ، تجاهل هذه الرسالة." },
      magic_link: { heading: "رابط تسجيل الدخول", body: "استعمل هذا الرابط لتسجيل الدخول إلى بلاغ. يصلح مرة واحدة وتنتهي صلاحيته بعد ساعة.", action: "تسجيل الدخول", ignore: "إذا لم تطلب تسجيل الدخول، تجاهل هذه الرسالة؛ حسابك يبقى محميًا." },
      recovery: { heading: "اختر كلمة مرور جديدة", body: "طُلبت إعادة تعيين كلمة مرور حسابك على بلاغ. تنتهي صلاحية هذا الرابط بعد ساعة.", action: "اختيار كلمة مرور جديدة", ignore: "إذا لم تكن أنت، تجاهل هذه الرسالة؛ لن تتغير كلمة مرورك." },
      email_change: { heading: "أكّد بريدك الجديد", body: "أكّد هذا العنوان لاستعماله مع حسابك على بلاغ.", action: "تأكيد التغيير", ignore: "إذا لم تطلب هذا التغيير، تجاهل هذه الرسالة وغيّر كلمة مرورك." },
      reauthentication: { heading: "رمز التأكيد", body: "أدخل هذا الرمز في بلاغ لتأكيد هويتك. تنتهي صلاحيته بعد ساعة.", ignore: "إذا لم تطلب رمزًا، غيّر كلمة مرورك." },
      invite: { heading: "دعوة إلى بلاغ", body: "يدعوك أحد المسؤولين لمعالجة بلاغات المواطنين على بلاغ. اقبل الدعوة لإنشاء حسابك كموظف.", action: "قبول الدعوة", ignore: "إذا لم تكن تنتظر هذه الدعوة، تجاهل هذه الرسالة." },
    },
    footer: "رسالة تلقائية تخص حسابك على بلاغ، وليست نشرة إخبارية. يرجى عدم الرد عليها.",
    privacy: "الخصوصية",
    preferences: "تفضيلات الرسائل",
  },
  ary: {
    emails: {
      confirmation: { heading: "أكّد الإيمايل ديالك", body: "مرحبا بيك فبلاغ. أكّد هاد العنوان باش تكمّل الحساب ديالك.", action: "أكّد العنوان ديالي", ignore: "إلا ما درتيش حساب فبلاغ، ما تدّيش على هاد الإيمايل." },
      magic_link: { heading: "اللينك باش تدخل", body: "خدم بهاد اللينك باش تدخل لبلاغ. كيخدم مرة وحدة وكيسالي من بعد ساعة.", action: "دخل", ignore: "إلا ما طلبتيش تدخل، ما تدّيش على هاد الإيمايل؛ الحساب ديالك محمي." },
      recovery: { heading: "ختار كلمة سر جديدة", body: "شي حد طلب يبدل كلمة السر ديال الحساب ديالك فبلاغ. هاد اللينك كيسالي من بعد ساعة.", action: "ختار كلمة سر جديدة", ignore: "إلا ماشي نتا، ما تدّيش على هاد الإيمايل؛ كلمة السر ديالك ما غاتتبدلش." },
      email_change: { heading: "أكّد الإيمايل الجديد ديالك", body: "أكّد هاد العنوان باش تخدم بيه فالحساب ديالك فبلاغ.", action: "أكّد التبديل", ignore: "إلا ما طلبتيش هاد التبديل، ما تدّيش على هاد الإيمايل وبدل كلمة السر ديالك." },
      reauthentication: { heading: "الكود ديال التأكيد", body: "دخل هاد الكود فبلاغ باش تأكد بلي راك نتا. كيسالي من بعد ساعة.", ignore: "إلا ما طلبتيش شي كود، بدل كلمة السر ديالك." },
      invite: { heading: "عندك دعوة لبلاغ", body: "واحد المسؤول عرض عليك تعالج البلاغات ديال المواطنين فبلاغ. قبل الدعوة باش تدير الحساب ديالك كموظف.", action: "قبل الدعوة", ignore: "إلا ما كنتيش كتسنى هاد الدعوة، ما تدّيش على هاد الإيمايل." },
    },
    footer: "ميساج أوتوماتيكي على الحساب ديالك فبلاغ، ماشي نشرة. عافاك ما تجاوبش عليه.",
    privacy: "الخصوصية ديالك",
    preferences: "الاختيارات ديال الإيمايلات",
  },
  zgh: {
    emails: {
      confirmation: { heading: "ⵙⵖⵓⴷⵓ ⵜⴰⵏⵙⴰ ⵏⵏⴽ ⵏ ⵉⵎⴰⵢⵍ", body: "ⴰⵏⵙⵓⴼ ⵙ ⵢⵉⴽ ⴳ ⴱⵍⴰⵖ. ⵙⵖⵓⴷⵓ ⵜⴰⵏⵙⴰ ⴰⴷ ⵃⵎⴰ ⴰⴷ ⵜⵙⵎⴷⴷ ⴰⵎⵉⴹⴰⵏ ⵏⵏⴽ.", action: "ⵙⵖⵓⴷⵓ ⵜⴰⵏⵙⴰ ⵉⵏⵓ", ignore: "ⵎⴽ ⵓⵔ ⵜⵙⴽⵔⴷ ⴰⵎⵉⴹⴰⵏ ⴳ ⴱⵍⴰⵖ, ⵙⵙⵓⵔⴼ ⵜⵓⵣⵉⵏⵜ ⴰⴷ." },
      magic_link: { heading: "ⴰⵙⵖⵓⵏ ⵏ ⵓⴽⵛⵛⵓⵎ", body: "ⵙⵎⵔⵙ ⴰⵙⵖⵓⵏ ⴰⴷ ⵃⵎⴰ ⴰⴷ ⵜⴽⵛⵎⴷ ⵖⵔ ⴱⵍⴰⵖ. ⵉⵜⵜⵡⴰⵙⵎⵔⴰⵙ ⵢⴰⵜ ⵜⵉⴽⴽⵍⵜ ⴷ ⵉⵜⵜⵎⵎⵜ ⴷⴼⴼⵉⵔ ⵢⴰⵜ ⵜⵙⵔⴰⴳⵜ.", action: "ⴽⵛⵎ", ignore: "ⵎⴽ ⵓⵔ ⵜⵙⵓⵜⵔⴷ ⴰⴷ ⵜⴽⵛⵎⴷ, ⵙⵙⵓⵔⴼ ⵜⵓⵣⵉⵏⵜ ⴰⴷ; ⴰⵎⵉⴹⴰⵏ ⵏⵏⴽ ⵉⵃⵟⵟⵓ." },
      recovery: { heading: "ⴼⵔⵏ ⴰⵡⴰⵍ ⵏ ⵓⵣⵔⴰⵢ ⴰⵎⴰⵢⵏⵓ", body: "ⵉⵜⵜⵓⵙⵓⵜⵔ ⵓⵙⵏⴼⵍ ⵏ ⵓⵡⴰⵍ ⵏ ⵓⵣⵔⴰⵢ ⵏ ⵓⵎⵉⴹⴰⵏ ⵏⵏⴽ ⴳ ⴱⵍⴰⵖ. ⴰⵙⵖⵓⵏ ⴰⴷ ⵉⵜⵜⵎⵎⵜ ⴷⴼⴼⵉⵔ ⵢⴰⵜ ⵜⵙⵔⴰⴳⵜ.", action: "ⴼⵔⵏ ⴰⵡⴰⵍ ⵏ ⵓⵣⵔⴰⵢ ⴰⵎⴰⵢⵏⵓ", ignore: "ⵎⴽ ⵓⵔ ⵜⴳⵉⴷ ⵛⴽ, ⵙⵙⵓⵔⴼ ⵜⵓⵣⵉⵏⵜ ⴰⴷ; ⴰⵡⴰⵍ ⵏ ⵓⵣⵔⴰⵢ ⵏⵏⴽ ⵓⵔ ⵉⵜⵜⴱⴷⴷⴰⵍ." },
      email_change: { heading: "ⵙⵖⵓⴷⵓ ⵜⴰⵏⵙⴰ ⵏⵏⴽ ⵜⴰⵎⴰⵢⵏⵓⵜ", body: "ⵙⵖⵓⴷⵓ ⵜⴰⵏⵙⴰ ⴰⴷ ⵃⵎⴰ ⴰⴷ ⵜⵙⵎⵔⵙⴷ ⴳ ⵓⵎⵉⴹⴰⵏ ⵏⵏⴽ ⴳ ⴱⵍⴰⵖ.", action: "ⵙⵖⵓⴷⵓ ⴰⴱⴷⴷⵍ", ignore: "ⵎⴽ ⵓⵔ ⵜⵙⵓⵜⵔⴷ ⴰⴱⴷⴷⵍ ⴰⴷ, ⵙⵙⵓⵔⴼ ⵜⵓⵣⵉⵏⵜ ⴰⴷ ⵜⴱⴷⴷⵍⴷ ⴰⵡⴰⵍ ⵏ ⵓⵣⵔⴰⵢ ⵏⵏⴽ." },
      reauthentication: { heading: "ⵜⴰⵏⴳⵍⴰ ⵏ ⵓⵙⵖⵓⴷⵓ", body: "ⵙⴽⵛⵎ ⵜⴰⵏⴳⵍⴰ ⴰⴷ ⴳ ⴱⵍⴰⵖ ⵃⵎⴰ ⴰⴷ ⵜⵙⵖⵓⴷⵓⴷ ⵉⵙ ⴷ ⵛⴽ. ⵜⵜⵎⵎⵜ ⴷⴼⴼⵉⵔ ⵢⴰⵜ ⵜⵙⵔⴰⴳⵜ.", ignore: "ⵎⴽ ⵓⵔ ⵜⵙⵓⵜⵔⴷ ⵜⴰⵏⴳⵍⴰ, ⴱⴷⴷⵍ ⴰⵡⴰⵍ ⵏ ⵓⵣⵔⴰⵢ ⵏⵏⴽ." },
      invite: { heading: "ⵜⵍⴰ ⵖⵓⵔⴽ ⵜⵖⵓⵔⵉ ⵖⵔ ⴱⵍⴰⵖ", body: "ⵢⴰⵏ ⵓⵎⵙⵡⵓⴷⵓ ⵉⵖⵔⴰ ⴰⴽ ⴰⴷ ⵜⵙⵏⴼⵍⴷ ⵉⵏⵖⵎⵉⵙⵏ ⵏ ⵉⵖⵔⵎⴰⵏⵏ ⴳ ⴱⵍⴰⵖ. ⵇⴱⵍ ⵜⵖⵓⵔⵉ ⵃⵎⴰ ⴰⴷ ⵜⵙⴽⵔⴷ ⴰⵎⵉⴹⴰⵏ ⵏⵏⴽ ⵏ ⵓⵎⵙⵡⵓⵔⵉ.", action: "ⵇⴱⵍ ⵜⵖⵓⵔⵉ", ignore: "ⵎⴽ ⵓⵔ ⵜⵔⴰⵊⵓⴷ ⵜⵖⵓⵔⵉ ⴰⴷ, ⵙⵙⵓⵔⴼ ⵜⵓⵣⵉⵏⵜ ⴰⴷ." },
    },
    footer: "ⵜⵓⵣⵉⵏⵜ ⵜⴰⵡⵓⵔⵎⴰⵏⵜ ⵅⴼ ⵓⵎⵉⴹⴰⵏ ⵏⵏⴽ ⴳ ⴱⵍⴰⵖ, ⵓⵔ ⵜⴳⵉ ⵜⴰⴱⵔⴰⵜ ⵏ ⵉⵙⴰⵍⵏ. ⵓⵔ ⵜⵔⴰⵔ ⴼⵍⵍⴰⵙ.",
    privacy: "ⵜⵓⴷⵔⵉⵜ ⵜⵓⵙⵍⵉⴳⵜ",
    preferences: "ⵉⵙⵏⵢⴰⵜⵏ ⵏ ⵜⵉⵣⵉⵏⵉⵏ",
  },
  en: {
    emails: {
      confirmation: { heading: "Confirm your email address", body: "Welcome to Balagh. Confirm this address to finish creating your account.", action: "Confirm my address", ignore: "If you did not create a Balagh account, you can ignore this email." },
      magic_link: { heading: "Your sign-in link", body: "Use this link to sign in to Balagh. It works once and expires in one hour.", action: "Sign in", ignore: "If you did not ask to sign in, ignore this email; your account stays safe." },
      recovery: { heading: "Choose a new password", body: "Someone asked to reset the password of your Balagh account. This link expires in one hour.", action: "Choose a new password", ignore: "If it was not you, ignore this email; your password does not change." },
      email_change: { heading: "Confirm your new email address", body: "Confirm this address to use it with your Balagh account.", action: "Confirm the change", ignore: "If you did not ask for this change, ignore this email and change your password." },
      reauthentication: { heading: "Your confirmation code", body: "Enter this code in Balagh to confirm it is you. It expires in one hour.", ignore: "If you did not ask for a code, change your password." },
      invite: { heading: "You are invited to Balagh", body: "An administrator invited you to handle citizen reports on Balagh. Accept to create your staff account.", action: "Accept the invitation", ignore: "If you were not expecting this invitation, ignore this email." },
    },
    footer: "An automatic message about your Balagh account, not a newsletter. Please do not reply.",
    privacy: "Privacy",
    preferences: "Email preferences",
  },
  es: {
    emails: {
      confirmation: { heading: "Confirma tu dirección de correo", body: "Te damos la bienvenida a Balagh. Confirma esta dirección para terminar de crear tu cuenta.", action: "Confirmar mi dirección", ignore: "Si no creaste una cuenta en Balagh, ignora este correo." },
      magic_link: { heading: "Tu enlace para entrar", body: "Usa este enlace para entrar en Balagh. Sirve una sola vez y caduca en una hora.", action: "Entrar", ignore: "Si no pediste entrar, ignora este correo; tu cuenta sigue protegida." },
      recovery: { heading: "Elige una contraseña nueva", body: "Se pidió restablecer la contraseña de tu cuenta de Balagh. Este enlace caduca en una hora.", action: "Elegir una contraseña nueva", ignore: "Si no fuiste tú, ignora este correo; tu contraseña no cambia." },
      email_change: { heading: "Confirma tu nueva dirección", body: "Confirma esta dirección para usarla con tu cuenta de Balagh.", action: "Confirmar el cambio", ignore: "Si no pediste este cambio, ignora este correo y cambia tu contraseña." },
      reauthentication: { heading: "Tu código de confirmación", body: "Introduce este código en Balagh para confirmar que eres tú. Caduca en una hora.", ignore: "Si no pediste un código, cambia tu contraseña." },
      invite: { heading: "Te invitan a Balagh", body: "Un administrador te invita a gestionar los avisos de la ciudadanía en Balagh. Acepta para crear tu cuenta de personal.", action: "Aceptar la invitación", ignore: "Si no esperabas esta invitación, ignora este correo." },
    },
    footer: "Mensaje automático sobre tu cuenta de Balagh, no es un boletín. No respondas a este mensaje.",
    privacy: "Privacidad",
    preferences: "Preferencias de correo",
  },
  de: {
    emails: {
      confirmation: { heading: "Bestätigen Sie Ihre E-Mail-Adresse", body: "Willkommen bei Balagh. Bestätigen Sie diese Adresse, um Ihr Konto fertig einzurichten.", action: "Adresse bestätigen", ignore: "Wenn Sie kein Balagh-Konto erstellt haben, ignorieren Sie diese E-Mail." },
      magic_link: { heading: "Ihr Anmeldelink", body: "Melden Sie sich mit diesem Link bei Balagh an. Er gilt einmal und läuft nach einer Stunde ab.", action: "Anmelden", ignore: "Wenn Sie keine Anmeldung angefordert haben, ignorieren Sie diese E-Mail; Ihr Konto bleibt geschützt." },
      recovery: { heading: "Neues Passwort wählen", body: "Für Ihr Balagh-Konto wurde ein neues Passwort angefordert. Dieser Link läuft nach einer Stunde ab.", action: "Neues Passwort wählen", ignore: "Wenn Sie das nicht waren, ignorieren Sie diese E-Mail; Ihr Passwort bleibt unverändert." },
      email_change: { heading: "Neue E-Mail-Adresse bestätigen", body: "Bestätigen Sie diese Adresse, um sie für Ihr Balagh-Konto zu verwenden.", action: "Änderung bestätigen", ignore: "Wenn Sie diese Änderung nicht angefordert haben, ignorieren Sie diese E-Mail und ändern Sie Ihr Passwort." },
      reauthentication: { heading: "Ihr Bestätigungscode", body: "Geben Sie diesen Code in Balagh ein, um zu bestätigen, dass Sie es sind. Er läuft nach einer Stunde ab.", ignore: "Wenn Sie keinen Code angefordert haben, ändern Sie Ihr Passwort." },
      invite: { heading: "Einladung zu Balagh", body: "Eine Administratorin oder ein Administrator lädt Sie ein, Bürgermeldungen in Balagh zu bearbeiten. Nehmen Sie an, um Ihr Mitarbeiterkonto zu erstellen.", action: "Einladung annehmen", ignore: "Wenn Sie diese Einladung nicht erwartet haben, ignorieren Sie diese E-Mail." },
    },
    footer: "Automatische Nachricht zu Ihrem Balagh-Konto, kein Newsletter. Bitte antworten Sie nicht darauf.",
    privacy: "Datenschutz",
    preferences: "E-Mail-Einstellungen",
  },
};

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function localeBlock(type: AuthEmailType, code: LocaleCode): string {
  const language = languages.find((candidate) => candidate.code === code)!;
  const texts = authEmailTexts[code];
  const email = texts.emails[type];
  const lang = `lang=${language.htmlLang}`;
  const action = email.action
    ? `<p style="margin:0 0 16px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#0b5d4b;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px">${escapeHtml(email.action)}</a></p>`
    : `<p style="margin:0 0 16px;font-size:28px;letter-spacing:6px;font-weight:700" dir="ltr">{{ .Token }}</p>`;
  return `<!doctype html>
<html lang="${language.htmlLang}" dir="${language.dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(email.heading)}</title></head>
<body style="margin:0;padding:24px;background:#f6f6f4;color:#1c1c1a;font-family:system-ui,'Segoe UI','Noto Sans Tifinagh',Tahoma,Arial,sans-serif;font-size:16px;line-height:1.5">
<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:24px">
<h1 style="margin:0 0 16px;font-size:22px">${escapeHtml(email.heading)}</h1>
<p style="margin:0 0 16px">${escapeHtml(email.body)}</p>
${action}
<p style="margin:0 0 16px;color:#55554f">${escapeHtml(email.ignore)}</p>
<hr style="border:none;border-top:1px solid #e2e2dc;margin:24px 0">
<p style="margin:0 0 8px;font-size:14px;color:#55554f">${escapeHtml(texts.footer)}</p>
<p style="margin:0;font-size:14px"><a href="{{ .SiteURL }}privacy?${lang}" style="color:#0b5d4b">${escapeHtml(texts.privacy)}</a> · <a href="{{ .SiteURL }}settings?${lang}#notifications" style="color:#0b5d4b">${escapeHtml(texts.preferences)}</a></p>
</div>
</body>
</html>`;
}

/** One Go template per email type; `printf "%v"` keeps a missing preference from failing `eq`. */
export function buildAuthEmailTemplate(type: AuthEmailType): string {
  const others = languages.filter((language) => language.code !== "fr");
  const branches = others.map(
    (language, index) => `{{ ${index === 0 ? "if" : "else if"} eq $locale "${language.code}" }}\n${localeBlock(type, language.code)}`,
  );
  return [
    `{{ $locale := printf "%v" .Data.preferred_locale }}`,
    ...branches,
    `{{ else }}\n${localeBlock(type, "fr")}`,
    `{{ end }}`,
    ``,
  ].join("\n");
}

export const templatesDir = join(process.cwd(), "supabase/templates");

const invokedDirectly = process.argv[1] && relative(process.cwd(), process.argv[1]).replace(/\\/g, "/").endsWith("scripts/auth-email-templates.ts");
if (invokedDirectly) {
  mkdirSync(templatesDir, { recursive: true });
  for (const type of authEmailTypes) writeFileSync(join(templatesDir, `${type}.html`), buildAuthEmailTemplate(type));
  console.log(`auth email templates written: ${authEmailTypes.length} types × ${languages.length} languages.`);
}
