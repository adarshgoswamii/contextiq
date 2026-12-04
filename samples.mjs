import { makeDocument } from "./retrieval.mjs";

export const samples = [
  makeDocument(1, "Incident response handbook", `The on-call engineer acknowledges an incident within ten minutes. The on-call engineer opens an incident channel, records the severity and starts a timeline. For customer-facing outages, the communications lead publishes updates every thirty minutes.

After recovery, the incident lead writes a review within five working days. The review includes customer impact, contributing factors and specific follow-up actions. The team assigns an owner and due date to each action.`),
  makeDocument(2, "Database backup procedure", `The platform team creates an encrypted PostgreSQL backup every night at 02:00 UTC. Database backup retention is thirty days. Backup access is restricted to the database operations group.

The database team tests restoration monthly in an isolated staging environment. They compare row counts and verify critical queries before signing off. Production restoration requires the incident lead to approve the recovery window.`),
  makeDocument(3, "Supplier onboarding policy", `Before purchasing from a new supplier, Procurement creates a supplier record and checks tax registration and payment details. A second buyer approves the record before the first purchase order is issued.

Changes to bank details require independent verification using a previously known contact. Procurement holds payment until the new details have been verified. Store the approval record with the supplier profile.`),
];
