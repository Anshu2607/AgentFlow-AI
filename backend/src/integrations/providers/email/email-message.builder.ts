import {
  emailConfigSchema,
  emailAddressSchema,
  emailInputFieldSchema,
  EMAIL_LIMITS,
  type EmailFormat,
} from "./email.validator.js";

// Resolved email message.

export interface ResolvedEmailMessage {

  credentialId: string;

  to: string[];

  cc: string[];

  bcc: string[];

  subject: string;

  body: string;

  format: EmailFormat;

  timeoutMs: number;
}

// Email message construction error.

export class EmailMessageError extends Error {

  constructor(message: string) {

    super(message);

    this.name = "EmailMessageError";
  }
}

// Safely retrieve a nested value from workflow input.
//
// Example:
// customer.email
// report.content
// users.0.email

export const resolveInputField = (

  input: unknown,

  fieldPath: string

): unknown => {

  const pathResult =
    emailInputFieldSchema.safeParse(fieldPath);

  if (!pathResult.success) {

    throw new EmailMessageError(
      "Invalid or unsafe email input field."
    );
  }

  const segments =
    pathResult.data.split(".");

  let current: unknown = input;

  for (const segment of segments) {

    if (

      typeof current !== "object" ||

      current === null

    ) {

      return undefined;
    }

    // Only access directly owned properties.
    // Never traverse inherited properties.

    if (
      !Object.prototype.hasOwnProperty.call(
        current,
        segment
      )
    ) {

      return undefined;
    }

    const descriptor =
      Object.getOwnPropertyDescriptor(
        current,
        segment
      );

    // Prevent accidental getter execution.

    if (
      !descriptor ||
      !("value" in descriptor)
    ) {

      return undefined;
    }

    current = descriptor.value;
  }

  return current;
};

// Resolve a required dynamic input field.

const resolveRequiredField = (

  input: unknown,

  fieldPath: string,

  fieldName: string

): unknown => {

  const value = resolveInputField(

    input,

    fieldPath
  );

  if (

    value === undefined ||

    value === null

  ) {

    throw new EmailMessageError(

      `Unable to resolve ${fieldName} from workflow input.`
    );
  }

  return value;
};

// Convert dynamic recipients into an array
// of validated email addresses.

const resolveRecipients = (

  value: unknown

): string[] => {

  let recipients: unknown[];

  if (typeof value === "string") {

    recipients = value
      .split(",")
      .map(
        (address) => address.trim()
      );

  } else if (Array.isArray(value)) {

    recipients = value;

  } else {

    throw new EmailMessageError(

      "Dynamic recipients must be an email address or an array of email addresses."
    );
  }

  if (

    recipients.length === 0 ||

    recipients.length >
      EMAIL_LIMITS.MAX_RECIPIENTS

  ) {

    throw new EmailMessageError(

      "Invalid number of email recipients."
    );
  }

  return recipients.map((recipient) => {

    const result =
      emailAddressSchema.safeParse(
        recipient
      );

    if (!result.success) {

      throw new EmailMessageError(

        "Workflow input contains an invalid recipient email address."
      );
    }

    return result.data;
  });
};

// Resolve and validate the final email subject.

const resolveSubject = (

  value: unknown

): string => {

  if (typeof value !== "string") {

    throw new EmailMessageError(

      "Email subject must be a string."
    );
  }

  // Check before trimming to reject header injection.

  if (/[\r\n\0]/.test(value)) {

    throw new EmailMessageError(

      "Email subject contains invalid characters."
    );
  }

  const subject = value.trim();

  if (!subject) {

    throw new EmailMessageError(

      "Email subject cannot be empty."
    );
  }

  if (

    subject.length >
      EMAIL_LIMITS.MAX_SUBJECT_LENGTH

  ) {

    throw new EmailMessageError(

      "Email subject exceeds the maximum allowed length."
    );
  }

  return subject;
};

// Resolve plain-text or HTML message content.

const resolveBody = (

  value: unknown

): string => {

  let body: string;

  if (typeof value === "string") {

    body = value;

  } else if (

    typeof value === "number" ||

    typeof value === "boolean" ||

    (
      typeof value === "object" &&
      value !== null
    )

  ) {

    try {

      body = JSON.stringify(
        value,
        null,
        2
      );

    } catch {

      throw new EmailMessageError(

        "Unable to serialize email message content."
      );
    }

  } else {

    throw new EmailMessageError(

      "Unsupported email message content."
    );
  }

  if (

    typeof body !== "string" ||

    !body.trim()

  ) {

    throw new EmailMessageError(

      "Email body cannot be empty."
    );
  }

  if (

    body.length >
      EMAIL_LIMITS.MAX_BODY_LENGTH

  ) {

    throw new EmailMessageError(

      "Email body exceeds the maximum allowed length."
    );
  }

  return body;
};

// Escape untrusted dynamic content
// before inserting it into HTML email bodies.

export const escapeHtml = (

  value: string

): string => {

  return value

    .replaceAll("&", "&amp;")

    .replaceAll("<", "&lt;")

    .replaceAll(">", "&gt;")

    .replaceAll('"', "&quot;")

    .replaceAll("'", "&#39;");
};

// Validate the combined recipient list.

const validateRecipientCount = (

  to: string[],

  cc: string[],

  bcc: string[]

): void => {

  const recipients = [

    ...to,

    ...cc,

    ...bcc,
  ];

  if (

    recipients.length >
      EMAIL_LIMITS.MAX_RECIPIENTS

  ) {

    throw new EmailMessageError(

      `Maximum ${EMAIL_LIMITS.MAX_RECIPIENTS} recipients per email.`
    );
  }

  const normalized =
    recipients.map(

      (recipient) =>
        recipient.toLowerCase()
    );

  if (

    new Set(normalized).size !==
      normalized.length

  ) {

    throw new EmailMessageError(

      "Duplicate email recipients are not allowed."
    );
  }
};

// Construct the final email message.

export const buildEmailMessage = (

  configuration: unknown,

  input: unknown

): ResolvedEmailMessage => {

  // 1. Validate the email node configuration.

  const result =
    emailConfigSchema.safeParse(
      configuration
    );

  if (!result.success) {

    throw new EmailMessageError(

      result.error.issues

        .map(

          (issue) =>
            `${issue.path.join(".") || "config"}: ${issue.message}`
        )

        .join("; ")
    );
  }

  const config = result.data;

  // 2. Resolve primary recipients.

  const to = config.toField

    ? resolveRecipients(

        resolveRequiredField(

          input,

          config.toField,

          "email recipients"
        )
      )

    : config.to;

  const cc = config.cc;

  const bcc = config.bcc;

  // 3. Validate all recipients together.

  validateRecipientCount(

    to,

    cc,

    bcc
  );

  // 4. Resolve the subject.

  const subject = resolveSubject(

    config.subjectField

      ? resolveRequiredField(

          input,

          config.subjectField,

          "email subject"
        )

      : config.subject
  );

  // 5. Resolve the message body.

  let body = resolveBody(

    config.bodyField

      ? resolveRequiredField(

          input,

          config.bodyField,

          "email body"
        )

      : config.body
  );

  // 6. Escape dynamic HTML content.
  //
  // Static HTML is explicitly authored
  // by the workflow owner.
  //
  // Dynamic content is treated as untrusted text.

  if (

    config.format === "html" &&

    config.bodyField

  ) {

    body =

      '<div style="white-space: pre-wrap;">' +

      escapeHtml(body) +

      "</div>";
  }

  // Validate final body after HTML escaping.

  if (

    body.length >
      EMAIL_LIMITS.MAX_BODY_LENGTH

  ) {

    throw new EmailMessageError(

      "Resolved email body exceeds the maximum allowed length."
    );
  }

  // 7. Return the validated email message.

  return {

    credentialId:
      config.credentialId,

    to,

    cc,

    bcc,

    subject,

    body,

    format:
      config.format,

    timeoutMs:
      config.timeoutMs,
  };
};