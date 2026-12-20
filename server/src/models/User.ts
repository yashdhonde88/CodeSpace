import mongoose, { type Document, Schema } from 'mongoose';
import {
  EDITOR_THEMES,
  SUPPORTED_LANGUAGES,
  type EditorTheme,
  type SupportedLanguage,
} from '../types/domain.js';

export interface IUserPreferences {
  editorTheme: EditorTheme;
  fontSize: number;
  tabSize: number;
  defaultLanguage: SupportedLanguage;
  wordWrap: boolean;
  minimap: boolean;
}

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  avatar: string;
  preferences: IUserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

const userPreferencesSchema = new Schema<IUserPreferences>(
  {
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
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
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
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const cleaned = { ...ret };
        delete (cleaned as { passwordHash?: unknown }).passwordHash;
        delete (cleaned as { __v?: unknown }).__v;
        return cleaned;
      },
    },
  }
);

export const User = mongoose.model<IUser>('User', userSchema);
