
import mongoose from "mongoose";
import File from "../models/File.js";
import User from "../models/User.js";
import FileShare from "../models/FileShare.js";

import { readDecryptedFile } from "../services/fileService.js";
import { recordAudit } from "../services/auditService.js";

// SHARE A FILE
export const shareFile = async (req, res) => {
    try {
        const { email, permission } = req.body;
        const fileId = req.params.id;
        const ownerId = req.user.id;

        if (!mongoose.isValidObjectId(fileId)) {
            return res.status(400).json({
                message: "Invalid file ID"
            });
        }

        if (!email || !["view_only", "view_download"].includes(permission)) {
            return res.status(400).json({
                message: "Valid recipient email and permission are required"
            });
        }

        // Confirm that the logged-in user owns this file
        const file = await File.findOne({
            _id: fileId,
            ownerId
        });

        if (!file) {
            return res.status(404).json({
                message: "File not found or access denied"
            });
        }

        // Find recipient using registered email
        const recipient = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!recipient) {
            return res.status(404).json({
                message: "Recipient account not found"
            });
        }

        if (recipient._id.toString() === ownerId.toString()) {
            return res.status(400).json({
                message: "You cannot share a file with yourself"
            });
        }

        // Create new share or reactivate/update existing share
        const share = await FileShare.findOneAndUpdate(
            {
                fileId: file._id,
                recipientId: recipient._id
            },
            {
                $set: {
                    ownerId,
                    permission,
                    isActive: true
                }
            },
            {
                new: true,
                upsert: true,
                runValidators: true,
                setDefaultsOnInsert: true
            }
        );

        // AUDIT LOG: FILE SHARE
        await recordAudit(req, {
            action: "FILE_SHARE",
            resourceId: file._id,
            message: "Owner shared a file with another student",
            metadata: {
                recipientEmail: recipient.email,
                permission: share.permission
            }
        });

        res.status(201).json({
            message: "File shared successfully",
            share: {
                id: share._id,
                fileId: file._id,
                recipient: recipient.email,
                permission: share.permission
            }
        });

    } catch (error) {
        console.error("Share file error:", error);

        res.status(500).json({
            message: "Could not share file"
        });
    }
};


// GET FILES SHARED WITH LOGGED-IN USER
export const getSharedWithMe = async (req, res) => {
    try {
        const shares = await FileShare.find({
            recipientId: req.user.id,
            isActive: true
        })
        .populate({
            path: "fileId",
            select: "originalName size mimeType createdAt ownerId",
            populate: {
                path: "ownerId",
                select: "name email"
            }
        })
        .sort({ createdAt: -1 });

        const sharedFiles = shares
            .filter(share => share.fileId && share.fileId.ownerId)
            .map(share => ({
                shareId: share._id,
                fileId: share.fileId._id,
                name: share.fileId.originalName,
                size: share.fileId.size,
                mimeType: share.fileId.mimeType,
                permission: share.permission,
                sharedAt: share.createdAt,
                owner: {
                    name: share.fileId.ownerId.name,
                    email: share.fileId.ownerId.email
                }
            }));

        res.status(200).json({
            count: sharedFiles.length,
            files: sharedFiles
        });

    } catch (error) {
        console.error("Shared files error:", error);

        res.status(500).json({
            message: "Could not retrieve shared files"
        });
    }
};


// DOWNLOAD A FILE SHARED WITH THE LOGGED-IN USER
export const downloadSharedFile = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.shareId)) {
            return res.status(400).json({
                message: "Invalid share ID"
            });
        }

        const share = await FileShare.findOne({
            _id: req.params.shareId,
            recipientId: req.user.id,
            permission: "view_download",
            isActive: true
        });

        if (!share) {
            // AUDIT LOG: UNAUTHORIZED ACCESS
            await recordAudit(req, {
                action: "ACCESS_DENIED",
                success: false,
                message: "User attempted an unauthorized shared-file download",
                metadata: {
                    shareId: req.params.shareId
                }
            });

            return res.status(404).json({
                message: "Shared file not found or download not permitted"
            });
        }

        // Confirm file still exists and belongs to the recorded owner
        const file = await File.findOne({
            _id: share.fileId,
            ownerId: share.ownerId
        });

        if (!file) {
            return res.status(404).json({
                message: "Shared file is no longer available"
            });
        }

        const decryptedBuffer = await readDecryptedFile(
            file.storageKey,
            file.iv,
            file.authTag
        );

        // AUDIT LOG: SUCCESSFUL SHARED DOWNLOAD
        await recordAudit(req, {
            action: "SHARED_FILE_DOWNLOAD",
            resourceId: file._id,
            message: "Recipient downloaded a shared file"
        });

        const safeName = file.originalName.replace(
            /[\r\n"\\]/g,
            "_"
        );

        res.setHeader("Content-Type", file.mimeType);
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${safeName}"`
        );
        res.setHeader("X-Content-Type-Options", "nosniff");

        res.send(decryptedBuffer);

    } catch (error) {
        console.error("Shared download error:", error);

        res.status(500).json({
            message: "Shared file download failed"
        });
    }
};


// REVOKE ACCESS TO A FILE
export const revokeFileAccess = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.shareId)) {
            return res.status(400).json({
                message: "Invalid share ID"
            });
        }

        const share = await FileShare.findOneAndUpdate(
            {
                _id: req.params.shareId,
                ownerId: req.user.id,
                isActive: true
            },
            {
                $set: {
                    isActive: false
                }
            },
            {
                new: true
            }
        );

        if (!share) {
            return res.status(404).json({
                message: "Share not found or access already revoked"
            });
        }

        // AUDIT LOG: SHARE REVOKED
        await recordAudit(req, {
            action: "SHARE_REVOKED",
            resourceId: share.fileId,
            message: "Owner revoked shared-file access",
            metadata: {
                shareId: share._id
            }
        });

        res.status(200).json({
            message: "File access revoked successfully"
        });

    } catch (error) {
        console.error("Revoke access error:", error);

        res.status(500).json({
            message: "Could not revoke file access"
        });
    }
};


// GET FILES SHARED BY LOGGED-IN USER
export const getMyShares = async (req, res) => {
    try {
        const shares = await FileShare.find({
            ownerId: req.user.id
        })
        .populate("fileId", "originalName")
        .populate("recipientId", "name email")
        .sort({ createdAt: -1 });

        const result = shares
            .filter(share => share.fileId && share.recipientId)
            .map(share => ({
                id: share._id,
                fileId: share.fileId._id,
                fileName: share.fileId.originalName,
                recipientName: share.recipientId.name,
                recipientEmail: share.recipientId.email,
                permission: share.permission,
                isActive: share.isActive,
                sharedAt: share.createdAt
            }));

        res.status(200).json({
            count: result.length,
            shares: result
        });

    } catch (error) {
        console.error("My shares error:", error);

        res.status(500).json({
            message: "Could not retrieve your shares"
        });
    }
};
