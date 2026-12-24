-- AlterTable
ALTER TABLE "User" ADD COLUMN     "machine" TEXT;

-- CreateTable
CREATE TABLE "UserMachine" (
    "userId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "seenAt" TIMESTAMP(3),

    CONSTRAINT "UserMachine_pkey" PRIMARY KEY ("userId","code")
);

-- AddForeignKey
ALTER TABLE "UserMachine" ADD CONSTRAINT "UserMachine_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
