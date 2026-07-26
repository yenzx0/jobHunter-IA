-- AlterTable
ALTER TABLE `user` ADD COLUMN `bio` TEXT NULL,
    ADD COLUMN `city` VARCHAR(160) NULL,
    ADD COLUMN `desiredRole` VARCHAR(160) NULL,
    ADD COLUMN `experienceSummary` TEXT NULL,
    ADD COLUMN `githubUrl` VARCHAR(500) NULL,
    ADD COLUMN `linkedinUrl` VARCHAR(500) NULL,
    ADD COLUMN `skills` TEXT NULL,
    ADD COLUMN `workPreference` VARCHAR(30) NULL;

-- CreateTable
CREATE TABLE `Resume` (
    `id` VARCHAR(191) NOT NULL,
    `originalName` VARCHAR(255) NOT NULL,
    `mimeType` VARCHAR(100) NOT NULL,
    `size` INTEGER NOT NULL,
    `data` LONGBLOB NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Resume_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `VacancyAnalysis` (
    `id` VARCHAR(191) NOT NULL,
    `role` VARCHAR(160) NOT NULL,
    `company` VARCHAR(120) NOT NULL,
    `jobUrl` VARCHAR(2048) NULL,
    `description` TEXT NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'PENDING',
    `result` JSON NULL,
    `error` TEXT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `VacancyAnalysis_userId_createdAt_idx`(`userId`, `createdAt`),
    INDEX `VacancyAnalysis_userId_status_idx`(`userId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Resume` ADD CONSTRAINT `Resume_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `VacancyAnalysis` ADD CONSTRAINT `VacancyAnalysis_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
