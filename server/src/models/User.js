import mongoose, { Schema } from 'mongoose';
import { EDITOR_THEMES, SUPPORTED_LANGUAGES, } from '../constants/domain.js';
const userPreferencesSchema = new Schema({
    editorTheme: {
        type: String,
        enum: EDITOR_THEMES,
        default: 'codespace-dark',
    },
    fontSize: {
        type: Number,
        min: 11,
        max: 24,
        default: 14,
    },
    tabSize: {
        type: Number,
        enum: [2, 4, 8],
        default: 2,
    },
    defaultLanguage: {
        type: String,
        enum: SUPPORTED_LANGUAGES,
        default: 'typescript',
    },
    wordWrap: {
        type: Boolean,
        default: false,
    },
    minimap: {
        type: Boolean,
        default: true,
    },
}, { _id: false });
const userSchema = new Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 60,
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        index: true,
    },
    passwordHash: {
        type: String,
        required: true,
        select: false,
    },
    avatar: {
        type: String,
        default: '',
        trim: true,
        maxlength: 500,
    },
    preferences: {
        type: userPreferencesSchema,
        default: () => ({}),
    },
}, {
    timestamps: true,
    toJSON: {
        transform(_doc, ret) {
            const cleaned = { ...ret };
            delete cleaned.passwordHash;
            delete cleaned.__v;
            return cleaned;
        },
    },
});
export const User = mongoose.model('User', userSchema);
