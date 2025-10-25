import { traverse, t } from "../babel.js";

// The flattener hoists `const x = 1;` into `var x;` + `x = 1;`. Here we glue them
// back together when that is provably harmless: the assignment is a top-level
// statement of the function and nothing looks at x before it (by source position,
// so the AST must come from freshly parsed code).
export function restoreDeclarations(ast: t.File): void {
  traverse(ast, {
    Function(fn) {
      const body = fn.node.body;
      if (!t.isBlockStatement(body)) return;
      const stmts = body.body;

      for (const decl of stmts.filter((s): s is t.VariableDeclaration => t.isVariableDeclaration(s) && s.kind === "var")) {
        for (const d of [...decl.declarations]) {
          if (d.init || !t.isIdentifier(d.id)) continue;
          const binding = fn.scope.getBinding(d.id.name);
          if (!binding || binding.scope !== fn.scope || binding.path.node !== d) continue;

          const writes = [...binding.constantViolations].sort((a, b) => (a.node.start ?? 0) - (b.node.start ?? 0));
          const first = writes[0];
          if (!first || !first.isAssignmentExpression({ operator: "=" })) continue;
          const stmtPath = first.parentPath;
          if (!stmtPath?.isExpressionStatement() || stmtPath.parent !== body) continue;
          if (!t.isIdentifier(first.node.left, { name: d.id.name })) continue;

          const end = stmtPath.node.end;
          if (end == null) continue;
          const early = [...binding.referencePaths, ...writes.slice(1)].some((p) => (p.node.start ?? 0) < end);
          if (early) continue;

          const kind = writes.length === 1 ? "const" : "let";
          const idx = stmts.indexOf(stmtPath.node);
          stmts[idx] = t.variableDeclaration(kind, [t.variableDeclarator(d.id, first.node.right)]);
          decl.declarations = decl.declarations.filter((x) => x !== d);
        }
        if (decl.declarations.length === 0) stmts.splice(stmts.indexOf(decl), 1);
      }
    },
  });
}
