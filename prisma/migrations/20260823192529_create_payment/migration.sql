-- CreateTable
CREATE TABLE "Payment" (
    "id" SERIAL NOT NULL,
    "costumerID" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL,
    "status" TEXT NOT NULL,
    "indempotencyKey" TEXT NOT NULL,
    "createdAT" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Payment_indempotencyKey_key" ON "Payment"("indempotencyKey");
