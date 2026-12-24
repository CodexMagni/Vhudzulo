-- What a person says about themselves after signing up.
ALTER TABLE "User" ADD COLUMN "welcomedAt" TIMESTAMPTZ, ADD COLUMN "lookingFor" "ListingCategory", ADD COLUMN "lookingInId" UUID;
ALTER TABLE "User" ADD CONSTRAINT "User_lookingInId_fkey" FOREIGN KEY ("lookingInId") REFERENCES "Province"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- People who already have an account are not asked again.
UPDATE "User" SET "welcomedAt" = "createdAt";

-- Comments directly under a property.
ALTER TABLE "Comment" ADD COLUMN "propertyId" UUID;
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Comment_propertyId_createdAt_idx" ON "Comment"("propertyId", "createdAt");
ALTER TABLE "Comment" DROP CONSTRAINT "Comment_one_place";
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_one_place" CHECK (num_nonnulls("reviewId", "discussionId", "propertyId") = 1);
