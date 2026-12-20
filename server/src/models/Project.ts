import mongoose, { type Document, Schema } from 'mongoose';
import {
  COLLABORATOR_ROLES,
  PROJECT_VISIBILITIES,
  SUPPORTED_LANGUAGES,
  type CollaboratorRole,
  type ProjectVisibility,
  type SupportedLanguage,
} from '../types/domain.js';

export interface ICollaborator {
  user: mongoose.Types.ObjectId;
  role: CollaboratorRole;
  addedAt: Date;
}

export interface IProject extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  description: string;
  owner: mongoose.Types.ObjectId;
  language: SupportedLanguage;
  visibility: ProjectVisibility;
  templateId?: string;
  collaborators: ICollaborator[];
  lastOpenedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const collaboratorSchema = new Schema<ICollaborator>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: COLLABORATOR_ROLES,
      required: true,
      default: 'editor',
    },
    addedAt: {
      type: Date,
      default: () => new Date(),
    },
  },
  { _id: false }
);

const projectSchema = new Schema<IProject>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 500,
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    language: {
      type: String,
      enum: SUPPORTED_LANGUAGES,
      required: true,
      default: 'javascript',
    },
    visibility: {
      type: String,
      enum: PROJECT_VISIBILITIES,
      required: true,
      default: 'private',
    },
    templateId: {
      type: String,
      trim: true,
      maxlength: 64,
    },
    collaborators: {
      type: [collaboratorSchema],
      default: [],
    },
    lastOpenedAt: {
      type: Date,
      default: () => new Date(),
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const cleaned = { ...ret };
        delete (cleaned as { __v?: unknown }).__v;
        return cleaned;
      },
    },
  }
);

projectSchema.index({ owner: 1, updatedAt: -1 });
projectSchema.index({ 'collaborators.user': 1, updatedAt: -1 });
projectSchema.index({ visibility: 1, updatedAt: -1 });
projectSchema.index({ owner: 1, name: 1 });

export const Project = mongoose.model<IProject>('Project', projectSchema);
