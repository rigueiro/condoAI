"use client";

import React, {
  ChangeEvent,
  FormEvent,
  useEffect,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  AuthAlert,
  AuthCardHeader,
  AuthEmailField,
  AuthPasswordField,
  AuthShell,
  AuthSubmitButton,
  AuthTextLink,
} from "@/components/auth";
import Icon from "@/components/icon";
import { apiFetch } from "@/lib/api/client";
import {
  isSignupIntent,
  type SignupIntent,
} from "@/lib/auth/signup-intent";
import {
  MIN_PASSWORD_LENGTH,
  isValidEmail,
  resolveAuthErrorMessage,
  useAuth,
  useAuthHrefs,
} from "@/lib/auth";

type Errors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  intent?: string;
  general?: string;
};

type InvitePreview = {
  role: string;
  condominiumId: string;
  condominiumName: string;
  hostEmail: string;
};

const SIGNUP_ERROR_KEYS = [
  "emailAlreadyRegistered",
  "signupFailed",
  "passwordTooShort",
  "inviteRequired",
] as const;

function Signup() {
  const t = useTranslations("signup");
  const tAuth = useTranslations("auth");
  const router = useRouter();
  const { signup } = useAuth();
  const hrefs = useAuthHrefs();

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [intent, setIntent] = useState<SignupIntent>("professional");
  const [intentTouched, setIntentTouched] = useState(false);
  const [invites, setInvites] = useState<InvitePreview[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasInvites = invites.length > 0;
  const previewEmail = formData.email.trim();
  const previewEmailValid = isValidEmail(previewEmail);

  if (!previewEmailValid) {
    if (invites.length > 0) setInvites([]);
    if (!intentTouched && intent !== "professional") setIntent("professional");
  }

  useEffect(() => {
    if (!previewEmailValid) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const data = await apiFetch<{ invites: InvitePreview[] }>(
            `/api/auth/signup-preview?email=${encodeURIComponent(previewEmail)}`,
          );
          if (cancelled) return;
          setInvites(data.invites);
          if (!intentTouched) {
            setIntent(data.invites.length > 0 ? "portal" : "professional");
          }
        } catch {
          if (!cancelled) setInvites([]);
        }
      })();
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [previewEmail, previewEmailValid, intentTouched]);

  const clearFieldError = (name: string) => {
    if (errors[name as keyof Errors]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    clearFieldError(name);
  };

  const validateForm = () => {
    const next: Errors = {};

    if (!formData.name.trim()) {
      next.name = t("nameRequired");
    }

    if (!formData.email.trim()) {
      next.email = t("emailRequired");
    } else if (!isValidEmail(formData.email)) {
      next.email = t("emailInvalid");
    }

    if (!formData.password.trim()) {
      next.password = t("passwordRequired");
    } else if (formData.password.length < MIN_PASSWORD_LENGTH) {
      next.password = t("passwordMinLength", { min: MIN_PASSWORD_LENGTH });
    }

    if (!formData.confirmPassword.trim()) {
      next.confirmPassword = t("confirmRequired");
    } else if (formData.password !== formData.confirmPassword) {
      next.confirmPassword = t("noMatch");
    }

    if (!isSignupIntent(intent)) {
      next.intent = t("intentRequired");
    } else if (intent === "portal" && !hasInvites) {
      next.intent = t("intentPortalNeedsInvite");
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const result = await signup(
        formData.name,
        formData.email,
        formData.password,
        { intent },
      );
      router.push(result.redirectTo);
    } catch (error) {
      const messageKey =
        error instanceof Error ? error.message : "signupFailed";
      setErrors({
        general: resolveAuthErrorMessage(
          messageKey,
          tAuth,
          "signupFailed",
          SIGNUP_ERROR_KEYS,
        ),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell
      footer={
        <div className="text-center mt-8 space-y-2">
          <p className="text-sm text-text-secondary">
            {t("haveAccount")}{" "}
            <AuthTextLink href={hrefs.login}>{t("signInLink")}</AuthTextLink>
          </p>
          <p className="text-sm text-text-secondary">
            {t("footer", { year: new Date().getFullYear() })}
          </p>
        </div>
      }
    >
      <AuthCardHeader
        icon="UserPlus"
        title={t("brand")}
        subtitle={t("creatingAccount")}
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        {errors.general && <AuthAlert>{errors.general}</AuthAlert>}

        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-text-primary mb-2"
          >
            {t("nameLabel")}
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Icon name="User" size={20} color="var(--color-secondary)" />
            </div>
            <input
              type="text"
              id="name"
              name="name"
              value={formData.name}
              onChange={handleInputChange}
              disabled={isSubmitting}
              autoComplete="name"
              placeholder={t("namePlaceholder")}
              className={`w-full pl-10 pr-4 py-3 border rounded-lg focus:ring-2 focus:ring-primary focus:border-primary transition-smooth disabled:opacity-60 ${
                errors.name ? "border-error" : "border-border-medium"
              }`}
            />
          </div>
          {errors.name && (
            <p className="mt-2 text-sm text-error flex items-center space-x-1">
              <Icon name="AlertCircle" size={16} />
              <span>{errors.name}</span>
            </p>
          )}
        </div>

        <AuthEmailField
          label={t("emailLabel")}
          value={formData.email}
          onChange={handleInputChange}
          error={errors.email}
          placeholder={t("emailPlaceholder")}
          disabled={isSubmitting}
        />

        {hasInvites ? (
          <div className="rounded-lg border border-primary/20 bg-primary-50 px-4 py-3 text-sm text-text-primary">
            <p className="font-medium">{t("inviteBannerTitle")}</p>
            <ul className="mt-2 space-y-1 text-text-secondary">
              {invites.map((invite) => (
                <li key={`${invite.condominiumId}:${invite.role}`}>
                  {t("inviteBannerItem", {
                    condo: invite.condominiumName,
                    role: t(`inviteRoles.${invite.role}`),
                  })}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-text-primary">
            {t("intentLegend")}
          </legend>
          {(
            [
              "professional",
              "selfAdmin",
              "portal",
            ] as const satisfies SignupIntent[]
          ).map((value) => {
            const disabled =
              isSubmitting || (value === "portal" && !hasInvites);
            return (
              <label
                key={value}
                className={`flex cursor-pointer gap-3 rounded-lg border px-3 py-3 text-sm ${
                  intent === value
                    ? "border-primary bg-primary-50"
                    : "border-border-medium"
                } ${disabled ? "opacity-60" : ""}`}
              >
                <input
                  type="radio"
                  name="intent"
                  value={value}
                  checked={intent === value}
                  disabled={disabled}
                  onChange={() => {
                    setIntentTouched(true);
                    setIntent(value);
                    clearFieldError("intent");
                  }}
                  className="mt-0.5"
                />
                <span>
                  <span className="block font-medium text-text-primary">
                    {t(`intents.${value}.title`)}
                  </span>
                  <span className="mt-0.5 block text-text-secondary">
                    {t(`intents.${value}.description`)}
                  </span>
                </span>
              </label>
            );
          })}
          {errors.intent ? (
            <p className="text-sm text-error">{errors.intent}</p>
          ) : null}
        </fieldset>

        <AuthPasswordField
          id="password"
          name="password"
          label={t("passwordLabel")}
          value={formData.password}
          onChange={handleInputChange}
          error={errors.password}
          placeholder={t("passwordPlaceholder", { min: MIN_PASSWORD_LENGTH })}
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        <AuthPasswordField
          id="confirmPassword"
          name="confirmPassword"
          label={t("confirmPasswordLabel")}
          value={formData.confirmPassword}
          onChange={handleInputChange}
          error={errors.confirmPassword}
          placeholder={t("passwordPlaceholder", { min: MIN_PASSWORD_LENGTH })}
          autoComplete="new-password"
          disabled={isSubmitting}
        />

        <AuthSubmitButton
          busy={isSubmitting}
          busyLabel={t("signingUpButton")}
          label={t("signUpButton")}
          icon="UserPlus"
        />
      </form>
    </AuthShell>
  );
}

export default Signup;
