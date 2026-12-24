-- Rules from section 6 that the Prisma schema cannot express.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Every listing (and development) belongs to one agency OR one private provider, never both.
ALTER TABLE "Property" ADD CONSTRAINT "Property_one_owner"
  CHECK (num_nonnulls("agencyId", "providerProfileId") = 1);
ALTER TABLE "Development" ADD CONSTRAINT "Development_one_owner"
  CHECK (num_nonnulls("agencyId", "providerProfileId") = 1);

ALTER TABLE "Property" ADD CONSTRAINT "Property_price_positive" CHECK ("price" > 0);
ALTER TABLE "Property" ADD CONSTRAINT "Property_rental_period"
  CHECK (("category" = 'RENT') = ("rentalPeriod" IS NOT NULL));

-- One active membership per user and agency; ended memberships stay as history.
CREATE UNIQUE INDEX "AgencyMembership_one_active"
  ON "AgencyMembership" ("agencyId", "userId") WHERE "status" = 'ACTIVE';

-- One cover photo per listing.
CREATE UNIQUE INDEX "PropertyMedia_one_cover" ON "PropertyMedia" ("propertyId") WHERE "isCover";

-- Emails are compared without case.
CREATE UNIQUE INDEX "User_email_lower" ON "User" (lower("email"));

-- Public references such as VHU-10482 start above 10000.
ALTER SEQUENCE "Property_number_seq" RESTART WITH 10001;

-- Search text.
CREATE INDEX "Property_title_trgm" ON "Property" USING gin ("title" gin_trgm_ops);
CREATE INDEX "Suburb_name_trgm" ON "Suburb" USING gin ("name" gin_trgm_ops);
CREATE INDEX "City_name_trgm" ON "City" USING gin ("name" gin_trgm_ops);

-- History is append-only, even for the application's own database user.
CREATE FUNCTION refuse_history_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% records cannot be changed or deleted', TG_TABLE_NAME;
END $$;

CREATE TRIGGER "AuditLog_append_only" BEFORE UPDATE OR DELETE ON "AuditLog"
  FOR EACH ROW EXECUTE FUNCTION refuse_history_change();
CREATE TRIGGER "ListingDecision_append_only" BEFORE UPDATE OR DELETE ON "ListingDecision"
  FOR EACH ROW EXECUTE FUNCTION refuse_history_change();
