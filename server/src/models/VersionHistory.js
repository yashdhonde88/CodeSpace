import mongoose, { Schema } from 'mongoose';
const versionHistorySchema = new Schema({
    projectId: {
        type: Schema.Types.ObjectId,
        ref: 'Project',
        required: true,
        index: true,
    },
    fileId: {
        type: Schema.Types.ObjectId,
        ref: 'File',
        required: true,
        index: true,
    },
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    content: {
        type: String,
        required: true,
        maxlength: 2_000_000,
    },
    contentHash: {
        type: String,
        required: true,
        index: true,
    },
    message: {
        type: String,
        default: 'Manual snapshot',
        trim: true,
        maxlength: 200,
    },
}, {
    timestamps: true,
    toJSON: {
        transform(_doc, ret) {
            const cleaned = { ...ret };
            delete cleaned.__v;
            return cleaned;
        },
    },
});
versionHistorySchema.index({ fileId: 1, createdAt: -1 });
versionHistorySchema.index({ projectId: 1, fileId: 1, createdAt: -1 });
export const VersionHistory = mongoose.model('VersionHistory', versionHistorySchema);
