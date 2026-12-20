export const PROJECT_TEMPLATES = [
    {
        id: 'js-starter',
        name: 'JavaScript Playground',
        description: 'Modern ES2022 Node.js starter with modular utilities and async helpers.',
        language: 'javascript',
        tags: ['JavaScript', 'Algorithms', 'Node.js'],
        files: [
            {
                path: 'src/index.js',
                language: 'javascript',
                content: `// CodeSpace JavaScript Playground\nfunction greetTeam(teamName, members) {\n  console.log(\`Welcome to \${teamName}!\`);\n  members.forEach((member, idx) => {\n    console.log(\`  \${idx + 1}. \${member}\`);\n  });\n}\n\nconst team = ['Ada Lovelace', 'Grace Hopper', 'Linus Torvalds'];\ngreetTeam('CodeSpace Collaborative IDE', team);\n`,
            },
            {
                path: 'src/math.js',
                language: 'javascript',
                content: `export function fibonacci(n) {\n  if (n <= 1) return n;\n  let a = 0, b = 1;\n  for (let i = 2; i <= n; i++) {\n    [a, b] = [b, a + b];\n  }\n  return b;\n}\n`,
            },
            {
                path: 'README.md',
                language: 'markdown',
                content: `# JavaScript Playground\n\nEdit \`src/index.js\` and click **Run** to execute your code in a sandboxed runtime.\n`,
            },
        ],
    },
    {
        id: 'ts-starter',
        name: 'TypeScript Strict Starter',
        description: 'Type-safe TypeScript starter with interfaces, generics, and clean structure.',
        language: 'typescript',
        tags: ['TypeScript', 'Types', 'Clean Code'],
        files: [
            {
                path: 'src/main.ts',
                language: 'typescript',
                content: `interface TaskItem {\n  id: number;\n  title: string;\n  completed: boolean;\n}\n\nfunction summarizeTasks(tasks: TaskItem[]): string {\n  const done = tasks.filter((t) => t.completed).length;\n  return \`Completed \${done}/\${tasks.length} tasks\`;\n}\n\nconst sprintTasks: TaskItem[] = [\n  { id: 1, title: 'Initialize CRDT workspace', completed: true },\n  { id: 2, title: 'Connect Monaco editor', completed: true },\n  { id: 3, title: 'Run remote code execution', completed: false },\n];\n\nconsole.log(summarizeTasks(sprintTasks));\n`,
            },
            {
                path: 'tsconfig.json',
                language: 'json',
                content: `{\n  "compilerOptions": {\n    "target": "ES2022",\n    "module": "ESNext",\n    "strict": true\n  }\n}\n`,
            },
        ],
    },
    {
        id: 'python-starter',
        name: 'Python 3 Workspace',
        description: 'Clean Python 3 environment ready for scripts, algorithms, and stdin parsing.',
        language: 'python',
        tags: ['Python', 'Scripting', 'Algorithms'],
        files: [
            {
                path: 'main.py',
                language: 'python',
                content: `from dataclasses import dataclass\nfrom typing import List\n\n@dataclass\nclass Collaborator:\n    name: str\n    role: str\n\ndef main() -> None:\n    team: List[Collaborator] = [\n        Collaborator("Alice", "Owner"),\n        Collaborator("Bob", "Editor"),\n    ]\n    print("CodeSpace Python Runtime Ready!")\n    for member in team:\n        print(f"- {member.name} ({member.role})")\n\nif __name__ == "__main__":\n    main()\n`,
            },
            {
                path: 'utils/helpers.py',
                language: 'python',
                content: `def is_prime(n: int) -> bool:\n    if n < 2:\n        return False\n    for i in range(2, int(n ** 0.5) + 1):\n        if n % i == 0:\n            return False\n    return True\n`,
            },
        ],
    },
    {
        id: 'cpp-starter',
        name: 'C++20 Algorithms Starter',
        description: 'Fast C++ workspace using standard containers and competitive programming setup.',
        language: 'cpp',
        tags: ['C++', 'STL', 'Performance'],
        files: [
            {
                path: 'main.cpp',
                language: 'cpp',
                content: `#include <iostream>\n#include <vector>\n#include <numeric>\n\nint main() {\n    std::vector<int> values = {10, 20, 30, 40, 50};\n    int total = std::accumulate(values.begin(), values.end(), 0);\n    std::cout << "CodeSpace C++ Runtime Ready!" << std::endl;\n    std::cout << "Sum of vector: " << total << std::endl;\n    return 0;\n}\n`,
            },
            {
                path: 'README.md',
                language: 'markdown',
                content: `# C++20 Workspace\n\nCompile and execute \`main.cpp\` with standard input support.\n`,
            },
        ],
    },
    {
        id: 'html-starter',
        name: 'HTML/CSS Interactive Web',
        description: 'Responsive HTML5, modern CSS, and vanilla JavaScript live-preview project.',
        language: 'html',
        tags: ['HTML5', 'CSS3', 'Web Preview'],
        files: [
            {
                path: 'index.html',
                language: 'html',
                content: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>CodeSpace Web Preview</title>\n  <link rel="stylesheet" href="styles.css" />\n</head>\n<body>\n  <main class="card">\n    <span class="badge">CodeSpace Live Preview</span>\n    <h1>Build Fast Together</h1>\n    <p>Edit HTML, CSS, or JavaScript and click Run to refresh the sandboxed preview.</p>\n    <button id="counter-btn">Clicks: 0</button>\n  </main>\n  <script src="app.js"></script>\n</body>\n</html>\n`,
            },
            {
                path: 'styles.css',
                language: 'css',
                content: `* { box-sizing: border-box; }\nbody {\n  margin: 0;\n  min-height: 100vh;\n  display: grid;\n  place-items: center;\n  font-family: Inter, system-ui, sans-serif;\n  background: #0b0f19;\n  color: #f9fafb;\n}\n.card {\n  max-width: 460px;\n  padding: 2rem;\n  border-radius: 16px;\n  background: #151c2c;\n  border: 1px solid #263244;\n}\n.badge {\n  display: inline-block;\n  padding: 0.25rem 0.65rem;\n  border-radius: 999px;\n  background: rgba(99, 102, 241, 0.2);\n  color: #a5b4fc;\n  font-size: 0.75rem;\n  font-weight: 600;\n}\nbutton {\n  margin-top: 1rem;\n  padding: 0.6rem 1.2rem;\n  border: 0;\n  border-radius: 8px;\n  background: #6366f1;\n  color: white;\n  font-weight: 600;\n  cursor: pointer;\n}\n`,
            },
            {
                path: 'app.js',
                language: 'javascript',
                content: `let count = 0;\nconst btn = document.getElementById('counter-btn');\nif (btn) {\n  btn.addEventListener('click', () => {\n    count += 1;\n    btn.textContent = \`Clicks: \${count}\`;\n  });\n}\n`,
            },
        ],
    },
];
export function getTemplateForLanguage(language, templateId) {
    if (templateId) {
        const byId = PROJECT_TEMPLATES.find((t) => t.id === templateId);
        if (byId)
            return byId;
    }
    return (PROJECT_TEMPLATES.find((t) => t.language === language) ?? PROJECT_TEMPLATES[0]);
}
