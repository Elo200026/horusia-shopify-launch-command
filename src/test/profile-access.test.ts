import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const profileAccessMigration = readFileSync(
  resolve(process.cwd(), "drizzle/migrations/0003_restrict_profile_reads_to_owner.sql"),
  "utf8",
)
  .replace(/\s+/g, " ")
  .toLowerCase();

describe("profile access", () => {
  it("limits profile reads to the authenticated user's own record", () => {
    expect(profileAccessMigration).toContain(
      'alter policy "profiles_select_auth" on public.profiles using ((select auth.uid()) = id)',
    );
    expect(profileAccessMigration).not.toContain("using (true)");
  });
});