-- CreateTable
CREATE TABLE "WeeklyChallengeClear" (
    "userId" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "flawless" BOOLEAN NOT NULL,
    "capsules" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeeklyChallengeClear_pkey" PRIMARY KEY ("userId","weekKey")
);

-- AddForeignKey
ALTER TABLE "WeeklyChallengeClear" ADD CONSTRAINT "WeeklyChallengeClear_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
