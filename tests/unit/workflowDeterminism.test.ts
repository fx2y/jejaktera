import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import * as ts from "typescript";
import { describe, expect, it } from "vitest";

const workflowsDir = "apps/api/src/workflows";

const listWorkflowFiles = (): string[] => {
  const output = execSync(`rg --files ${workflowsDir} -g '*.ts'`, { encoding: "utf8" }).trim();
  if (!output) return [];
  return output.split("\n").filter(Boolean);
};

const getLine = (sourceFile: ts.SourceFile, pos: number): number => {
  return sourceFile.getLineAndCharacterOfPosition(pos).line + 1;
};

const isDbosCall = (node: ts.CallExpression, method: string): boolean => {
  return (
    ts.isPropertyAccessExpression(node.expression) &&
    node.expression.expression.getText() === "DBOS" &&
    node.expression.name.text === method
  );
};

const hasNameProperty = (node: ts.CallExpression): boolean => {
  const options = node.arguments[1];
  if (!options || !ts.isObjectLiteralExpression(options)) return false;
  return options.properties.some((property) => {
    return (
      ts.isPropertyAssignment(property) &&
      ts.isIdentifier(property.name) &&
      property.name.text === "name"
    );
  });
};

const resolveWorkflowFunction = (
  sourceFile: ts.SourceFile,
  node: ts.Expression,
): ts.FunctionLikeDeclarationBase | null => {
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    return node;
  }

  if (!ts.isIdentifier(node)) return null;

  for (const statement of sourceFile.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name?.text === node.text) {
      return statement;
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || declaration.name.text !== node.text) continue;
        const init = declaration.initializer;
        if (init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init))) {
          return init;
        }
      }
    }
  }

  return null;
};

const findWorkflowFunctions = (sourceFile: ts.SourceFile): ts.FunctionLikeDeclarationBase[] => {
  const functions: ts.FunctionLikeDeclarationBase[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && isDbosCall(node, "registerWorkflow")) {
      const workflowExpr = node.arguments[0];
      if (!workflowExpr) return;
      const resolved = resolveWorkflowFunction(sourceFile, workflowExpr);
      if (resolved) functions.push(resolved);
    }
    ts.forEachChild(node, visit);
  };

  visit(sourceFile);
  return functions;
};

const findForbiddenWorkflowCalls = (
  sourceFile: ts.SourceFile,
  workflowFn: ts.FunctionLikeDeclarationBase,
): string[] => {
  const findings: string[] = [];

  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const owner = node.expression.expression.getText(sourceFile);
      const method = node.expression.name.getText(sourceFile);
      if (
        (owner === "Date" && method === "now") ||
        (owner === "Math" && method === "random") ||
        (owner === "crypto" && (method === "randomUUID" || method === "randomBytes"))
      ) {
        findings.push(
          `${sourceFile.fileName}:${getLine(sourceFile, node.getStart(sourceFile))} uses ${owner}.${method}`,
        );
      }
    }

    if (
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "Date"
    ) {
      findings.push(
        `${sourceFile.fileName}:${getLine(sourceFile, node.getStart(sourceFile))} uses new Date`,
      );
    }

    ts.forEachChild(node, visit);
  };

  const body = workflowFn.body;
  if (body) {
    ts.forEachChild(body, visit);
  }

  return findings;
};

describe("workflow determinism guard", () => {
  it("ensures no forbidden non-deterministic functions are used in registered workflow bodies", () => {
    const offenders: string[] = [];

    for (const file of listWorkflowFiles()) {
      const sourceText = readFileSync(file, "utf8");
      const sourceFile = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true);
      const workflowFns = findWorkflowFunctions(sourceFile);
      for (const workflowFn of workflowFns) {
        offenders.push(...findForbiddenWorkflowCalls(sourceFile, workflowFn));
      }
    }

    expect(offenders).toEqual([]);
  });

  it("ensures all DBOS.registerStep calls have explicit names", () => {
    const offenders: string[] = [];

    for (const file of listWorkflowFiles()) {
      const sourceText = readFileSync(file, "utf8");
      const sourceFile = ts.createSourceFile(file, sourceText, ts.ScriptTarget.Latest, true);

      const visit = (node: ts.Node): void => {
        if (
          ts.isCallExpression(node) &&
          isDbosCall(node, "registerStep") &&
          !hasNameProperty(node)
        ) {
          offenders.push(`${file}:${getLine(sourceFile, node.getStart(sourceFile))}`);
        }
        ts.forEachChild(node, visit);
      };

      visit(sourceFile);
    }

    expect(offenders).toEqual([]);
  });
});
