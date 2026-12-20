import mongoose, { Schema } from 'mongoose';
const sessionSchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    tokenHash: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    userAgent: {
        type: String,
        default: '',
        maxlength: 512,
    },
    ipAddress: {
        type: String,
        default: '',
        maxlength: 128,
    },
    expiresAt: {
        type: Date,
        required: true,
    },
    revokedAt: {
        type: Date,
        default: null,
    },
    replacedByTokenHash: {
        type: String,
        default: null,
    },
}, { timestamps: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
sessionSchema.index({ userId: 1, revokedAt: 1 });
export const Session = mongoose.model('Session', sessionSchema);
