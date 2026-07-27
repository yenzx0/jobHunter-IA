-- AlterTable
ALTER TABLE `application` ADD COLUMN `vacancyId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `vacancyanalysis` ADD COLUMN `vacancyId` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `JobVacancy` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(160) NOT NULL,
    `company` VARCHAR(120) NOT NULL,
    `platform` VARCHAR(80) NULL,
    `location` VARCHAR(160) NULL,
    `workModel` VARCHAR(30) NULL,
    `jobUrl` VARCHAR(2048) NULL,
    `description` TEXT NOT NULL,
    `publishedAt` DATETIME(3) NULL,
    `status` VARCHAR(40) NOT NULL DEFAULT 'FOUND',
    `compatibilityScore` INTEGER NULL,
    `recommended` BOOLEAN NULL,
    `userId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `JobVacancy_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `JobVacancy_userId_status_idx`(`userId`, `status`),
    INDEX `JobVacancy_userId_compatibilityScore_idx`(`userId`, `compatibilityScore`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AuditLog` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `actionType` VARCHAR(80) NOT NULL,
    `entityType` VARCHAR(50) NOT NULL,
    `entityId` VARCHAR(191) NULL,
    `platform` VARCHAR(80) NULL,
    `status` VARCHAR(30) NOT NULL,
    `summary` VARCHAR(500) NOT NULL,
    `metadata` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `AuditLog_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `AuditLog_userId_actionType_idx`(`userId`, `actionType`),
    INDEX `AuditLog_userId_status_idx`(`userId`, `status`),
    INDEX `AuditLog_userId_entityType_entityId_idx`(`userId`, `entityType`, `entityId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Application_vacancyId_idx` ON `Application`(`vacancyId`);

-- CreateIndex
CREATE INDEX `VacancyAnalysis_vacancyId_idx` ON `VacancyAnalysis`(`vacancyId`);

-- AddForeignKey
ALTER TABLE `Application` ADD CONSTRAINT `Application_vacancyId_fkey` FOREIGN KEY (`vacancyId`) REFERENCES `JobVacancy`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VacancyAnalysis` ADD CONSTRAINT `VacancyAnalysis_vacancyId_fkey` FOREIGN KEY (`vacancyId`) REFERENCES `JobVacancy`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `JobVacancy` ADD CONSTRAINT `JobVacancy_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AuditLog` ADD CONSTRAINT `AuditLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
