# Brightwater Labs Incident Runbook

Owner: Platform team. Last reviewed October 2, 2026.

## Severity levels

- **SEV1:** the product is down or customer data is at risk. Page the on-call engineer immediately.
- **SEV2:** a major feature is broken for many customers. Page on-call within 15 minutes.
- **SEV3:** a minor issue with a workaround. Open a ticket; no page.

## Declaring an incident

Anyone can declare an incident. Post in the #incidents channel with the severity and a one-line description, then start an incident doc from the template.

## Roles

Every SEV1 and SEV2 has an incident commander, who coordinates, and a communications lead, who updates the status page. One person must not hold both roles during a SEV1.

## Customer communication

For SEV1 incidents, the status page must be updated within 30 minutes of declaring the incident and at least every hour until resolved.

## After the incident

A written postmortem is due within 5 business days of resolving any SEV1 or SEV2. Postmortems are blameless.
