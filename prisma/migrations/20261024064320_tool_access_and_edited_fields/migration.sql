-- CreateEnum
CREATE TYPE "ToolAccess" AS ENUM ('PUBLIC', 'FREE', 'PAID');

-- AlterTable
ALTER TABLE "tool_categories" ADD COLUMN     "editedFields" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "tools" ADD COLUMN     "access" "ToolAccess" NOT NULL DEFAULT 'PUBLIC',
ADD COLUMN     "editedFields" TEXT[] DEFAULT ARRAY[]::TEXT[];
