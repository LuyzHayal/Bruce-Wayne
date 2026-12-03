# Bruce Wayne

Aplicação web construída com TanStack Start, React, TypeScript, Supabase e Lovable AI Gateway.

## Requisitos

- [Bun](https://bun.sh/) (a versão definida pelo projeto)
- Acesso a um projeto Supabase/Lovable Cloud para os serviços que usam autenticação, banco de dados e IA

## Desenvolvimento local

```sh
git clone https://github.com/LuyzHayal/Bruce-Wayne.git
cd Bruce-Wayne
bun install --frozen-lockfile
```

Copie `.env.example` para `.env` e preencha as variáveis necessárias para os serviços que você configurar. Nunca publique arquivos `.env` nem chaves privadas.

```sh
bun run dev
```

## Comandos

```sh
bun run build
bun run lint
bun run test
```

## Variáveis de ambiente

As variáveis públicas `VITE_*` são incorporadas ao cliente durante o build. Use nelas somente valores destinados a serem públicos, como a URL do Supabase e a chave publicável. Chaves de serviço, credenciais do Paddle e segredos de webhook devem ficar apenas no ambiente do servidor ou nos Secrets do Lovable.

Consulte `.env.example` para a lista de nomes usados pelo projeto. Nem todos os serviços precisam estar configurados para iniciar a aplicação; recursos correspondentes exigem suas próprias credenciais.

## Banco de dados

As migrações versionadas ficam em `drizzle/migrations/`. Configure o acesso ao banco e aplique-as conforme o fluxo de implantação do seu projeto Supabase/Lovable. Não coloque URLs de banco com credenciais no Git.
