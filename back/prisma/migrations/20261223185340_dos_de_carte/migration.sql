-- AlterTable
ALTER TABLE "User" ADD COLUMN     "cardBack" TEXT;

-- CreateTable
CREATE TABLE "UserCardBack" (
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "UserCardBack_pkey" PRIMARY KEY ("userId","code")
);

-- AddForeignKey
ALTER TABLE "UserCardBack" ADD CONSTRAINT "UserCardBack_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
