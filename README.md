# Payment Service

API de pagamentos em **Node.js + TypeScript**, com **Express**, **PostgreSQL**, **Prisma** e **Jest**.

---

## Stack

| Tecnologia | Uso |
|---|---|
| Node.js + TypeScript | Runtime e tipagem |
| Express | API HTTP |
| PostgreSQL | Banco de dados |
| Prisma | ORM / migrations |
| Jest + ts-jest | Testes |

---

## Arquitetura

Camadas usadas no projeto:

```
Route → Controller → Service → Repository → Prisma/PostgreSQL
```

| Camada | Responsabilidade |
|---|---|
| **Routes** | Define endpoints e conecta ao controller |
| **Controller** | Lê request/headers, define status HTTP e response DTO |
| **Service** | Regras de negócio, validações e idempotência |
| **Repository** | Acesso ao banco via Prisma |
| **Models / DTOs** | Entidade e contratos de entrada/saída |

### Estrutura de pastas

```
src/
  controllers/       # PaymentController
  models/
    dto/              # Request/Response DTOs
    paymentModels.ts  # Entidade Payment + PaymentStatus
  repositories/       # PaymentRepository
  routes/             # Rotas da API
  services/           # PaymentService
  utils/              # IndempotencyKeyRobot
  app.ts
  server.ts
  prisma.ts
tests/                # Testes Jest
prisma/               # schema.prisma
```

---

## Modelo de dados (`Payment`)

| Campo | Tipo | Observação |
|---|---|---|
| `id` | `Int` | PK, autoincrement |
| `costumerID` | `String` | Identificador do cliente |
| `amount` | `Float` | Valor do pagamento |
| `status` | `String` | `PENDING`, `SUCCESS` ou `ERROR` |
| `indempotencyKey` | `String` | UUID único (`@unique`) |
| `createdAT` | `DateTime` | Gerado automaticamente |

### Status

| Status | Significado |
|---|---|
| `PENDING` | Pagamento criado; ainda em processamento |
| `SUCCESS` | Pagamento finalizado com sucesso |
| `ERROR` | Pagamento finalizado com erro / cancelado |

Todo pagamento novo começa como **`PENDING`**.

---

## API

### `POST /api/payments`

Cria um pagamento (ou retorna o existente, se a mesma `Idempotency-Key` já tiver sido usada).

#### Headers

| Header | Obrigatório | Descrição |
|---|---|---|
| `Idempotency-Key` | Sim | UUID da transação |
| `Content-Type` | Sim | `application/json` |

#### Body

```json
{
  "costumerID": "customer-1",
  "amount": 100
}
```

#### Response (`CreatePaymentResponseDto`)

```json
{
  "amount": 100,
  "status": "PENDING",
  "costumer": "customer-1",
  "createdAT": "2026-01-01T00:00:00.000Z"
}
```

#### Status HTTP

| Código | Quando |
|---|---|
| `201` | Pagamento criado com sucesso |
| `200` | Mesma `Idempotency-Key` já existia (resposta idempotente) |
| `400` | Validação inválida (valor, customer, key ausente/inválida) |

#### Exemplo (cURL)

```bash
curl -X POST http://localhost:3000/api/payments \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: 550e8400-e29b-41d4-a716-446655440000" \
  -d "{\"costumerID\":\"customer-1\",\"amount\":100}"
```

#### Exemplo no Postman

1. Suba a API (`npm run dev`).
2. Abra o Postman e clique em **New → HTTP Request**.
3. Configure a request:

| Campo | Valor |
|---|---|
| Method | `POST` |
| URL | `http://localhost:3000/api/payments` |

4. Aba **Headers** — adicione:

| Key | Value |
|---|---|
| `Content-Type` | `application/json` |
| `Idempotency-Key` | `550e8400-e29b-41d4-a716-446655440000` |

> Dica: gere um UUID novo com `npm run idempotency:generate` e cole no header.

5. Aba **Body** → selecione **raw** → tipo **JSON** e cole:

```json
{
  "costumerID": "customer-1",
  "amount": 100
}
```

6. Clique em **Send**.

**Resultado esperado (primeira chamada):** status **201**

```json
{
  "amount": 100,
  "status": "PENDING",
  "costumer": "customer-1",
  "createdAT": "2026-01-01T00:00:00.000Z"
}
```

**Resultado esperado (mesma `Idempotency-Key` de novo):** status **200**  
(mesmo payload, sem criar outra linha no banco)

**Exemplos de erro no Postman**

| Cenário | O que alterar | Status |
|---|---|---|
| Valor inválido | `"amount": 0` | `400` |
| Sem customer | `"costumerID": ""` | `400` |
| Sem Idempotency-Key | remover o header | `400` |

---

## Validações (Service)

- `amount <= 0` → erro
- `costumerID` vazio → erro
- `Idempotency-Key` ausente → erro
- `Idempotency-Key` que não seja UUID válido → erro

---

## Idempotência

Toda criação de pagamento **exige** um header `Idempotency-Key` (UUID).

- Cada chave representa **uma** transação e gera **uma** linha no banco.
- Se o cliente repetir a mesma chave, o sistema **não cria outro pagamento**.
- Em vez disso, devolve o pagamento já existente (status atual) com HTTP **200**.

### Geração da chave

A chave pode ser enviada pelo cliente. Para gerar um UUID localmente:

```bash
npm run idempotency:generate
```

Utilitário: `src/utils/idempotencyKeyRobot.ts`.

---

## Estratégia de concorrência (mesma Idempotency-Key)

Cenário:

```
Request A ───────┐
                 ├──→ Payment Service
Request B ───────┘
```

Duas requisições com a **mesma** `Idempotency-Key` podem chegar quase ao mesmo tempo. O sistema garante que **apenas uma operação seja efetivamente criada**.

### Estratégia adotada

**Unique constraint no banco + tratamento de conflito (P2002).**

1. Constraint `@unique` em `indempotencyKey` no PostgreSQL (via Prisma).
2. Fluxo no service:
   - busca pagamento pela key;
   - se existir → retorna existente (`alreadyExists: true`);
   - se não existir → tenta `create`;
   - se outra request ganhou a corrida, o insert falha com **Prisma `P2002`** (unique violation);
   - nesse caso, busca novamente e retorna o pagamento já persistido.

```
Request A ── find(null) ── create ── OK (linha criada)
Request B ── find(null) ── create ── P2002 ── find ── mesmo pagamento
```

O `find` sozinho **não** seria suficiente sob concorrência. A garantia real vem do **índice único no banco**, com fallback no service.

---

## Logs (Controller)

| Log | Momento |
|---|---|
| `Payment creation started` | Início do create |
| `Payment created` | Pagamento novo |
| `Idempotent request detected` | Mesma key já existente |
| `Payment cancelled` | Idempotente com status `ERROR` |
| `Payment not found` | Erro de não encontrado |
| `Unexpected error` | Falha inesperada |

---

## Setup

### 1. Instalar dependências

```bash
npm install
```

### 2. Configurar ambiente

Copie `.env.example` para `.env` e ajuste:

```env
PORT=3000
DATABASE_URL="postgresql://user:password@localhost:5432/payment_service?schema=public"
```

### 3. Migration / Prisma Client

```bash
npx prisma migrate dev --name create_payment
# ou
npm run prisma:migrate
```

### 4. Subir a API

```bash
npm run dev
```

---

## Scripts

| Script | Descrição |
|---|---|
| `npm run dev` | Sobe a API em modo watch |
| `npm run build` | Compila TypeScript |
| `npm start` | Roda o build (`dist/`) |
| `npm test` | Roda os testes Jest |
| `npm run prisma:generate` | Gera o Prisma Client |
| `npm run prisma:migrate` | Roda migrations |
| `npm run idempotency:generate` | Gera um UUID de idempotência |

---

## Testes

Os testes ficam em `tests/paymentService.test.ts` e usam Jest com mock do repository (sem banco real).

Cobertura atual:

- criar pagamento com dados válidos
- impedir criação com valor inválido
- impedir criação sem `customerId`
- criar com `Idempotency-Key`
- repetir a mesma chave sem criar de novo
- garantir que apenas um pagamento seja criado

```bash
npm test
```

Outras opções:

```bash
npx jest tests/paymentService.test.ts
npx jest --watch
```
