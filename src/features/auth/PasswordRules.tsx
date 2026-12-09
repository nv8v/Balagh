import { Check, Circle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { limits } from "@/domain/limits";
import { cn } from "@/shared/lib/cn";

/** Mirrors passwordPolicySchema: ASCII letters and digits are what Supabase "letters_digits" counts. */
export function passwordRules(password: string) {
  return [
    { key: "passwordRuleLength", met: password.length >= limits.passwordMin },
    { key: "passwordRuleLetter", met: /[A-Za-z]/.test(password) },
    { key: "passwordRuleDigit", met: /[0-9]/.test(password) },
  ] as const;
}

/**
 * Field hint for a new password: the rules tick off one by one as they are met, and nothing turns red
 * while typing. Screen readers get the full sentence through the field's aria-describedby.
 */
export function PasswordRules({ password }: { password: string }) {
  const { t } = useTranslation();
  return (
    <>
      <span className="sr-only">{t("auth.passwordHint", { min: limits.passwordMin })}</span>
      <span aria-hidden className="flex flex-wrap gap-x-4 gap-y-1">
        {passwordRules(password).map((rule) => (
          <span key={rule.key} data-met={rule.met} className={cn("inline-flex items-center gap-1.5 transition-colors duration-150", rule.met && "text-success")}>
            {rule.met ? <Check key="met" className="size-4 animate-tick" strokeWidth={3} /> : <Circle key="unmet" className="size-4" />}
            {t(`auth.${rule.key}`, { min: limits.passwordMin })}
          </span>
        ))}
      </span>
    </>
  );
}
