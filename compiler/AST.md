# AST do Pineapple Compiler

Todo nó: `{k, line, col, …}`. `Program = {k:'Program', version, annotations:[{text,line}], body:[comando]}`.

## Comandos
| k | Campos | Pine |
|---|---|---|
| `VarDecl` | `mode` (null/'var'/'varip'), `qual` (const/simple/series/input), `type` (Type), `name`, `init`, `export` | `var float x = na` |
| `TupleDecl` | `names[]`, `init` | `[a, b] = f()` |
| `Assign` | `target` (Ident/Member/Tuple), `op` (`:=` `+=` `-=` `*=` `/=` `%=`), `value` | `x := 1` |
| `FuncDecl` | `name`, `params[{name,type,qual,default}]`, `body` (Block ou expressão), `method`, `export` | `f(x) => x * 2` |
| `TypeDecl` | `name`, `fields[{name,type,default,varip}]`, `export` | `type P` |
| `EnumDecl` | `name`, `members[{name,title}]`, `export` | `enum Dir` |
| `Import` | `path` ("Dono/Nome/versão"), `alias` | `import TradingView/ta/7 as tta` |
| `If` `Switch` `For` `ForIn` `While` | (também são expressões) | |
| `Break` `Continue` | | |
| `ExprStmt` | `expr` | `plot(close)` |
| `Block` | `body[]` (o valor do bloco é o do último comando) | |

## Expressões
| k | Campos |
|---|---|
| `Num` | `value`, `int` (sem ponto/expoente), `text` |
| `Str` `Color` `Bool` | `value` |
| `Ident` | `name` (+ `ref` depois do resolve) |
| `Member` | `obj`, `prop` |
| `Call` | `callee`, `typeArgs` (Type[] ou null), `args[{name, value}]` |
| `Index` | `obj`, `index` (referência ao histórico `x[n]`) |
| `Unary` | `op` (`-` `+` `not`), `arg` |
| `Binary` | `op` (`or and == != < > <= >= + - * / %`), `l`, `r` |
| `Ternary` | `test`, `cons`, `alt` |
| `Paren` | `expr` |
| `Tuple` | `items[]` (retorno de função / expressão de request.security) |
| `If` | `cond`, `then` (Block), `else` (Block, If ou null) |
| `Switch` | `subject` (ou null), `cases[{cond (null = padrão), body}]` |
| `For` | `var`, `from`, `to`, `by`, `body` |
| `ForIn` | `vars` (1 ou 2 nomes), `iter`, `body` |
| `While` | `cond`, `body` |

`Type = {k:'Type', name ("float", "chart.point", "MeuTipo"), args:[Type] (genéricos), array (sintaxe float[])}`.
