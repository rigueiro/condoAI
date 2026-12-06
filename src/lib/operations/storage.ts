import type { Equipment, MaintenanceContract, Vendor } from "@/types";
import type { OperationsState } from "./types";

function upsertById<T extends { id: string }>(items: T[], item: T): T[] {
  const index = items.findIndex((i) => i.id === item.id);
  if (index === -1) return [item, ...items];
  const next = items.slice();
  next[index] = item;
  return next;
}

function removeById<T extends { id: string }>(items: T[], id: string): T[] {
  return items.filter((i) => i.id !== id);
}

function addOneYear(dateValue: Date | string, fallback: Date): string {
  const base = new Date(`${String(dateValue).slice(0, 10)}T00:00:00`);
  const start = Number.isNaN(base.getTime()) ? fallback : base;
  const next = new Date(start);
  next.setFullYear(next.getFullYear() + 1);
  return next.toISOString().slice(0, 10);
}

export function upsertVendor(
  state: OperationsState,
  vendor: Vendor,
): OperationsState {
  return { ...state, vendors: upsertById(state.vendors, vendor) };
}

/** Returns null when the vendor still has contracts. */
export function removeVendor(
  state: OperationsState,
  id: string,
): OperationsState | null {
  if (state.contracts.some((c) => c.vendorId === id)) return null;
  return { ...state, vendors: removeById(state.vendors, id) };
}

export function upsertContract(
  state: OperationsState,
  contract: MaintenanceContract,
): OperationsState {
  return { ...state, contracts: upsertById(state.contracts, contract) };
}

export function removeContract(
  state: OperationsState,
  id: string,
): OperationsState {
  return { ...state, contracts: removeById(state.contracts, id) };
}

/** Roll maintenance contract end date forward by one year. */
export function renewContract(
  state: OperationsState,
  id: string,
  fromDate = new Date(),
): OperationsState {
  return {
    ...state,
    contracts: state.contracts.map((contract) => {
      if (contract.id !== id || !contract.endDate) return contract;
      return {
        ...contract,
        endDate: addOneYear(contract.endDate, fromDate),
      };
    }),
  };
}

export function upsertEquipment(
  state: OperationsState,
  equipment: Equipment,
): OperationsState {
  return {
    ...state,
    equipment: upsertById(state.equipment, equipment),
  };
}

export function removeEquipment(
  state: OperationsState,
  id: string,
): OperationsState {
  return { ...state, equipment: removeById(state.equipment, id) };
}
