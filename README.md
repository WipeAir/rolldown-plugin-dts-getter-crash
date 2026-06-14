# rolldown-plugin-dts crash: "Lexical environment is suspended"

Emitting declarations crashes when a function's signature type is an object type
literal that contains a get/set accessor:

```ts
export function makeBox(): { get value(): number } {
  return { get value() { return 1; } };
}
```

```
[plugin rolldown-plugin-dts:generate]
Error: Debug Failure. False expression: Lexical environment is suspended.
    at Object.startLexicalEnvironment (typescript/lib/typescript.js)
    at visitParameterList
    at visitEachChildOfGetAccessorDeclaration
    ...
```

## Reproduce

```
npm install
npm run build
```

Expected: declarations emit. Actual: the build crashes.

Versions: rolldown-plugin-dts 0.25.2, tsdown 0.22.2, typescript 5.9.3.

## Cause

The plugin registers an `afterDeclarations` transformer (`stripPrivateFields`)
that walks the declaration AST to rewrite `#private` members:

```js
const visitor = (node) => {
  if (ts.isPropertySignature(node) && ts.isPrivateIdentifier(node.name))
    return ctx.factory.updatePropertySignature(/* #x -> "x" */);
  return ts.visitEachChild(node, visitor, ctx);
};
```

`ts.visitEachChild` over a function-like node visits the parameters and the body
separately. `visitParameterList` starts a lexical environment and **suspends** it;
`visitFunctionBody` later resumes it. The return type is visited in between, while
the environment is suspended. That suspension is intentional.

If that return type is an object type literal with an accessor in it, the walk
descends into the accessor, and `visitEachChildOfGetAccessorDeclaration` calls
`visitParameterList` again, which calls `startLexicalEnvironment` while the
environment is still suspended. That hits the assertion. Full chain:

```
visitEachChildOfFunctionDeclaration   (outer fn)
  -> visit return type
     -> visitEachChildOfTypeLiteralNode   ( { ... } )
        -> visitEachChildOfGetAccessorDeclaration   (get value(): number)
           -> visitParameterList
              -> startLexicalEnvironment   // throws: env suspended
```

A method signature in the type literal (`{ value(): number }`) is fine; only
get/set accessors re-enter `visitParameterList`. A plain class getter is fine too:
the accessor has to sit inside a type literal in a signature position, not on a
class.

---

_Investigation and write-up done with the help of Claude._
