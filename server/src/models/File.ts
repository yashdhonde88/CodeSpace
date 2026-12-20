import mongoose, { type Document, Schema } from 'mongoose';

export type FileNodeType = 'file' | 'folder';

export interface IFile extends Document {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  name: string;
  path: string;
  type: FileNodeType;
  language: string;
  content: string;
  yjsState?: Buffer | null;
  size: number;
  createdAt: Date;
  updatedAt: Date;
}

const fileSchema = new Schema<IFile>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    path: {
      type: String,
      required: true,
      trim: true,
      maxlength: 512,
    },
    type: {
      type: String,
      enum: ['file', 'folder'],
      required: true,
      default: 'file',
    },
    language: {
      type: String,
      default: 'plaintext',
      trim: true,
      maxlength: 40,
    },
    content: {
      type: String,
      default: '',
      maxlength: 2_000_000,
    },
    yjsState: {
      type: Buffer,
      default: null,
      select: false,
    },
    size: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const cleaned = { ...ret };
        delete (cleaned as { yjsState?: unknown }).yjsState;
        delete (cleaned as { __v?: unknown }).__v;
        return cleaned;
      },
    },
  }
);

fileSchema.index({ projectId: 1, path: 1 }, { unique: true });

export const File = mongoose.model<IFile>('File', fileSchema);
