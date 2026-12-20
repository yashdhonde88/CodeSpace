import mongoose, { type Document, Schema } from 'mongoose';

export type ExecutionStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'compilation_error'
  | 'runtime_error'
  | 'timeout'
  | 'error';

export interface IExecution extends Document {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  language: string;
  sourceCode: string;
  stdin: string;
  status: ExecutionStatus;
  judge0Token?: string;
  output: string;
  error: string;
  compileOutput: string;
  executionTime: number | null;
  memoryUsed: number | null;
  createdAt: Date;
  updatedAt: Date;
}

const executionSchema = new Schema<IExecution>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    language: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    sourceCode: {
      type: String,
      required: true,
      maxlength: 500_000,
    },
    stdin: {
      type: String,
      default: '',
      maxlength: 65_536,
    },
    status: {
      type: String,
      enum: [
        'queued',
        'running',
        'completed',
        'compilation_error',
        'runtime_error',
        'timeout',
        'error',
      ],
      default: 'queued',
      index: true,
    },
    judge0Token: {
      type: String,
      trim: true,
    },
    output: {
      type: String,
      default: '',
    },
    error: {
      type: String,
      default: '',
    },
    compileOutput: {
      type: String,
      default: '',
    },
    executionTime: {
      type: Number,
      default: null,
    },
    memoryUsed: {
      type: Number,
      default: null,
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

executionSchema.index({ projectId: 1, createdAt: -1 });

export const Execution = mongoose.model<IExecution>('Execution', executionSchema);
