import { Check, Copy } from "lucide-react";
import { Children, isValidElement, useMemo, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import go from "highlight.js/lib/languages/go";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdownLang from "highlight.js/lib/languages/markdown";
import python from "highlight.js/lib/languages/python";
import rust from "highlight.js/lib/languages/rust";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("python", python);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("json", json);
hljs.registerLanguage("css", css);
hljs.registerLanguage("xml", xml);
hljs.registerLanguage("sql", sql);
hljs.registerLanguage("go", go);
hljs.registerLanguage("rust", rust);
hljs.registerLanguage("markdown", markdownLang);
hljs.registerLanguage("yaml", yaml);

const ALIASES: Record<string, string> = {
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  html: "xml",
  svg: "xml",
  md: "markdown",
  yml: "yaml",
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">");
}

function highlight(code: string, language: string) {
  const name = ALIASES[language] ?? language;
  try {
    if (name && hljs.getLanguage(name)) {
      return hljs.highlight(code, { language: name }).value;
    }
    return hljs.highlightAuto(code).value;
  } catch {
    return escapeHtml(code);
  }
}

function CodeBlock({ children, live }: { children: ReactNode; live: boolean }) {
  const [copied, setCopied] = useState(false);
  const child = Children.toArray(children).find((node) => isValidElement(node));
  const props = (isValidElement(child) ? child.props : {}) as {
    className?: string;
    children?: ReactNode;
  };
  const code = String(props.children ?? "").replace(/\n$/, "");
  const language = /language-([\w-]+)/.exec(props.className ?? "")?.[1] ?? "";
  const html = useMemo(() => (live ? escapeHtml(code) : highlight(code, language)), [code, language, live]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-md bg-code text-code-fg">
      <div className="flex h-10 items-center justify-between border-b border-code-line px-3">
        <span className="font-mono text-xs text-code-fg/70">{language || "text"}</span>
        <button
          type="button"
          onClick={copy}
          className="code-copy inline-flex h-8 items-center gap-1 rounded-sm px-2 text-xs text-code-fg/80"
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-sm leading-relaxed">
        <code dangerouslySetInnerHTML={{ __html: html }} />
      </pre>
    </div>
  );
}

export function Markdown({ content, live = false }: { content: string; live?: boolean }) {
  return (
    <div className="prose-chat">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const safe = href && /^https?:\/\//i.test(href) ? href : undefined;
            return (
              <a href={safe} target="_blank" rel="noreferrer">
                {children}
              </a>
            );
          },
          code: ({ className, children }) => {
            if (className) return <code className={className}>{children}</code>;
            return <code className="inline-code">{children}</code>;
          },
          pre: ({ children }) => <CodeBlock live={live}>{children}</CodeBlock>,
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
