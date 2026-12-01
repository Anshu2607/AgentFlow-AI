import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

import {
  IntegrationError,
} from "../core/integration-error.js";

export interface ValidatedDestination {
  url: URL;
  hostname: string;
  address: string;
  family: 4 | 6;
}

const DNS_TIMEOUT_MS = 5000;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata",
  "metadata.google.internal",
  "instance-data",
  "host.docker.internal",
  "gateway.docker.internal",
  "kubernetes.default.svc",
  "metadata.azure.internal",
]);

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".home.arpa",
  ".test",
  ".invalid",
  ".onion",
  ".svc",
  ".cluster.local",
];

const BLOCKED_IPV4_RANGES = [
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
].map((range) => ipaddr.IPv4.parseCIDR(range));

const BLOCKED_IPV6_RANGES = [
  "2001::/23",
  "2001:db8::/32",
  "2002::/16",
  "3fff::/20",
].map((range) => ipaddr.IPv6.parseCIDR(range));

const GLOBAL_IPV6_RANGE =
  ipaddr.IPv6.parseCIDR("2000::/3");

// Generate a standardized security error.

const createSecurityError = (
  code: string,
  message: string
): IntegrationError => {
  return new IntegrationError({
    provider: "http",
    code,
    message,
    retryable: false,
  });
};

// Normalize destination hostname.

const normalizeHostname = (
  hostname: string
): string => {
  return hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.+$/, "");
};

// Determine whether a hostname is blocked.

export const isBlockedHostname = (
  hostname: string
): boolean => {
  const normalized = normalizeHostname(hostname);

  if (!normalized) {
    return true;
  }

  if (BLOCKED_HOSTNAMES.has(normalized)) {
    return true;
  }

  if (
    BLOCKED_SUFFIXES.some((suffix) =>
      normalized.endsWith(suffix)
    )
  ) {
    return true;
  }

  // Prevent resolution of single-label internal names.

  if (
    isIP(normalized) === 0 &&
    !normalized.includes(".")
  ) {
    return true;
  }

  return false;
};

// Validate public IPv4 and IPv6 addresses.

export const isPublicIPAddress = (
  address: string
): boolean => {
  try {
    // Reject scoped or malformed addresses.

    if (
      address.includes("%") ||
      !ipaddr.isValid(address)
    ) {
      return false;
    }

    const parsed = ipaddr.parse(address);

    if (parsed instanceof ipaddr.IPv4) {
      if (parsed.range() !== "unicast") {
        return false;
      }

      return !BLOCKED_IPV4_RANGES.some(
        ([network, prefix]) =>
          parsed.match(network, prefix)
      );
    }

    if (parsed instanceof ipaddr.IPv6) {
      // Reject IPv4-mapped IPv6 addresses.

      if (parsed.isIPv4MappedAddress()) {
        return false;
      }

      if (parsed.range() !== "unicast") {
        return false;
      }

      // Require globally allocated unicast space.

      if (
        !parsed.match(
          GLOBAL_IPV6_RANGE[0],
          GLOBAL_IPV6_RANGE[1]
        )
      ) {
        return false;
      }

      return !BLOCKED_IPV6_RANGES.some(
        ([network, prefix]) =>
          parsed.match(network, prefix)
      );
    }

    return false;

  } catch {
    return false;
  }
};

// Resolve DNS with a bounded waiting period.

const resolveHostname = async (
  hostname: string
): Promise<
  Array<{
    address: string;
    family: number;
  }>
> => {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      lookup(`${hostname}.`, {
        all: true,
      }),

      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          reject(
            createSecurityError(
              "DNS_TIMEOUT",
              "Destination DNS resolution timed out."
            )
          );
        }, DNS_TIMEOUT_MS);
      }),
    ]);

  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
};

// Validate and resolve an outbound HTTPS destination.

export const validateOutboundDestination = async (
  destination: string
): Promise<ValidatedDestination> => {
  let url: URL;

  try {
    url = new URL(destination);

  } catch {
    throw createSecurityError(
      "INVALID_URL",
      "Invalid destination URL."
    );
  }

  // Only HTTPS requests are supported.

  if (url.protocol !== "https:") {
    throw createSecurityError(
      "UNSUPPORTED_PROTOCOL",
      "Only HTTPS destinations are allowed."
    );
  }

  // Reject credentials embedded in URLs.

  if (url.username || url.password) {
    throw createSecurityError(
      "URL_CREDENTIALS_BLOCKED",
      "Embedded URL credentials are not allowed."
    );
  }

  if (url.hash) {
    throw createSecurityError(
      "INVALID_URL",
      "URL fragments are not allowed."
    );
  }

  // Only the standard HTTPS port is supported.

  if (url.port && url.port !== "443") {
    throw createSecurityError(
      "PORT_NOT_ALLOWED",
      "Only HTTPS port 443 is allowed."
    );
  }

  const hostname = normalizeHostname(
    url.hostname
  );

  // Block known internal hostnames.

  if (isBlockedHostname(hostname)) {
    throw createSecurityError(
      "DESTINATION_BLOCKED",
      "This destination is not allowed."
    );
  }

  // Handle direct IP address destinations.

  const ipFamily = isIP(hostname);

  if (ipFamily === 4 || ipFamily === 6) {
    if (!isPublicIPAddress(hostname)) {
      throw createSecurityError(
        "PRIVATE_IP_BLOCKED",
        "Private or reserved IP addresses are not allowed."
      );
    }

    return {
      url,
      hostname,
      address: hostname,
      family: ipFamily,
    };
  }

  // Resolve hostname to all available addresses.

  let addresses: Array<{
    address: string;
    family: number;
  }>;

  try {
    addresses = await resolveHostname(hostname);

  } catch (error) {
    if (error instanceof IntegrationError) {
      throw error;
    }

    throw createSecurityError(
      "DNS_RESOLUTION_FAILED",
      "Unable to resolve destination hostname."
    );
  }

  if (addresses.length === 0) {
    throw createSecurityError(
      "DNS_RESOLUTION_FAILED",
      "Destination has no available IP addresses."
    );
  }

  // Reject the entire destination if any DNS result
  // resolves to a private or reserved address.

  for (const record of addresses) {
    if (
      (record.family !== 4 &&
        record.family !== 6) ||
      isIP(record.address) !== record.family ||
      !isPublicIPAddress(record.address)
    ) {
      throw createSecurityError(
        "PRIVATE_IP_BLOCKED",
        "Destination resolves to a prohibited network address."
      );
    }
  }

  // Prefer IPv4 for local network compatibility.

  const selectedAddress =
    addresses.find((record) => record.family === 4) ??
    addresses[0];

  if (
    !selectedAddress ||
    (
      selectedAddress.family !== 4 &&
      selectedAddress.family !== 6
    )
  ) {
    throw createSecurityError(
      "DNS_RESOLUTION_FAILED",
      "No compatible destination address found."
    );
  }

  return {
    url,
    hostname,
    address: selectedAddress.address,
    family: selectedAddress.family,
  };
};