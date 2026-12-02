const MAX_RECIPIENTS = 10;

const MAX_SUBJECT_LENGTH = 250;

const MAX_BODY_LENGTH = 100000;

const blockedProperties = new Set([
  "__proto__",
  "prototype",
  "constructor",
]);

const allowedKeys = new Set([
  "credentialId",
  "to",
  "cc",
  "bcc",
  "toField",
  "subject",
  "subjectField",
  "body",
  "bodyField",
  "format",
  "timeoutMs",
]);

// Validate email addresses.

const isValidEmail = (
  value: unknown
): value is string => {

  return (
    typeof value === "string" &&
    value.trim().length <= 254 &&
    !/[\r\n\0]/.test(value) &&
    /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(
      value.trim()
    )
  );
};

// Validate dynamic workflow field paths.

const isValidEmailPath = (
  value: unknown
): boolean => {

  if (value === undefined) {
    return true;
  }

  if (typeof value !== "string") {
    return false;
  }

  const path = value.trim();

  if (!path || path.length > 200) {
    return false;
  }

  return path.split(".").every(
    (segment) =>

      /^[a-zA-Z0-9_-]+$/.test(segment) &&

      !blockedProperties.has(segment)
  );
};

// Validate Email node configuration.

export const validateEmailConfig = (
  config: Record<string, unknown>
): string[] => {

  const errors: string[] = [];

  // Reject unsupported fields.

  for (const key of Object.keys(config)) {

    if (!allowedKeys.has(key)) {

      errors.push(
        `Unsupported email configuration field: ${key}.`
      );
    }
  }

  // Validate SMTP credential ID.

  if (
    typeof config.credentialId !== "string" ||

    !/^[a-fA-F0-9]{24}$/.test(
      config.credentialId
    )
  ) {

    errors.push(
      "A valid SMTP credential is required."
    );
  }

  // Validate recipient lists.

  const validateRecipients = (
    key: "to" | "cc" | "bcc"
  ): string[] => {

    const value =
      config[key] === undefined
        ? []
        : config[key];

    if (!Array.isArray(value)) {

      errors.push(
        `${key.toUpperCase()} must be an array of email addresses.`
      );

      return [];
    }

    if (value.length > MAX_RECIPIENTS) {

      errors.push(
        `${key.toUpperCase()} cannot contain more than ${MAX_RECIPIENTS} recipients.`
      );
    }

    const validRecipients: string[] = [];

    for (const address of value) {

      if (!isValidEmail(address)) {

        errors.push(
          `${key.toUpperCase()} contains an invalid email address.`
        );

      } else {

        validRecipients.push(
          address.trim()
        );
      }
    }

    return validRecipients;
  };

  const to = validateRecipients("to");

  const cc = validateRecipients("cc");

  const bcc = validateRecipients("bcc");

  // Validate dynamic input paths.

  for (const key of [
    "toField",
    "subjectField",
    "bodyField",
  ]) {

    if (!isValidEmailPath(config[key])) {

      errors.push(
        `${key} contains an invalid or unsafe field path.`
      );
    }
  }

  const hasToField =
    typeof config.toField === "string" &&
    config.toField.trim().length > 0;

  const hasSubjectField =
    typeof config.subjectField === "string" &&
    config.subjectField.trim().length > 0;

  const hasBodyField =
    typeof config.bodyField === "string" &&
    config.bodyField.trim().length > 0;

  // Require static or dynamic recipients.

  if (to.length === 0 && !hasToField) {

    errors.push(
      "At least one recipient or a recipient input field is required."
    );
  }

  if (to.length > 0 && hasToField) {

    errors.push(
      "Choose either static recipients or dynamic recipients."
    );
  }

  // Validate combined recipient count.

  const recipients = [
    ...to,
    ...cc,
    ...bcc,
  ];

  if (recipients.length > MAX_RECIPIENTS) {

    errors.push(
      `Maximum ${MAX_RECIPIENTS} recipients per email.`
    );
  }

  // Reject duplicate recipients.

  const normalizedRecipients =
    recipients.map(
      (address) => address.toLowerCase()
    );

  if (
    new Set(normalizedRecipients).size !==
    normalizedRecipients.length
  ) {

    errors.push(
      "Duplicate email recipients are not allowed."
    );
  }

  // Validate subject.

  const subject =
    config.subject === undefined
      ? ""
      : config.subject;

  if (typeof subject !== "string") {

    errors.push(
      "Email subject must be a string."
    );

  } else {

    if (
      subject.trim().length >
      MAX_SUBJECT_LENGTH
    ) {

      errors.push(
        `Subject cannot exceed ${MAX_SUBJECT_LENGTH} characters.`
      );
    }

    if (/[\r\n\0]/.test(subject)) {

      errors.push(
        "Email subject contains invalid characters."
      );
    }

    if (!subject.trim() && !hasSubjectField) {

      errors.push(
        "An email subject or subject input field is required."
      );
    }

    if (subject.trim() && hasSubjectField) {

      errors.push(
        "Choose either a static subject or a dynamic subject."
      );
    }
  }

  // Validate email body.

  const body =
    config.body === undefined
      ? ""
      : config.body;

  if (typeof body !== "string") {

    errors.push(
      "Email body must be a string."
    );

  } else {

    if (body.length > MAX_BODY_LENGTH) {

      errors.push(
        `Email body cannot exceed ${MAX_BODY_LENGTH} characters.`
      );
    }

    if (!body.trim() && !hasBodyField) {

      errors.push(
        "An email body or body input field is required."
      );
    }

    if (body.trim() && hasBodyField) {

      errors.push(
        "Choose either a static body or a dynamic body."
      );
    }
  }

  // Validate message format.

  const format =
    config.format === undefined
      ? "text"
      : config.format;

  if (
    format !== "text" &&
    format !== "html"
  ) {

    errors.push(
      "Email format must be plain text or HTML."
    );
  }

  // Validate SMTP timeout.

  const timeout =
    config.timeoutMs === undefined
      ? 20000
      : config.timeoutMs;

  if (
    typeof timeout !== "number" ||

    !Number.isInteger(timeout) ||

    timeout < 5000 ||

    timeout > 30000
  ) {

    errors.push(
      "Email timeout must be an integer between 5000 and 30000 milliseconds."
    );
  }

  return errors;
};