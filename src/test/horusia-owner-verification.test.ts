import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ownerVerificationMigration = readFileSync(
  resolve(process.cwd(), "drizzle/migrations/0002_require_verified_owner_signup.sql"),
  "utf8",
)
  .replace(/\s+/g, " ")
  .toLowerCase();

describe("HORUSIA owner access", () => {
  it("grants owner access only to the confirmed designated email", () => {
    expect(ownerVerificationMigration).toContain("new.email_confirmed_at is not null");
    expect(ownerVerificationMigration).toContain(
      "pg_catalog.lower(new.email) = 'dooleyallie56@gmail.com'",
    );
    expect(ownerVerificationMigration).toContain("after update of email_confirmed_at on auth.users");
    expect(ownerVerificationMigration).toContain(
      "old.email_confirmed_at is null and new.email_confirmed_at is not null",
    );
  });
});