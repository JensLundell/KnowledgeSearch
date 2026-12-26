/* Configures TypeScript linting and enforces explicit type annotations. */

import parser from "@typescript-eslint/parser";
import ts from "typescript";

const explicitAnnotations = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      variable: "Add an explicit type annotation to this variable.",
      parameter: "Add an explicit type annotation to this parameter.",
      returnType: "Add an explicit return type to this function.",
    },
  },

  create(context) {
    const sourceCode = context.sourceCode;

    function report(sourceFile, target, messageId) {
      context.report({
        loc: {
          start: sourceCode.getLocFromIndex(target.getStart(sourceFile)),
          end: sourceCode.getLocFromIndex(target.getEnd()),
        },
        messageId,
      });
    }

    return {
      Program(program) {
        const sourceFile = sourceCode.parserServices.esTreeNodeToTSNodeMap.get(program);

        function visit(node) {
          if (ts.isVariableDeclaration(node) && !node.type) {
            const declarationList = node.parent;
            const loop = ts.isVariableDeclarationList(declarationList) ? declarationList.parent : undefined;

            // TypeScript disallows annotations on variables declared in for-in and for-of headers.
            if (!loop || (!ts.isForInStatement(loop) && !ts.isForOfStatement(loop))) {
              report(sourceFile, node.name, "variable");
            }
          }

          if (ts.isParameter(node) && !node.type) {
            report(sourceFile, node.name, "parameter");
          }

          // Constructors and setters cannot declare a return type.
          if (ts.isFunctionLike(node) && !node.type && !ts.isConstructorDeclaration(node) && !ts.isSetAccessorDeclaration(node)) {
            report(sourceFile, node.name ?? node.getFirstToken(sourceFile) ?? node, "returnType");
          }

          ts.forEachChild(node, visit);
        }

        visit(sourceFile);
      },
    };
  },
};

export default [
  {
    files: ["scripts/**/*.ts", "server/**/*.ts", "api/**/*.ts", "src/**/*.{ts,tsx}", "vite.config.ts", "e2e/**/*.ts", "playwright.config.ts"],
    languageOptions: { parser },
    plugins: {
      local: { rules: { "explicit-annotations": explicitAnnotations } },
    },
    rules: { "local/explicit-annotations": "error" },
  },
];
