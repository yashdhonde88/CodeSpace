import { loader } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import cssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker';
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker';
import htmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker';
import jsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker';
import tsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker';
let initialized = false;
export function ensureMonacoConfigured() {
    if (initialized || typeof window === 'undefined')
        return;
    initialized = true;
    self.MonacoEnvironment = {
        getWorker(_moduleId, label) {
            if (label === 'json')
                return new jsonWorker();
            if (label === 'css' || label === 'scss' || label === 'less')
                return new cssWorker();
            if (label === 'html' || label === 'handlebars' || label === 'razor')
                return new htmlWorker();
            if (label === 'typescript' || label === 'javascript')
                return new tsWorker();
            return new editorWorker();
        },
    };
    loader.config({ monaco });
    monaco.editor.defineTheme('codespace-dark', {
        base: 'vs-dark',
        inherit: true,
        rules: [
            { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
            { token: 'keyword', foreground: '818CF8' },
            { token: 'string', foreground: '34D399' },
            { token: 'number', foreground: 'FBBF24' },
            { token: 'type', foreground: '38BDF8' },
        ],
        colors: {
            'editor.background': '#0B0F19',
            'editor.foreground': '#F9FAFB',
            'editorLineNumber.foreground': '#475569',
            'editorLineNumber.activeForeground': '#94A3B8',
            'editor.lineHighlightBackground': '#151C2C',
            'editor.selectionBackground': '#6366F138',
            'editorCursor.foreground': '#6366F1',
            'editorWidget.background': '#111827',
            'editorWidget.border': '#263244',
        },
    });
}
