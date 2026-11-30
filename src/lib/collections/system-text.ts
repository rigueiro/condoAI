/**
 * Descriptions and notes written by the server when it creates ledger entries
 * on its own. They are stored as English text, so they are matched here and
 * translated at display time (`currentAccount.system.*`). Unknown text is
 * user-written and must be shown as-is.
 */
export const SYSTEM_TEXT_KEYS = {
  "Opening balance on purchase": "openingBalance",
  "Sale settlement": "saleSettlement",
} as const;

export type SystemTextKey =
  (typeof SYSTEM_TEXT_KEYS)[keyof typeof SYSTEM_TEXT_KEYS];

export function systemTextKey(text: string): SystemTextKey | undefined {
  return (SYSTEM_TEXT_KEYS as Record<string, SystemTextKey>)[text];
}
