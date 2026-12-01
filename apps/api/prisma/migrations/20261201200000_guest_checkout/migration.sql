-- Guest checkout (ADR 0005). A Guest is an anonymous user (Better Auth `anonymous` plugin), which may never be an Admin.
ALTER TABLE "user" ADD COLUMN "isAnonymous" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "user" ADD CONSTRAINT "user_anonymous_not_admin" CHECK (NOT ("isAnonymous" AND "role" = 'admin'));

-- Each Order keeps the contact it was placed with. Existing Orders take the account's email, and its phone, else the recipient's.
ALTER TABLE "order" ADD COLUMN "contactEmail" TEXT, ADD COLUMN "contactPhone" TEXT;
UPDATE "order" o SET "contactEmail" = u."email", "contactPhone" = COALESCE(u."phone", o."phone")
FROM "user" u WHERE u."id" = o."userId";
ALTER TABLE "order" ALTER COLUMN "contactEmail" SET NOT NULL, ALTER COLUMN "contactPhone" SET NOT NULL;
