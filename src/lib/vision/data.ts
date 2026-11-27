import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";
import { listPrescriptionsFn, getPrescriptionFn, getDeviceFn } from "../vision.functions";
export { rowToPrescription, rowToDevice, toRow } from "./model";
export type { PrescriptionRow, DeviceConfigRow } from "./model";
export const prescriptionsQuery = () =>
  queryOptions({ queryKey: ["prescriptions"], queryFn: () => listPrescriptionsFn() });
export const prescriptionQuery = (id: string) =>
  queryOptions({
    queryKey: ["prescriptions", id],
    queryFn: async () => {
      const row = await getPrescriptionFn({ data: { id } });
      if (!row) throw notFound();
      return row;
    },
  });
export const deviceConfigQuery = (id: string) =>
  queryOptions({
    queryKey: ["device-configs", id],
    queryFn: async () => {
      const row = await getDeviceFn({ data: { id } });
      if (!row) throw notFound();
      return row;
    },
  });
export function assertId(id: string): string {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw notFound();
  return id;
}
