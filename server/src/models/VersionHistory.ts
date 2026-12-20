import mongoose, { type Document, Schema } from 'mongoose';

export interface IVersionHistory extends Document {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  fileId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  content: string;
  contentHash: string;
  message: string;
  createdAt: Date;
  updatedAt: Date;
}

const versionHistorySchema = new Schema<IVersionHistory>(
  {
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

versionHistorySchema.index({ fileId: 1, createdAt: -1 });
versionHistorySchema.index({ projectId: 1, fileId: 1, createdAt: -1 });

export const VersionHistory = mongoose.model<IVersionHistory>(
  'VersionHistory',
  versionHistorySchema
);
