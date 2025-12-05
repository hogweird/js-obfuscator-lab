import type { NodePath } from "@babel/traverse";
import { t } from "./babel.js";

// A literal that is part of the syntax and must stay a literal:
//   {"a-b": 1}   {5: "x"}   class { "m"() {} }   import "x"   export * from "y"
export function isSyntaxLiteral(path: NodePath<t.StringLiteral | t.NumericLiteral>): boolean {
  const { node, parent } = path;
  if (t.isImportDeclaration(parent) || t.isExportDeclaration(parent)) return true;
  return (
    (t.isObjectProperty(parent) || t.isObjectMethod(parent) || t.isClassMethod(parent) || t.isClassProperty(parent)) &&
    parent.key === node &&
    !parent.computed
  );
}
