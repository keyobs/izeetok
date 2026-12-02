CREATE TABLE "Grid" (
  "key" VARCHAR(32) PRIMARY KEY,
  "numbers" INTEGER[] NOT NULL,
  "stars" INTEGER[] NOT NULL,
  "descriptor" JSONB NOT NULL,
  "featureVersion" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "OfficialHistorySnapshot" (
  "revision" VARCHAR(64) PRIMARY KEY,
  "draws" JSONB NOT NULL,
  "isCurrent" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OfficialHistorySnapshot_revision_check" CHECK ("revision" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "OfficialHistorySnapshot_draws_check" CHECK (jsonb_typeof("draws") = 'array')
);
CREATE UNIQUE INDEX "OfficialHistorySnapshot_one_current" ON "OfficialHistorySnapshot" ("isCurrent") WHERE "isCurrent" = true;
CREATE TABLE "GridEvaluation" (
  "id" UUID PRIMARY KEY,
  "gridKey" VARCHAR(32) NOT NULL REFERENCES "Grid"("key") ON DELETE RESTRICT ON UPDATE CASCADE,
  "historyRevision" VARCHAR(64) NOT NULL REFERENCES "OfficialHistorySnapshot"("revision") ON DELETE RESTRICT ON UPDATE CASCADE,
  "algorithmVersion" TEXT NOT NULL,
  "result" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "GridEvaluation_gridKey_historyRevision_algorithmVersion_key"
  ON "GridEvaluation" ("gridKey", "historyRevision", "algorithmVersion");
CREATE INDEX "GridEvaluation_historyRevision_idx" ON "GridEvaluation" ("historyRevision");
ALTER TABLE "Grid" ADD CONSTRAINT "Grid_key_check"
  CHECK ("key" = array_to_string("numbers", ',') || '|' || array_to_string("stars", ','));

ALTER TABLE "Grid" ADD CONSTRAINT "Grid_numbers_check"
CHECK ((
    cardinality("numbers") = 5
    AND array_ndims("numbers") = 1
    AND array_lower("numbers", 1) = 1
    AND "numbers"[1] >= 1
    AND "numbers"[1] < "numbers"[2]
    AND "numbers"[2] < "numbers"[3]
    AND "numbers"[3] < "numbers"[4]
    AND "numbers"[4] < "numbers"[5]
    AND "numbers"[5] <= 50
) IS TRUE);

ALTER TABLE "Grid" ADD CONSTRAINT "Grid_stars_check"
CHECK ((
    cardinality("stars") = 2
    AND array_ndims("stars") = 1
    AND array_lower("stars", 1) = 1
    AND "stars"[1] >= 1
    AND "stars"[1] < "stars"[2]
    AND "stars"[2] <= 12
) IS TRUE);

