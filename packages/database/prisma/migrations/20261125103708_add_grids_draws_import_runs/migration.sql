-- CreateEnum
CREATE TYPE "ImportStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateTable
CREATE TABLE "Draw" (
    "id" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "numbers" INTEGER[],
    "stars" INTEGER[],
    "jackpot" DECIMAL(14,2),
    "source" TEXT NOT NULL DEFAULT 'fdj-csv',
    "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Draw_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedGrid" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT,
    "numbers" INTEGER[],
    "stars" INTEGER[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SavedGrid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRun" (
    "id" UUID NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'fdj-csv',
    "status" "ImportStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "insertedCount" INTEGER NOT NULL DEFAULT 0,
    "updatedCount" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "ImportRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Draw_date_key" ON "Draw"("date");

-- CreateIndex
CREATE INDEX "SavedGrid_userId_createdAt_idx" ON "SavedGrid"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ImportRun_startedAt_idx" ON "ImportRun"("startedAt");

-- AddForeignKey
ALTER TABLE "SavedGrid" ADD CONSTRAINT "SavedGrid_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Store the same canonical grids as the domain: sorted, distinct and in range.
ALTER TABLE "SavedGrid" ADD CONSTRAINT "SavedGrid_numbers_check"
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

ALTER TABLE "SavedGrid" ADD CONSTRAINT "SavedGrid_stars_check"
CHECK ((
    cardinality("stars") = 2
    AND array_ndims("stars") = 1
    AND array_lower("stars", 1) = 1
    AND "stars"[1] >= 1
    AND "stars"[1] < "stars"[2]
    AND "stars"[2] <= 12
) IS TRUE);

ALTER TABLE "Draw" ADD CONSTRAINT "Draw_numbers_check"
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

ALTER TABLE "Draw" ADD CONSTRAINT "Draw_stars_check"
CHECK ((
    cardinality("stars") = 2
    AND array_ndims("stars") = 1
    AND array_lower("stars", 1) = 1
    AND "stars"[1] >= 1
    AND "stars"[1] < "stars"[2]
    AND "stars"[2] <= 12
) IS TRUE);

ALTER TABLE "Draw" ADD CONSTRAINT "Draw_jackpot_check"
CHECK ("jackpot" IS NULL OR "jackpot" >= 0);

ALTER TABLE "ImportRun" ADD CONSTRAINT "ImportRun_counts_check"
CHECK ("insertedCount" >= 0 AND "updatedCount" >= 0);
