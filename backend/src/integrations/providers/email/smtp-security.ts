import { lookup } from "node:dns/promises";

import ipaddr from "ipaddr.js";

import { z } from "zod";

// Explicitly approved SMTP destinations.

const ALLOWED_SMTP_HOSTS = new Map<
  string,
  readonly number[]
>([

  ["smtp.gmail.com", [465, 587]],

  ["smtp.office365.com", [587]],

  ["smtp.mail.yahoo.com", [465, 587]],

  ["email-smtp.ap-south-1.amazonaws.com", [465, 587]],

  ["email-smtp.us-east-1.amazonaws.com", [465, 587]],

  ["email-smtp.us-west-2.amazonaws.com", [465, 587]],
]);

const DNS_TIMEOUT_MS = 5000;

// SMTP credential configuration.

export const smtpCredentialSchema =
  z.object({

    host: z.string()

      .trim()

      .min(1)

      .max(253)

      .transform(
        (value) => value.toLowerCase()
      ),

    port: z.union([

      z.literal(465),

      z.literal(587),
    ]),

    secure: z.boolean(),

    username: z.string()

      .min(1)

      .max(500)

      .refine(
        (value) => !/[\r\n\0]/.test(value),
        "Invalid SMTP username."
      ),

    password: z.string()

      .min(1)

      .max(1000)

      .refine(
        (value) => !/[\r\n\0]/.test(value),
        "Invalid SMTP password."
      ),

    fromEmail: z.string()

      .trim()

      .max(254)

      .email(),

    fromName: z.string()

      .max(100)

      .refine(
        (value) => !/[\r\n\0]/.test(value),
        "Invalid sender name."
      )

      .optional(),

  })

  .strict()

  .superRefine((credential, ctx) => {

    const allowedPorts =
      ALLOWED_SMTP_HOSTS.get(
        credential.host
      );

    if (!allowedPorts) {

      ctx.addIssue({

        code: "custom",

        path: ["host"],

        message:
          "SMTP host is not approved.",
      });

      return;
    }

    if (!allowedPorts.includes(
      credential.port
    )) {

      ctx.addIssue({

        code: "custom",

        path: ["port"],

        message:
          "SMTP port is not permitted for this provider.",
      });
    }

    // Port 465 uses implicit TLS.

    if (
      credential.port === 465 &&
      !credential.secure
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["secure"],

        message:
          "Port 465 requires implicit TLS.",
      });
    }

    // Port 587 uses mandatory STARTTLS.

    if (
      credential.port === 587 &&
      credential.secure
    ) {

      ctx.addIssue({

        code: "custom",

        path: ["secure"],

        message:
          "Port 587 requires STARTTLS mode.",
      });
    }
  });

export type SmtpCredential =
  z.infer<typeof smtpCredentialSchema>;

export interface ValidatedSmtpDestination {

  hostname: string;

  address: string;

  family: 4 | 6;

  port: 465 | 587;
}

export class SmtpSecurityError extends Error {

  constructor(message: string) {

    super(message);

    this.name = "SmtpSecurityError";
  }
}

// Validate decrypted SMTP credentials.

export const validateSmtpCredential = (

  input: unknown

): SmtpCredential => {

  const result =
    smtpCredentialSchema.safeParse(input);

  if (!result.success) {

    throw new SmtpSecurityError(

      result.error.issues

        .map(
          (issue) =>
            `${issue.path.join(".")}: ${issue.message}`
        )

        .join("; ")
    );
  }

  return result.data;
};

// Additional reserved IPv4 ranges.

const blockedIPv4Ranges = [

  "0.0.0.0/8",

  "10.0.0.0/8",

  "100.64.0.0/10",

  "127.0.0.0/8",

  "169.254.0.0/16",

  "172.16.0.0/12",

  "192.0.0.0/24",

  "192.0.2.0/24",

  "192.88.99.0/24",

  "192.168.0.0/16",

  "198.18.0.0/15",

  "198.51.100.0/24",

  "203.0.113.0/24",

  "224.0.0.0/4",

  "240.0.0.0/4",

].map(
  (range) => ipaddr.IPv4.parseCIDR(range)
);

// Additional reserved IPv6 ranges.

const blockedIPv6Ranges = [

  "2001::/23",

  "2001:db8::/32",

  "2002::/16",

  "3fff::/20",

].map(
  (range) => ipaddr.IPv6.parseCIDR(range)
);

// Determine whether an address is publicly routable.

export const isPublicSmtpAddress = (

  address: string

): boolean => {

  try {

    const parsed = ipaddr.parse(address);

    if (parsed instanceof ipaddr.IPv4) {

      if (parsed.range() !== "unicast") {

        return false;
      }

      return !blockedIPv4Ranges.some(

        ([network, prefix]) =>
          parsed.match(network, prefix)
      );
    }

    if (parsed instanceof ipaddr.IPv6) {

      if (parsed.isIPv4MappedAddress()) {

        return false;
      }

      if (parsed.range() !== "unicast") {

        return false;
      }

      // Only globally allocated IPv6 unicast space.

      if (
        !parsed.match(
          ipaddr.IPv6.parse("2000::"),
          3
        )
      ) {

        return false;
      }

      return !blockedIPv6Ranges.some(

        ([network, prefix]) =>
          parsed.match(network, prefix)
      );
    }

    return false;

  } catch {

    return false;
  }
};

// Resolve an approved SMTP destination.

export const resolveSmtpDestination = async (

  credential: SmtpCredential

): Promise<ValidatedSmtpDestination> => {

  const validated =
    validateSmtpCredential(credential);

  let timer:
    ReturnType<typeof setTimeout> | undefined;

  try {

    const records = await Promise.race([

      lookup(
        `${validated.host}.`,
        {
          all: true,
        }
      ),

      new Promise<never>((_resolve, reject) => {

        timer = setTimeout(() => {

          reject(
            new SmtpSecurityError(
              "SMTP DNS resolution timed out."
            )
          );

        }, DNS_TIMEOUT_MS);
      }),
    ]);

    if (records.length === 0) {

      throw new SmtpSecurityError(
        "SMTP host could not be resolved."
      );
    }

    // Reject the entire destination if any DNS
    // result points to a prohibited network.

    for (const record of records) {

      if (
        !isPublicSmtpAddress(record.address)
      ) {

        throw new SmtpSecurityError(
          "SMTP destination resolves to a prohibited network."
        );
      }
    }

    // Prefer IPv4 for compatibility.

    const selected =

      records.find(
        (record) => record.family === 4
      ) ??

      records[0];

    if (

      !selected ||

      (
        selected.family !== 4 &&
        selected.family !== 6
      )

    ) {

      throw new SmtpSecurityError(
        "No supported SMTP destination found."
      );
    }

    // Return the verified IP address so the
    // transport does not resolve the hostname again.

    return {

      hostname:
        validated.host,

      address:
        selected.address,

      family:
        selected.family,

      port:
        validated.port,
    };

  } catch (error) {

    if (error instanceof SmtpSecurityError) {

      throw error;
    }

    throw new SmtpSecurityError(
      "Unable to resolve SMTP destination."
    );

  } finally {

    if (timer) {

      clearTimeout(timer);
    }
  }
};

// Return approved provider configuration.

export const getAllowedSmtpHosts = () => {

  return Array.from(
    ALLOWED_SMTP_HOSTS.entries()
  ).map(
    ([host, ports]) => ({
      host,
      ports: [...ports],
    })
  );
};