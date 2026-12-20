import mongoose, { Schema } from 'mongoose';
const executionSchema = new Schema({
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
executionSchema.index({ projectId: 1, createdAt: -1 });
export const Execution = mongoose.model('Execution', executionSchema);
