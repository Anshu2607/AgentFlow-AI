import { useState } from "react";
import type { FormEvent } from "react";

import { Link, useNavigate } from "react-router-dom";

import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  Loader2,
  AlertCircle,
} from "lucide-react";

import { useAuthStore } from "../store/auth.store";

export default function Login() {
  const navigate = useNavigate();

  const login = useAuthStore((state) => state.login);
  const isLoading = useAuthStore((state) => state.isLoading);
  const error = useAuthStore((state) => state.error);
  const clearError = useAuthStore((state) => state.clearError);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    try {
      await login({ email, password });

      navigate("/dashboard", {
        replace: true,
      });
    } catch {
      // Error is handled by the authentication store.
    }
  };

  return (
    <div>

      <div className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight">
          Welcome back
        </h1>

        <p className="text-zinc-400 text-sm mt-3">
          Sign in to access your AgentFlow workspace.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 rounded-lg p-3 mb-5 text-sm text-red-400"
        >
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-5"
      >

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium mb-2"
          >
            Email address
          </label>

          <div className="relative">

            <Mail
              size={18}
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
                clearError();
              }}
              required
              className="w-full h-12 bg-zinc-900 border border-zinc-800 rounded-lg pl-11 pr-4 text-sm outline-none focus:border-violet-500 transition-colors"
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
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500"
            />

            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError();
              }}
              required
              className="w-full h-12 bg-zinc-900 border border-zinc-800 rounded-lg pl-11 pr-12 text-sm outline-none focus:border-violet-500 transition-colors"
            />

            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
            >
              {showPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>

          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-12 flex items-center justify-center gap-2 bg-violet-600 hover:bg-violet-500 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign in
              <ArrowRight size={17} />
            </>
          )}
        </button>

      </form>

      <p className="mt-8 text-center text-sm text-zinc-400">
        Don't have an account?{" "}

        <Link
          to="/register"
          onClick={clearError}
          className="text-violet-400 hover:text-violet-300 font-medium"
        >
          Create account
        </Link>
      </p>

    </div>
  );
}