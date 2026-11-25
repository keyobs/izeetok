-- CreateTable
CREATE TABLE "GridPlay" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "gridId" UUID,
    "drawDate" DATE NOT NULL,
    "numbers" INTEGER[],
    "stars" INTEGER[],
    "declaredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GridPlay_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GridPlay_userId_drawDate_idx" ON "GridPlay"("userId", "drawDate");

-- CreateIndex
CREATE INDEX "GridPlay_gridId_drawDate_idx" ON "GridPlay"("gridId", "drawDate");

-- AddForeignKey
ALTER TABLE "GridPlay" ADD CONSTRAINT "GridPlay_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GridPlay" ADD CONSTRAINT "GridPlay_gridId_fkey" FOREIGN KEY ("gridId") REFERENCES "SavedGrid"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Apply the same canonical number constraints to participation snapshots.
ALTER TABLE "GridPlay" ADD CONSTRAINT "GridPlay_numbers_check"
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

ALTER TABLE "GridPlay" ADD CONSTRAINT "GridPlay_stars_check"
CHECK ((
    cardinality("stars") = 2
    AND array_ndims("stars") = 1
    AND array_lower("stars", 1) = 1
    AND "stars"[1] >= 1
    AND "stars"[1] < "stars"[2]
    AND "stars"[2] <= 12
) IS TRUE);

