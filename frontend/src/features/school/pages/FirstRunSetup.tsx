import { useState, type ReactNode } from "react";
import { Navigate } from "react-router";
import { SignInButton } from "@thunderid/react";
import { Button, Card, Divider, Result, Steps, Typography } from "antd";
import TextField from "@/shared/ui/TextField";
import PasswordField from "@/shared/ui/PasswordField";
import { useSetupStatus, useRegisterAdmin } from "@/features/school/queries/useSetup";
import { EMAIL_RE } from "@/shared/lib/validation";
import { isValidSriLankanPhone, PHONE_INVALID_TEXT } from "@/shared/lib/phone";
import { validateNewPassword } from "@/shared/auth/password";
import MutationErrorNotification from "@/shared/ui/MutationErrorNotification";
import ErrorSummary from "@/shared/ui/ErrorSummary";
import PasswordRequirements from "@/shared/ui/PasswordRequirements";
import { useErrorSummary } from "@/shared/hooks/useErrorSummary";

const STEPS = [{ title: "Admin account" }, { title: "School setup" }];

const EMPTY = { givenName: "", familyName: "", email: "", username: "", phone: "", password: "", confirmPassword: "" };
type Field = keyof typeof EMPTY;

// First-run screen: creates the one admin account before the school wizard.
export default function FirstRunSetup() {
  const { data: status, isLoading: statusLoading } = useSetupStatus();
  const registerAdmin = useRegisterAdmin();
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [done, setDone] = useState(false);
  const { ref: summaryRef, errors: summaryErrors, reveal, recheck } = useErrorSummary<HTMLFormElement>();

  if (statusLoading) return <div className="os-full-height" />;
  if (!done && status && !status.needs_setup) return <Navigate to="/signin" replace />;

  const pw = validateNewPassword(form.password, form.confirmPassword);
  const errors: Partial<Record<Field, string>> = {
    givenName: form.givenName.trim() ? undefined : "First name is required.",
    familyName: form.familyName.trim() ? undefined : "Last name is required.",
    email: EMAIL_RE.test(form.email.trim()) ? undefined : "Enter a valid email address.",
    username: form.username.trim() ? undefined : "Username is required.",
    phone: isValidSriLankanPhone(form.phone) ? undefined : PHONE_INVALID_TEXT,
    password: form.password ? pw.passwordError : "Password is required.",
    confirmPassword: form.confirmPassword ? pw.confirmError : "Confirm your password.",
  };
  // pw.passwordError/confirmError are both undefined while the fields are
  // still empty (validateNewPassword only flags a *wrong* value, not a
  // missing one), so canSubmit must also require pw.valid - otherwise the
  // very first admin account could be created with a blank password.
  const canSubmit = pw.valid && Object.values(errors).every((e) => !e);

  const input = (field: Field, label: string, extra: Record<string, unknown> = {}) => ({
    id: `setup-${field}`,
    label,
    size: "large" as const,
    value: form[field],
    onChange: (value: string) => setForm((f) => ({ ...f, [field]: value })),
    onBlur: () => setTouched((t) => ({ ...t, [field]: true })),
    invalid: !!touched[field] && !!errors[field],
    invalidText: errors[field],
    ...extra,
  });

  const submit = () => {
    const clean = reveal(() => setTouched(Object.fromEntries(Object.keys(EMPTY).map((k) => [k, true]))));
    if (!clean || !canSubmit) return;
    registerAdmin.mutate(
      {
        given_name: form.givenName.trim(),
        family_name: form.familyName.trim(),
        email: form.email.trim(),
        username: form.username.trim(),
        phone_number: form.phone.trim() || undefined,
        password: form.password,
      },
      { onSuccess: () => setDone(true) },
    );
  };

  const shell = (content: ReactNode, narrow = false) => (
    <div className="os-setup-admin">
      <div className={`os-setup-admin__brand${narrow ? " is-narrow" : ""}`}>
        <img src="/favicon.webp" alt="" width={28} height={28} />
        <span>OpenSchool</span>
        <span className="os-setup-admin__context">Setting up your school</span>
      </div>
      <Card className={`os-setup-admin__card${narrow ? " is-narrow" : ""}`}>{content}</Card>
    </div>
  );

  if (done) {
    return shell(
      <Result
        status="success"
        title="Admin account created"
        subTitle="Sign in with the username and password you just set. You'll be taken straight to school setup."
        extra={<Button type="primary" size="large" href="/signin">Sign in</Button>}
      />,
      true,
    );
  }

  return shell(
    <>
      <Steps size="small" current={0} items={STEPS} className="os-setup-admin__steps" />

      <Typography.Title level={3} className="os-setup-admin__title">Create your admin account</Typography.Title>
      <Typography.Paragraph type="secondary">
        You'll use this account to set up and run your school. Only one admin account can be created here.
      </Typography.Paragraph>

      <MutationErrorNotification isError={registerAdmin.isError} error={registerAdmin.error} title="Could not register admin" fallback="Something went wrong. Please try again." className="os-mb-4" />
      <ErrorSummary errors={summaryErrors} />

      <form ref={summaryRef} onChange={recheck} onSubmit={(event) => { event.preventDefault(); submit(); }} noValidate>
        <Divider className="os-setup-admin__divider" />
        <div className="os-setup-admin__columns">
          <section>
            <Typography.Title level={5}>Your details</Typography.Title>
            <div className="os-setup-pair">
              <TextField {...input("givenName", "First name", { autoComplete: "given-name" })} />
              <TextField {...input("familyName", "Last name", { autoComplete: "family-name" })} />
              <TextField {...input("email", "Email", { type: "email", autoComplete: "email", helperText: "Used to reset your password." })} />
              <TextField {...input("phone", "Phone number (optional)", { type: "tel", autoComplete: "tel", helperText: "For example 0771234567." })} />
            </div>
          </section>
          <section>
            <Typography.Title level={5}>Sign-in details</Typography.Title>
            <div className="os-setup-pair">
              <div className="os-setup-admin__full">
                <TextField {...input("username", "Username", { autoComplete: "username", helperText: "You'll sign in with this." })} />
              </div>
              <PasswordField {...input("password", "Password", { autoComplete: "new-password" })} />
              <PasswordField {...input("confirmPassword", "Confirm password", { autoComplete: "new-password" })} />
            </div>
            <PasswordRequirements password={form.password} confirm={form.confirmPassword} />
          </section>
        </div>

        <Divider className="os-setup-admin__divider" />
        <div className="os-setup-admin__footer">
          <span className="os-setup-signin-link">
            Already created the admin account?
            <SignInButton>
              {({ signIn, isLoading }) => (
                <Button type="link" onClick={() => signIn()} disabled={isLoading} className="os-setup-signin-link__btn">
                  {isLoading ? "Signing in…" : "Sign in"}
                </Button>
              )}
            </SignInButton>
          </span>
          <Button type="primary" size="large" htmlType="submit" loading={registerAdmin.isPending}>
            {registerAdmin.isPending ? "Creating account…" : "Create admin account"}
          </Button>
        </div>
      </form>
    </>,
  );
}
