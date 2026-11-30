'use server'

import { createExpense } from '@/modules/finance/expense.service'
import { requireManagerAccess } from '@/lib/server/manager-access'

interface Expense  {
    condoId: string;
    category: string;
    provider: string;
    value: number
}

export async function createExpenseAction(data: Expense) {
    // Server actions are public POST endpoints: always authorize here.
    await requireManagerAccess('writeFinance')
    return createExpense(data)
}
