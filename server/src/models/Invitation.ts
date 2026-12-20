import mongoose, { type Document, Schema } from 'mongoose';
import { COLLABORATOR_ROLES, type CollaboratorRole } from '../types/domain.js';

export interface IInvitation extends Document {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  invitedBy: mongoose.Types.ObjectId;
  email: string;
  role: CollaboratorRole;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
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
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const cleaned = { ...ret };
        delete (cleaned as { tokenHash?: unknown }).tokenHash;
        delete (cleaned as { __v?: unknown }).__v;
        return cleaned;
      },
    },
  }
);

invitationSchema.index({ projectId: 1, email: 1, acceptedAt: 1 });

export const Invitation = mongoose.model<IInvitation>('Invitation', invitationSchema);
