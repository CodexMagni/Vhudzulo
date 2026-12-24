-- Keyword search over the words of a listing (SRCH-1). The query must use exactly this expression.
CREATE INDEX "Property_words" ON "Property" USING gin (to_tsvector('english', "title" || ' ' || "description"));
