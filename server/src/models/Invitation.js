import mongoose, { Schema } from 'mongoose';
import { COLLABORATOR_ROLES } from '../constants/domain.js';
const invitationSchema = new Schema({
    projectId: {
        type: Schema.Types.ObjectId,
        ref: 'Project',
        required: true,
        index: true,
    },
    invitedBy: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    email: {
        type: String,
        required: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    role: {
        type: String,
        enum: COLLABORATOR_ROLES,
        required: true,
        default: 'editor',
    },
    tokenHash: {
        type: String,
        required: true,
        unique: true,
        index: true,
    },
    expiresAt: {
        type: Date,
        required: true,
        index: true,
    },
    acceptedAt: {
        type: Date,
        default: null,
    },
}, {
    timestamps: true,
    toJSON: {
        transform(_doc, ret) {
            const cleaned = { ...ret };
            delete cleaned.tokenHash;
            delete cleaned.__v;
            return cleaned;
        },
    },
});
invitationSchema.index({ projectId: 1, email: 1, acceptedAt: 1 });
export const Invitation = mongoose.model('Invitation', invitationSchema);
