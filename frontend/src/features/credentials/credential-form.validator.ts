import type {
  CredentialData,
  CreateCredentialInput,
  UpdateCredentialInput,
} from "../../types/credential.types";

import type {
  CredentialFormValues,
  CredentialFormErrors,
  CredentialFormMode,
  CredentialFormValidationResult,
} from "./credential-form.types";

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const HEADER_PATTERN =
  /^[!#$%&'*+\-.^_`|~0-9a-zA-Z]+$/;

const SLACK_TOKEN_PATTERN =
  /^xoxb-[a-zA-Z0-9-]+$/;

const BLOCKED_HEADERS = new Set([
  "host",
  "connection",
  "content-length",
  "transfer-encoding",
  "cookie",
  "set-cookie",
  "upgrade",
  "proxy-authorization",
  "proxy-authenticate",
  "keep-alive",
  "te",
  "trailer",
  "expect",
]);

const APPROVED_SMTP_HOSTS = new Set([
  "smtp.gmail.com",
  "smtp.office365.com",
  "smtp.mail.yahoo.com",
  "email-smtp.us-east-1.amazonaws.com",
  "email-smtp.us-west-2.amazonaws.com",
  "email-smtp.eu-west-1.amazonaws.com",
]);

const containsUnsafeCharacters = (
  value: string
): boolean => {

  return /[\r\n\0]/.test(value);
};

export const validateCredentialForm = (
  values: CredentialFormValues,
  mode: CredentialFormMode
): CredentialFormValidationResult => {

  const errors: CredentialFormErrors = {};

  // Credential metadata.

  const name = values.name.trim();

  if (!name) {

    errors.name =
      "Credential name is required.";

  } else if (name.length > 100) {

    errors.name =
      "Credential name cannot exceed 100 characters.";
  }

  if (containsUnsafeCharacters(name)) {

    errors.name =
      "Credential name contains invalid characters.";
  }

  if (values.description.length > 500) {

    errors.description =
      "Description cannot exceed 500 characters.";
  }

  // Editing metadata does not require secrets.

  const requiresSecrets =
    mode === "create" ||
    values.replaceSecrets;

  if (!requiresSecrets) {

    return {
      valid: Object.keys(errors).length === 0,
      errors,
    };
  }

  // Credential-specific validation.

  switch (values.type) {

    // API KEY

    case "api_key": {

      if (!values.apiKey.trim()) {

        errors.apiKey =
          "API key is required.";

      } else if (
        containsUnsafeCharacters(values.apiKey)
      ) {

        errors.apiKey =
          "API key contains invalid characters.";
      }

      const headerName =
        values.headerName.trim();

      if (!headerName) {

        errors.headerName =
          "Header name is required.";

      } else if (
        !HEADER_PATTERN.test(headerName)
      ) {

        errors.headerName =
          "Invalid HTTP header name.";

      } else if (
        BLOCKED_HEADERS.has(
          headerName.toLowerCase()
        )
      ) {

        errors.headerName =
          "This HTTP header is not allowed.";
      }

      break;
    }

    // BEARER TOKEN

    case "bearer_token": {

      if (!values.token.trim()) {

        errors.token =
          "Bearer token is required.";

      } else if (
        containsUnsafeCharacters(values.token)
      ) {

        errors.token =
          "Bearer token contains invalid characters.";
      }

      break;
    }

    // BASIC AUTHENTICATION

    case "basic_auth": {

      if (!values.username.trim()) {

        errors.username =
          "Username is required.";

      } else if (
        values.username.includes(":") ||
        containsUnsafeCharacters(values.username)
      ) {

        errors.username =
          "Username contains invalid characters.";
      }

      if (!values.password) {

        errors.password =
          "Password is required.";

      } else if (
        containsUnsafeCharacters(values.password)
      ) {

        errors.password =
          "Password contains invalid characters.";
      }

      break;
    }

    // SLACK BOT TOKEN

    case "slack_token": {

      const token =
        values.token.trim();

      if (!token) {

        errors.token =
          "Slack bot token is required.";

      } else if (
        !SLACK_TOKEN_PATTERN.test(token)
      ) {

        errors.token =
          "Enter a valid Slack bot token beginning with xoxb-.";

      } else if (
        token.length > 2048
      ) {

        errors.token =
          "Slack bot token is too long.";
      }

      break;
    }

    // SMTP EMAIL

    case "smtp": {

      const host =
        values.host.trim().toLowerCase();

      if (!host) {

        errors.host =
          "SMTP host is required.";

      } else if (
        !APPROVED_SMTP_HOSTS.has(host)
      ) {

        errors.host =
          "This SMTP host is not supported.";
      }

      if (
        !Number.isInteger(values.port) ||
        ![465, 587].includes(values.port)
      ) {

        errors.port =
          "SMTP port must be 465 or 587.";
      }

      if (
        values.port === 465 &&
        !values.secure
      ) {

        errors.secure =
          "Port 465 requires implicit TLS.";
      }

      if (
        values.port === 587 &&
        values.secure
      ) {

        errors.secure =
          "Port 587 requires STARTTLS mode.";
      }

      if (
        host === "smtp.office365.com" &&
        values.port !== 587
      ) {

        errors.port =
          "Microsoft 365 requires port 587 in this integration.";
      }

      if (!values.username.trim()) {

        errors.username =
          "SMTP username is required.";

      } else if (
        containsUnsafeCharacters(values.username)
      ) {

        errors.username =
          "SMTP username contains invalid characters.";
      }

      if (!values.password) {

        errors.password =
          "SMTP password is required.";

      } else if (
        containsUnsafeCharacters(values.password)
      ) {

        errors.password =
          "SMTP password contains invalid characters.";
      }

      if (
        !EMAIL_PATTERN.test(
          values.fromEmail.trim()
        ) ||
        containsUnsafeCharacters(values.fromEmail)
      ) {

        errors.fromEmail =
          "Enter a valid sender email address.";
      }

      if (
        containsUnsafeCharacters(values.fromName)
      ) {

        errors.fromName =
          "Sender name contains invalid characters.";
      }

      break;
    }

    default: {

      errors.type =
        "Unsupported credential type.";
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
};

// Build credential data for the backend.

export const buildCredentialData = (
  values: CredentialFormValues
): CredentialData => {

  switch (values.type) {

    case "api_key":

      return {
        apiKey: values.apiKey,
        headerName:
          values.headerName.trim(),
      };

    case "bearer_token":

      return {
        token: values.token.trim(),
      };

    case "basic_auth":

      return {
        username: values.username,
        password: values.password,
      };

    case "slack_token":

      return {
        token: values.token.trim(),
      };

    case "smtp":

      return {
        host:
          values.host.trim().toLowerCase(),

        port: values.port,

        secure: values.secure,

        username:
          values.username.trim(),

        password: values.password,

        fromEmail:
          values.fromEmail.trim(),

        ...(values.fromName.trim()
          ? {
              fromName:
                values.fromName.trim(),
            }
          : {}),
      };

    default:

      throw new Error(
        "Unsupported credential type."
      );
  }
};

// Build credential creation request.

export const buildCreateCredentialPayload = (
  values: CredentialFormValues
): CreateCredentialInput => {

  const validation =
    validateCredentialForm(
      values,
      "create"
    );

  if (!validation.valid) {

    throw new Error(
      "Credential configuration is invalid."
    );
  }

  const metadata = {
    name: values.name.trim(),
    description:
      values.description.trim(),
  };

  switch (values.type) {

    case "api_key":

      return {
        ...metadata,
        type: "api_key",
        data: {
          apiKey: values.apiKey,
          headerName:
            values.headerName.trim(),
        },
      };

    case "bearer_token":

      return {
        ...metadata,
        type: "bearer_token",
        data: {
          token: values.token.trim(),
        },
      };

    case "basic_auth":

      return {
        ...metadata,
        type: "basic_auth",
        data: {
          username: values.username,
          password: values.password,
        },
      };

    case "slack_token":

      return {
        ...metadata,
        type: "slack_token",
        data: {
          token: values.token.trim(),
        },
      };

    case "smtp":

      return {
        ...metadata,
        type: "smtp",
        data: {
          host:
            values.host.trim().toLowerCase(),

          port: values.port,

          secure: values.secure,

          username:
            values.username.trim(),

          password: values.password,

          fromEmail:
            values.fromEmail.trim(),

          ...(values.fromName.trim()
            ? {
                fromName:
                  values.fromName.trim(),
              }
            : {}),
        },
      };

    default:

      throw new Error(
        "Unsupported credential type."
      );
  }
};

// Build credential update request.

export const buildUpdateCredentialPayload = (
  values: CredentialFormValues
): UpdateCredentialInput => {

  const validation =
    validateCredentialForm(
      values,
      "edit"
    );

  if (!validation.valid) {

    throw new Error(
      "Credential configuration is invalid."
    );
  }

  const payload: UpdateCredentialInput = {

    name: values.name.trim(),

    description:
      values.description.trim(),

    isActive: values.isActive,
  };

  // Only replace encrypted data when explicitly
  // requested by the user.

  if (values.replaceSecrets) {

    payload.data =
      buildCredentialData(values);
  }

  return payload;
};
