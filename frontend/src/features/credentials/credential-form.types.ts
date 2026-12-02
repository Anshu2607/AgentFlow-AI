import type {
  Credential,
  CredentialType,
} from "../../types/credential.types";

export type CredentialFormMode =
  | "create"
  | "edit";

export interface CredentialFormValues {
  name: string;
  description: string;
  type: CredentialType;

  isActive: boolean;
  replaceSecrets: boolean;

  // API Key

  apiKey: string;
  headerName: string;

  // Bearer and Slack tokens

  token: string;

  // Basic Authentication and SMTP

  username: string;
  password: string;

  // SMTP Configuration

  host: string;
  port: number;
  secure: boolean;
  fromEmail: string;
  fromName: string;
}

export type CredentialFormField =
  keyof CredentialFormValues;

export type CredentialFormErrors =
  Partial<Record<CredentialFormField, string>>;

export interface CredentialFormValidationResult {
  valid: boolean;
  errors: CredentialFormErrors;
}

export const createDefaultCredentialForm =
  (
    type: CredentialType = "api_key"
  ): CredentialFormValues => {

    return {
      name: "",
      description: "",
      type,

      isActive: true,
      replaceSecrets: false,

      apiKey: "",
      headerName: "X-API-Key",

      token: "",

      username: "",
      password: "",

      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      fromEmail: "",
      fromName: "",
    };
  };

export const createEditCredentialForm =
  (
    credential: Credential
  ): CredentialFormValues => {

    return {
      ...createDefaultCredentialForm(
        credential.type
      ),

      name: credential.name,

      description:
        credential.description ?? "",

      isActive: credential.isActive,

      replaceSecrets: false,
    };
  };

export interface SmtpProviderPreset {
  label: string;
  host: string;
  port: number;
  secure: boolean;
}

export const smtpProviderPresets:
  SmtpProviderPreset[] = [

    {
      label: "Gmail – STARTTLS",
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
    },

    {
      label: "Gmail – SSL/TLS",
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
    },

    {
      label: "Microsoft 365",
      host: "smtp.office365.com",
      port: 587,
      secure: false,
    },

    {
      label: "Yahoo Mail – STARTTLS",
      host: "smtp.mail.yahoo.com",
      port: 587,
      secure: false,
    },

    {
      label: "Yahoo Mail – SSL/TLS",
      host: "smtp.mail.yahoo.com",
      port: 465,
      secure: true,
    },
  ];