-- AlterTable
ALTER TABLE `vacancyanalysis` ADD COLUMN `model` VARCHAR(120) NULL,
    ADD COLUMN `promptVersion` VARCHAR(80) NULL,
    ADD COLUMN `selectedChunkIds` JSON NULL;

-- CreateTable
CREATE TABLE `KnowledgeDocument` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` VARCHAR(1000) NULL,
    `documentType` VARCHAR(50) NOT NULL,
    `sourceType` VARCHAR(40) NOT NULL,
    `sourceName` VARCHAR(255) NULL,
    `originalText` MEDIUMTEXT NOT NULL,
    `visibility` VARCHAR(30) NOT NULL,
    `contentHash` VARCHAR(64) NOT NULL,
    `status` VARCHAR(30) NOT NULL DEFAULT 'READY',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `KnowledgeDocument_userId_documentType_idx`(`userId`, `documentType`),
    INDEX `KnowledgeDocument_userId_visibility_idx`(`userId`, `visibility`),
    INDEX `KnowledgeDocument_userId_createdAt_idx`(`userId`, `createdAt`),
    UNIQUE INDEX `KnowledgeDocument_userId_contentHash_key`(`userId`, `contentHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `KnowledgeChunk` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `documentId` VARCHAR(191) NOT NULL,
    `content` TEXT NOT NULL,
    `normalizedContent` TEXT NOT NULL,
    `contentHash` VARCHAR(64) NOT NULL,
    `category` VARCHAR(50) NOT NULL,
    `sourceLabel` VARCHAR(255) NULL,
    `confidence` VARCHAR(30) NOT NULL,
    `visibility` VARCHAR(30) NOT NULL,
    `allowedUses` JSON NOT NULL,
    `metadata` JSON NULL,
    `keywords` JSON NOT NULL,
    `embedding` LONGBLOB NULL,
    `embeddingModel` VARCHAR(120) NULL,
    `embeddingDimensions` INTEGER NULL,
    `chunkIndex` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `KnowledgeChunk_userId_category_idx`(`userId`, `category`),
    INDEX `KnowledgeChunk_userId_visibility_idx`(`userId`, `visibility`),
    INDEX `KnowledgeChunk_userId_confidence_idx`(`userId`, `confidence`),
    INDEX `KnowledgeChunk_documentId_idx`(`documentId`),
    UNIQUE INDEX `KnowledgeChunk_documentId_chunkIndex_key`(`documentId`, `chunkIndex`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ApplicationAnswer` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `normalizedQuestion` VARCHAR(2000) NOT NULL,
    `questionHash` VARCHAR(64) NOT NULL,
    `originalQuestion` VARCHAR(2000) NOT NULL,
    `answerType` VARCHAR(30) NOT NULL,
    `answerValue` TEXT NOT NULL,
    `category` VARCHAR(40) NOT NULL,
    `confidence` VARCHAR(30) NOT NULL,
    `allowedAutoSubmit` BOOLEAN NOT NULL DEFAULT false,
    `sensitive` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ApplicationAnswer_userId_category_idx`(`userId`, `category`),
    INDEX `ApplicationAnswer_userId_active_idx`(`userId`, `active`),
    UNIQUE INDEX `ApplicationAnswer_userId_questionHash_key`(`userId`, `questionHash`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AutomationSettings` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `mode` VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    `minimumCompatibility` INTEGER NOT NULL DEFAULT 60,
    `maximumApplicationsPerDay` INTEGER NOT NULL DEFAULT 10,
    `allowedRoles` JSON NOT NULL,
    `excludedRoles` JSON NOT NULL,
    `allowedLocations` JSON NOT NULL,
    `allowedWorkModes` JSON NOT NULL,
    `allowedEmploymentTypes` JSON NOT NULL,
    `minimumSalary` INTEGER NULL,
    `allowUnknownSalary` BOOLEAN NOT NULL DEFAULT true,
    `allowNightShift` BOOLEAN NOT NULL DEFAULT false,
    `allowTravel` BOOLEAN NOT NULL DEFAULT false,
    `allowRelocation` BOOLEAN NOT NULL DEFAULT false,
    `requireReviewForOpenQuestions` BOOLEAN NOT NULL DEFAULT true,
    `requireReviewBeforeSubmission` BOOLEAN NOT NULL DEFAULT true,
    `active` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AutomationSettings_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ResumeVersion` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `sourceResumeId` VARCHAR(191) NULL,
    `name` VARCHAR(200) NOT NULL,
    `targetRole` VARCHAR(160) NULL,
    `language` VARCHAR(10) NOT NULL DEFAULT 'pt-BR',
    `structuredContent` JSON NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `isDefault` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ResumeVersion_userId_isDefault_idx`(`userId`, `isDefault`),
    INDEX `ResumeVersion_userId_isActive_idx`(`userId`, `isActive`),
    INDEX `ResumeVersion_sourceResumeId_idx`(`sourceResumeId`),
    UNIQUE INDEX `ResumeVersion_userId_name_version_key`(`userId`, `name`, `version`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `KnowledgeDocument` ADD CONSTRAINT `KnowledgeDocument_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeChunk` ADD CONSTRAINT `KnowledgeChunk_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `KnowledgeChunk` ADD CONSTRAINT `KnowledgeChunk_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `KnowledgeDocument`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ApplicationAnswer` ADD CONSTRAINT `ApplicationAnswer_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `AutomationSettings` ADD CONSTRAINT `AutomationSettings_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ResumeVersion` ADD CONSTRAINT `ResumeVersion_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ResumeVersion` ADD CONSTRAINT `ResumeVersion_sourceResumeId_fkey` FOREIGN KEY (`sourceResumeId`) REFERENCES `Resume`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
