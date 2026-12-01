-- AlterTable
ALTER TABLE "User" ADD COLUMN     "prestigeRank" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PrestigeArchive" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrestigeArchive_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PrestigeArchive_userId_idx" ON "PrestigeArchive"("userId");

-- AddForeignKey
ALTER TABLE "PrestigeArchive" ADD CONSTRAINT "PrestigeArchive_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
