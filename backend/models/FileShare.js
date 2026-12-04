
import mongoose from "mongoose";

const fileShareSchema = new mongoose.Schema(
    {
        fileId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "File",
            required: true
        },

        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        recipientId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        permission: {
            type: String,
            enum: ["view_only", "view_download"],
            required: true
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

// One share record per file-recipient pair
fileShareSchema.index(
    { fileId: 1, recipientId: 1 },
    { unique: true }
);

const FileShare = mongoose.model("FileShare", fileShareSchema);

export default FileShare;
