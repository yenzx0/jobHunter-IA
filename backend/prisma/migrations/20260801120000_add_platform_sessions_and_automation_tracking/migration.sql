-- AlterTable
ALTER TABLE `Application`
  ADD COLUMN `platform` VARCHAR(80) NULL,
  ADD COLUMN `submissionMethod` VARCHAR(40) NULL,
  ADD COLUMN `submittedAt` DATETIME(3) NULL,
  ADD COLUMN `externalApplicationId` VARCHAR(191) NULL,
  ADD COLUMN `scoreSnapshot` INTEGER NULL,
  ADD COLUMN `selectedResumeName` VARCHAR(255) NULL;

-- AlterTable
ALTER TABLE `JobVacancy`
  ADD COLUMN `externalId` VARCHAR(191) NULL,
  ADD COLUMN `dedupeKey` VARCHAR(64) NULL,
  ADD COLUMN `savedAt` DATETIME(3) NULL,
  ADD COLUMN `dismissedAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `PlatformSession` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `platform` VARCHAR(40) NOT NULL,
  `encryptedState` LONGBLOB NOT NULL,
  `iv` VARBINARY(12) NOT NULL,
  `authTag` VARBINARY(16) NOT NULL,
  `encryptionVersion` INTEGER NOT NULL DEFAULT 1,
  `status` VARCHAR(30) NOT NULL DEFAULT 'CONNECTED',
  `connectedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `lastValidatedAt` DATETIME(3) NULL,
  `expiresAt` DATETIME(3) NULL,
  `lastError` VARCHAR(500) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `PlatformSession_userId_platform_key`(`userId`, `platform`),
  INDEX `PlatformSession_userId_status_idx`(`userId`, `status`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AutomationAttempt` (
  `id` VARCHAR(191) NOT NULL,
  `userId` VARCHAR(191) NOT NULL,
  `vacancyId` VARCHAR(191) NULL,
  `applicationId` VARCHAR(191) NULL,
  `platform` VARCHAR(80) NOT NULL,
  `stage` VARCHAR(40) NOT NULL,
  `status` VARCHAR(30) NOT NULL,
  `errorCode` VARCHAR(60) NULL,
  `errorMessage` VARCHAR(500) NULL,
  `jobUrl` VARCHAR(2048) NULL,
  `actionRequired` VARCHAR(500) NULL,
  `safeScreenshotPath` VARCHAR(500) NULL,
  `confirmation` JSON NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `AutomationAttempt_userId_createdAt_idx`(`userId`, `createdAt`),
  INDEX `AutomationAttempt_userId_status_idx`(`userId`, `status`),
  INDEX `AutomationAttempt_vacancyId_createdAt_idx`(`vacancyId`, `createdAt`),
  INDEX `AutomationAttempt_applicationId_createdAt_idx`(`applicationId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE UNIQUE INDEX `JobVacancy_userId_dedupeKey_key` ON `JobVacancy`(`userId`, `dedupeKey`);
CREATE INDEX `JobVacancy_userId_dismissedAt_idx` ON `JobVacancy`(`userId`, `dismissedAt`);

-- AddForeignKey
ALTER TABLE `PlatformSession` ADD CONSTRAINT `PlatformSession_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `AutomationAttempt` ADD CONSTRAINT `AutomationAttempt_userId_fkey`
  FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `AutomationAttempt` ADD CONSTRAINT `AutomationAttempt_vacancyId_fkey`
  FOREIGN KEY (`vacancyId`) REFERENCES `JobVacancy`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `AutomationAttempt` ADD CONSTRAINT `AutomationAttempt_applicationId_fkey`
  FOREIGN KEY (`applicationId`) REFERENCES `Application`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
