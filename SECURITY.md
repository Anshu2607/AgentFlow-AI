# Security Policy

## Supported Versions

| Version | Security support |
|---|---|
| Latest 1.x release | Best effort |
| Older development snapshots | Not supported |

## Reporting a Vulnerability

Please report security vulnerabilities privately using GitHub's private vulnerability reporting feature, where enabled.

Alternatively, contact the repository maintainer through the contact information provided on their GitHub profile.

Do not publicly disclose exploitable vulnerabilities, authentication tokens, database credentials, encryption keys or other sensitive information through public GitHub issues.

A vulnerability report should include:

- A description of the vulnerability.
- The affected component or endpoint.
- Steps to reproduce the issue safely.
- Potential security impact.
- Suggested remediation, if available.

## Responsible Disclosure

Security researchers are requested to avoid accessing other users' information, disrupting deployed services, performing destructive operations or publicly disclosing sensitive details before remediation.

The maintainer will review legitimate reports on a best-effort basis.

## Application Security

AgentFlow AI incorporates security controls including:

- JWT-based authentication.
- Access and refresh token handling.
- Resource ownership validation.
- Password hashing.
- Encrypted integration credential storage.
- Webhook signature verification.
- Request validation.
- API rate limiting.
- Browser origin validation.
- Secure production error handling.
- Restricted external credential destinations.

These controls do not imply independent security certification or guarantee the absence of vulnerabilities.

## Secret Management

Production credentials must be maintained using secure hosting environment variables.

Never commit:

- Actual environment configuration files.
- Database connection credentials.
- JWT signing secrets.
- AI provider API keys.
- Credential encryption keys.
- Private certificates or authentication tokens.

## Commercial Usage

Security reporting does not grant commercial usage or redistribution rights. Refer to LICENSE and COPYRIGHT.md for applicable terms.