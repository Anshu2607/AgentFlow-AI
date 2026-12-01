import { z } from "zod";

const BLOCKED_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "proxy-authorization",
  "proxy-connection",
  "upgrade",
  "te",
  "trailer",
  "authorization",
  "cookie",
  "set-cookie",
  "x-api-key",
  "accept-encoding",
  "forwarded",
]);

// Supported HTTP methods.

export const httpMethodSchema = z.enum([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

// Validate destination URL syntax.

export const httpUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    (value) => {
      try {
        const url = new URL(value);

        return (
          url.protocol === "https:" &&
          !url.username &&
          !url.password &&
          !url.hash &&
          (!url.port || url.port === "443")
        );
      } catch {
        return false;
      }
    },
    {
      message:
        "A valid HTTPS URL without embedded credentials is required.",
    }
  );

// Validate request header names.

const headerNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(
    /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/,
    "Invalid HTTP header name."
  )
  .refine(
    (value) =>
      !BLOCKED_HEADERS.has(value.toLowerCase()) &&
      !value.toLowerCase().startsWith("x-forwarded-"),
    {
      message: "This HTTP header is not allowed.",
    }
  );

// Prevent HTTP header injection.

const headerValueSchema = z
  .string()
  .max(4096)
  .refine(
    (value) => !/[\x00-\x1F\x7F]/.test(value),
    {
      message: "Invalid HTTP header value.",
    }
  );

// Validate request headers.

export const httpHeadersSchema = z
  .record(
    headerNameSchema,
    headerValueSchema
  )
  .refine(
    (headers) => Object.keys(headers).length <= 30,
    {
      message: "Maximum 30 headers are allowed.",
    }
  )
  .refine(
    (headers) => {
      const names = Object.keys(headers).map(
        (name) => name.toLowerCase()
      );

      return new Set(names).size === names.length;
    },
    {
      message: "Duplicate header names are not allowed.",
    }
  );

// Optional credential reference.

const credentialReferenceSchema = z
  .string()
  .regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid credential ID."
  )
  .optional();

// HTTP Request node configuration.

export const httpRequestConfigSchema = z
  .object({
    method: httpMethodSchema.default("GET"),

    url: httpUrlSchema,

    headers: httpHeadersSchema.default({}),

    body: z.unknown().optional(),

    useInputAsBody: z.boolean().default(false),

    credentialId: credentialReferenceSchema,

    timeoutMs: z
      .number()
      .int()
      .min(1000)
      .max(30000)
      .default(10000),

    responseType: z
      .enum(["json", "text"])
      .default("json"),

    failOnHttpError: z
      .boolean()
      .default(true),
  })
  .strict()
  .superRefine((config, ctx) => {
    // GET requests cannot contain a body.

    if (
      config.method === "GET" &&
      (
        config.body !== undefined ||
        config.useInputAsBody
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message:
          "GET requests cannot contain a request body.",
      });
    }

    // Prevent conflicting request body sources.

    if (
      config.useInputAsBody &&
      config.body !== undefined
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message:
          "Choose either a static body or workflow input.",
      });
    }
  });

// Inferred TypeScript types.

export type HttpMethod = z.infer<
  typeof httpMethodSchema
>;

export type HttpRequestConfig = z.infer<
  typeof httpRequestConfigSchema
>;

// Validate HTTP configuration.

export const validateHttpRequestConfig = (
  config: unknown
): HttpRequestConfig => {
  return httpRequestConfigSchema.parse(config);
};