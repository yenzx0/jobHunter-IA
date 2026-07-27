-- AlterTable
ALTER TABLE `application` ADD COLUMN `interviewAt` DATETIME(3) NULL,
    ADD COLUMN `preparation` JSON NULL;
