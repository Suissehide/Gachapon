-- AlterTable
ALTER TABLE "User" ADD COLUMN     "raidPaidCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "raidPaidDay" TIMESTAMP(3);
