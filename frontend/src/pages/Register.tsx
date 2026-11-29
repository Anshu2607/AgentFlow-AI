import { useState } from "react";
import type { FormEvent } from "react";

import { Link, useNavigate } from "react-router-dom";

import {
  User,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Circle,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";

export default function Register() {
  const navigate = useNavigate();

  const register = useAuthStore((state) => state.register);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const clearError = useAuthStore((state) => state.clearError);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState("");

  const requirements = [
    {
      label: "At least 8 characters",
      valid: password.length >= 8,
    },
    {
      label: "One uppercase and lowercase letter",
      valid: /[A-Z]/.test(password) && /[a-z]/.test(password),
    },
    {
      label: "At least one number",
      valid: /[0-9]/.test(password),
    },
    {
      label: "At least one special character",
      valid: /[^A-Za-z0-9\s]/.test(password),
    },
  ];

  const resetErrors = () => {
    setLocalError("");
    clearError();
  };

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    resetErrors();

    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }

    if (!requirements.every((item) => item.valid)) {
      setLocalError("Please meet all password requirements.");
      return;
    }

    if (new TextEncoder().encode(password).length > 72) {
      setLocalError("Password exceeds the allowed length.");
      return;
    }

    try {
      await register({ name, email, password });

      navigate("/dashboard", {
        replace: true,
      });
    } catch {
      // Error is handled by the authentication store.
    }
  };

  const inputClass =
    "w-full h-11 bg-zinc-900 border border-zinc-800 rounded-lg pl-11 pr-4 text-sm outline-none focus:border-violet-500 transition-colors";

  return (
    <div>

      <div className="mb-7">
        <h1 className="text-3xl font-semibold tracking-tight">
          Create your account
        </h1>

        <p className="text-sm text-zinc-400 mt-3">
          Start building intelligent workflows with AgentFlow AI.
        </p>
      </div>

      {(localError || error) && (
        <div
          role="alert"
          className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-5 text-sm text-red-400"
        >
          <AlertCircle size={18} />
          {localError || error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">

        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium mb-2"
          >
            Full name
          </label>

          <div className="relative">
            <User
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
            />

            <input
              id="name"
              type="text"
              autoComplete="name"
              placeholder="Enter your full name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                resetErrors();
              }}
              minLength={2}
              maxLength={100}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium mb-2"
          >
            Email address
          </label>

          <div className="relative">
            <Mail
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
            />

            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                resetErrors();
              }}
              required
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium mb-2"
          >
            Password
          </label>

          <div className="relative">
            <LockKeyhole
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
            />

            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                resetErrors();
              }}
              required
              className={`${inputClass} !pr-12`}
            />

            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500"
            >
              {showPassword ? (
                <EyeOff size={17} />
              ) : (
                <Eye size={17} />
              )}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2">
            {requirements.map((item) => (
              <div
                key={item.label}
                className={`flex items-center gap-2 text-xs ${
                  item.valid
                    ? "text-emerald-400"
                    : "text-zinc-500"
                }`}
              >
                {item.valid ? (
                  <CheckCircle2 size={13} />
                ) : (
                  <Circle size={13} />
                )}

                {item.label}
              </div>
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-medium mb-2"
          >
            Confirm password
          </label>

          <div className="relative">
            <LockKeyhole
              size={17}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
            />

            <input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Confirm your password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                resetErrors();
              }}
              required
              className={inputClass}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-12 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2
                size={18}
                className="animate-spin"
              />
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight size={17} />
            </>
          )}
        </button>

      </form>

      <p className="mt-6 text-center text-sm text-zinc-400">
        Already have an account?{" "}

        <Link
          to="/login"
          onClick={clearError}
          className="text-violet-400 hover:text-violet-300 font-medium"
        >
          Sign in
        </Link>
      </p>

    </div>
  );
}