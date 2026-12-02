-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "SkillEffectType" ADD VALUE 'STREAK_SHIELD';
ALTER TYPE "SkillEffectType" ADD VALUE 'ORDER_GOLD_BONUS';
ALTER TYPE "SkillEffectType" ADD VALUE 'WANDERER_LOOT_BONUS';
ALTER TYPE "SkillEffectType" ADD VALUE 'QUEST_REWARD_BONUS';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "streakShieldUsedAt" TIMESTAMP(3);
