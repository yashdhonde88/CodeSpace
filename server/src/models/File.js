import mongoose, { Schema } from 'mongoose';
const fileSchema = new Schema({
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
}, {
    timestamps: true,
    toJSON: {
        transform(_doc, ret) {
            const cleaned = { ...ret };
            delete cleaned.yjsState;
            delete cleaned.__v;
            return cleaned;
        },
    },
});
fileSchema.index({ projectId: 1, path: 1 }, { unique: true });
export const File = mongoose.model('File', fileSchema);
