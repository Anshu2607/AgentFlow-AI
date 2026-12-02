import nodemailer from "nodemailer";

import { checkServerIdentity } from "node:tls";

import { randomUUID } from "node:crypto";

import {

  validateSmtpCredential,

  resolveSmtpDestination,

  SmtpSecurityError,

} from "./smtp-security.js";

import type {

  ResolvedEmailMessage,

} from "./email-message.builder.js";

// Sanitized SMTP delivery result.

export interface SmtpDeliveryResult {

  messageId: string;

  acceptedCount: number;

  rejectedCount: number;

  recipientCount: number;

  deliveryStatus:
    | "accepted"
    | "partially_accepted";

  durationMs: number;

  sentAt: string;
}

export type SmtpTransportErrorCode =

  | "INVALID_CREDENTIAL"

  | "BLOCKED_DESTINATION"

  | "AUTHENTICATION_FAILED"

  | "CONNECTION_FAILED"

  | "TLS_FAILED"

  | "TIMEOUT"

  | "ABORTED"

  | "RECIPIENT_REJECTED"

  | "DELIVERY_FAILED";

export class SmtpTransportError extends Error {

  constructor(

    public readonly code:
      SmtpTransportErrorCode,

    message: string,

    public readonly deliveryUncertain = false

  ) {

    super(message);

    this.name = "SmtpTransportError";
  }
}

interface SendEmailOptions {

  credential: unknown;

  message: ResolvedEmailMessage;

  signal?: AbortSignal;
}

// Convert raw SMTP errors into sanitized errors.

const normalizeSmtpError = (

  error: unknown

): SmtpTransportError => {

  if (error instanceof SmtpTransportError) {

    return error;
  }

  if (error instanceof SmtpSecurityError) {

    return new SmtpTransportError(

      "BLOCKED_DESTINATION",

      error.message
    );
  }

  const code =

    typeof error === "object" &&

    error !== null &&

    "code" in error

      ? String(error.code)

      : "";

  switch (code) {

    case "EAUTH":

      return new SmtpTransportError(

        "AUTHENTICATION_FAILED",

        "SMTP authentication failed. Verify the stored credentials."
      );

    case "ETIMEDOUT":

      return new SmtpTransportError(

        "TIMEOUT",

        "SMTP delivery timed out. Delivery outcome may be uncertain.",

        true
      );

    case "EABORT":

      return new SmtpTransportError(

        "ABORTED",

        "Email delivery was cancelled. Delivery outcome may be uncertain.",

        true
      );

    case "ETLS":

    case "CERT_HAS_EXPIRED":

    case "ERR_TLS_CERT_ALTNAME_INVALID":

    case "SELF_SIGNED_CERT_IN_CHAIN":

    case "DEPTH_ZERO_SELF_SIGNED_CERT":

      return new SmtpTransportError(

        "TLS_FAILED",

        "Unable to establish a trusted encrypted SMTP connection.",

        true
      );

    case "ECONNECTION":

    case "ECONNREFUSED":

    case "ESOCKET":

    case "EDNS":

      return new SmtpTransportError(

        "CONNECTION_FAILED",

        "Unable to complete the SMTP connection.",

        true
      );

    case "EENVELOPE":

      return new SmtpTransportError(

        "RECIPIENT_REJECTED",

        "SMTP server rejected the message envelope.",

        true
      );

    default:

      return new SmtpTransportError(

        "DELIVERY_FAILED",

        "SMTP delivery failed. Verify the email configuration and provider.",

        true
      );
  }
};

// Send an email through a validated SMTP destination.

export const sendSmtpEmail = async (

  options: SendEmailOptions

): Promise<SmtpDeliveryResult> => {

  const startedAt = Date.now();

  const { message, signal } = options;

  if (signal?.aborted) {

    throw new SmtpTransportError(

      "ABORTED",

      "Email execution was cancelled before sending."
    );
  }

  // 1. Validate decrypted SMTP credentials.

  let credential;

  try {

    credential =
      validateSmtpCredential(
        options.credential
      );

  } catch {

    throw new SmtpTransportError(

      "INVALID_CREDENTIAL",

      "Invalid or unsupported SMTP credential configuration."
    );
  }

  // 2. Resolve and validate SMTP destination.

  let destination;

  try {

    destination =
      await resolveSmtpDestination(
        credential
      );

  } catch (error) {

    throw normalizeSmtpError(error);
  }

  if (signal?.aborted) {

    throw new SmtpTransportError(

      "ABORTED",

      "Email execution was cancelled before sending."
    );
  }

  // Include DNS resolution in the delivery deadline.

  const remainingTimeout =

    message.timeoutMs -

    (Date.now() - startedAt);

  if (remainingTimeout <= 0) {

    throw new SmtpTransportError(

      "TIMEOUT",

      "SMTP connection preparation timed out."
    );
  }

  // 3. Create SMTP transport.
  //
  // Connect directly to the validated IP.
  // Use the original hostname for TLS verification.

  const transporter = nodemailer.createTransport({

    host:
      destination.address,

    port:
      destination.port,

    secure:
      credential.secure,

    requireTLS:
      !credential.secure,

    ignoreTLS: false,

    pool: false,

    auth: {

      user:
        credential.username,

      pass:
        credential.password,
    },

    tls: {

      servername:
        destination.hostname,

      rejectUnauthorized: true,

      minVersion: "TLSv1.2",

      checkServerIdentity: (
        _hostname,
        certificate
      ) =>

        checkServerIdentity(

          destination.hostname,

          certificate
        ),
    },

    connectionTimeout:
      remainingTimeout,

    greetingTimeout:
      Math.min(
        remainingTimeout,
        10000
      ),

    socketTimeout:
      remainingTimeout,

    disableFileAccess: true,

    disableUrlAccess: true,

    logger: false,

    debug: false,
  });

  // 4. Configure cancellation and total deadline.

  const controller =
    new AbortController();

  let timedOut = false;

  const abortFromParent = () => {

    controller.abort();
  };

  signal?.addEventListener(

    "abort",

    abortFromParent,

    { once: true }
  );

  // Handle cancellation occurring during setup.

  if (signal?.aborted) {

    controller.abort();
  }

  const timer = setTimeout(() => {

    timedOut = true;

    controller.abort();

  }, remainingTimeout);

  // Generate a unique message ID.

  const senderDomain =
    credential.fromEmail.split("@")[1];

  const messageId =
    `<${randomUUID()}@${senderDomain}>`;

  try {

    if (controller.signal.aborted) {

      throw new SmtpTransportError(

        "ABORTED",

        "Email execution was cancelled before sending."
      );
    }

    // 5. Send the validated email.

    const info = await transporter.sendMail({

      from: {

        name:
          credential.fromName ?? "",

        address:
          credential.fromEmail,
      },

      to:
        message.to,

      cc:
        message.cc,

      bcc:
        message.bcc,

      subject:
        message.subject,

      messageId,

      ...(message.format === "html"

        ? { html: message.body }

        : { text: message.body }),

      disableFileAccess: true,

      disableUrlAccess: true,

      signal:
        controller.signal,
    });

    // 6. Validate delivery response.

    const acceptedCount =

      Array.isArray(info.accepted)

        ? info.accepted.length

        : 0;

    const rejectedCount =

      Array.isArray(info.rejected)

        ? info.rejected.length

        : 0;

    const recipientCount =

      message.to.length +

      message.cc.length +

      message.bcc.length;

    if (acceptedCount === 0) {

      throw new SmtpTransportError(

        "RECIPIENT_REJECTED",

        "SMTP server accepted no recipients.",

        true
      );
    }

    // Return only sanitized delivery information.
    // Do not expose credentials, email bodies,
    // raw server responses or recipient addresses.

    return {

      messageId,

      acceptedCount,

      rejectedCount,

      recipientCount,

      deliveryStatus:

        acceptedCount === recipientCount

          ? "accepted"

          : "partially_accepted",

      durationMs:
        Date.now() - startedAt,

      sentAt:
        new Date().toISOString(),
    };

  } catch (error) {

    if (timedOut) {

      throw new SmtpTransportError(

        "TIMEOUT",

        "Email delivery exceeded the configured timeout. Delivery outcome may be uncertain.",

        true
      );
    }

    if (controller.signal.aborted) {

      throw new SmtpTransportError(

        "ABORTED",

        "Email delivery was cancelled. Delivery outcome may be uncertain.",

        true
      );
    }

    throw normalizeSmtpError(error);

  } finally {

    clearTimeout(timer);

    signal?.removeEventListener(

      "abort",

      abortFromParent
    );

    transporter.close();
  }
};

// Export reusable transport.

export const smtpTransport = {

  send: sendSmtpEmail,
};